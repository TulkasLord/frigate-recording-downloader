"""Authenticated Frigate proxy with short-lived signed download URLs."""
from __future__ import annotations

import logging
import math
import re
import time
from datetime import datetime, timedelta
from urllib.parse import quote, urlencode

from aiohttp import ClientError, ClientSession, ClientTimeout, DummyCookieJar, web
from homeassistant.components.http import HomeAssistantView
from homeassistant.components.http.auth import async_sign_path
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.util import dt as dt_util

from .const import get_frigate_direct_api_url, get_frigate_settings

_LOGGER = logging.getLogger(__name__)

DOWNLOAD_URL_TTL_SECONDS = 300
DOWNLOAD_COOKIE_NAME = "frigate_recording_downloader_auth"
DOWNLOAD_COOKIE_PATH = "/api/frigate_recording_downloader/download"
DOWNLOAD_CHUNK_SIZE = 64 * 1024
MIN_CLIP_SECONDS = 60
MAX_CLIP_SECONDS = 24 * 60 * 60
CAMERA_RE = re.compile(r"^[A-Za-z0-9_.-]{1,128}$")


def _available_recording_seconds(recordings, start_ts, end_ts):
    """Return the union duration and interval count within the requested window."""
    if not isinstance(recordings, list):
        raise ValueError("Frigate returned an unexpected recordings response.")

    intervals_by_stream = {"main": [], "sub": []}
    other_intervals = []
    for recording in recordings:
        if not isinstance(recording, dict):
            raise ValueError("Frigate returned an invalid recording entry.")
        try:
            segment_start = float(recording["start_time"])
            segment_end = float(recording["end_time"])
        except (KeyError, TypeError, ValueError):
            raise ValueError("Frigate returned a recording without valid time bounds.") from None
        if not math.isfinite(segment_start) or not math.isfinite(segment_end):
            raise ValueError("Frigate returned invalid recording time bounds.")
        clipped_start = max(float(start_ts), segment_start)
        clipped_end = min(float(end_ts), segment_end)
        if clipped_end > clipped_start:
            stream_type = recording.get("stream_type")
            interval = (clipped_start, clipped_end)
            if stream_type in intervals_by_stream:
                intervals_by_stream[stream_type].append(interval)
            else:
                other_intervals.append(interval)

    # Frigate's clip endpoint prefers main-stream recordings and only falls
    # back to sub-stream recordings when no main-stream segments are present.
    if intervals_by_stream["main"]:
        intervals = intervals_by_stream["main"]
    elif intervals_by_stream["sub"]:
        intervals = intervals_by_stream["sub"]
    else:
        intervals = other_intervals

    if not intervals:
        return 0, 0

    intervals.sort()
    merged = []
    for interval_start, interval_end in intervals:
        if merged and interval_start <= merged[-1][1]:
            merged[-1] = (merged[-1][0], max(merged[-1][1], interval_end))
        else:
            merged.append((interval_start, interval_end))

    available_seconds = sum(end - start for start, end in merged)
    return min(end_ts - start_ts, int(round(available_seconds))), len(merged)


class CamerasView(HomeAssistantView):
    """Discover camera names from Frigate's local config API."""

    url = "/api/frigate_recording_downloader/cameras"
    name = "api:frigate_recording_downloader:cameras"
    requires_auth = True

    async def get(self, request):
        hass = request.app["hass"]
        if not request["hass_user"].is_admin:
            return self.json({"error": "Administrator access required."}, status_code=403)
        internal_url, _, verify_ssl = get_frigate_settings(hass)
        session = async_get_clientsession(hass)
        try:
            async with session.get(
                f"{internal_url}/api/config",
                ssl=verify_ssl,
                timeout=ClientTimeout(total=15),
            ) as response:
                if response.status != 200:
                    return self.json(
                        {"error": f"Frigate camera discovery returned HTTP {response.status}."},
                        status_code=502,
                    )
                config = await response.json()
        except (ClientError, TimeoutError, ValueError):
            _LOGGER.exception("Unable to discover Frigate cameras")
            return self.json(
                {"error": "Cannot reach Frigate's local camera API."},
                status_code=502,
            )

        cameras = config.get("cameras", {})
        if not isinstance(cameras, dict):
            return self.json({"error": "Unexpected Frigate camera configuration."}, status_code=502)
        return self.json({"cameras": sorted(c for c in cameras if CAMERA_RE.fullmatch(c))})


class RecordingDatesView(HomeAssistantView):
    """Return recording intervals for a calendar month without Frigate credentials."""

    url = "/api/frigate_recording_downloader/recordings"
    name = "api:frigate_recording_downloader:recordings"
    requires_auth = True

    async def get(self, request):
        hass = request.app["hass"]
        if not request["hass_user"].is_admin:
            return self.json({"error": "Administrator access required."}, status_code=403)
        camera = request.query.get("camera", "")

        if not CAMERA_RE.fullmatch(camera):
            return self.json({"error": "Invalid camera name."}, status_code=400)

        internal_url, _, verify_ssl = get_frigate_settings(hass)

        if request.query.get("latest") == "1":
            timezone_name = request.query.get("timezone", "UTC")
            if await dt_util.async_get_time_zone(timezone_name) is None:
                return self.json({"error": "Invalid timezone."}, status_code=400)

            session = async_get_clientsession(hass)
            camera_path = quote(camera, safe="")
            try:
                async with session.get(
                    f"{internal_url}/api/{camera_path}/recordings/summary",
                    params={"timezone": timezone_name},
                    ssl=verify_ssl,
                    timeout=ClientTimeout(total=30),
                ) as response:
                    if response.status != 200:
                        _LOGGER.warning(
                            "Frigate latest-recording lookup returned HTTP %s for camera %s",
                            response.status,
                            camera,
                        )
                        return self.json(
                            {"error": "Frigate could not retrieve the latest recording date."},
                            status_code=502,
                        )
                    summary = await response.json()
            except (ClientError, TimeoutError, ValueError):
                _LOGGER.exception("Unable to retrieve latest Frigate recording date")
                return self.json(
                    {"error": "Could not reach Frigate to retrieve the latest recording date."},
                    status_code=502,
                )

            if not isinstance(summary, list):
                return self.json(
                    {"error": "Frigate returned an unexpected recording summary."},
                    status_code=502,
                )
            recorded_days = [
                item.get("day")
                for item in summary
                if isinstance(item, dict)
                and isinstance(item.get("day"), str)
                and item.get("hours")
            ]
            return self.json({"latest_date": max(recorded_days) if recorded_days else None})

        try:
            start_ts = int(request.query.get("start", ""))
            end_ts = int(request.query.get("end", ""))
        except (TypeError, ValueError):
            return self.json({"error": "A valid calendar date range is required."}, status_code=400)
        if start_ts < 0 or end_ts <= start_ts or end_ts - start_ts > 32 * 24 * 60 * 60:
            return self.json({"error": "Calendar range must cover no more than 32 days."}, status_code=400)

        session = async_get_clientsession(hass)
        camera_path = quote(camera, safe="")
        try:
            async with session.get(
                f"{internal_url}/api/{camera_path}/recordings",
                params={"after": start_ts, "before": end_ts},
                ssl=verify_ssl,
                timeout=ClientTimeout(total=30),
            ) as response:
                if response.status != 200:
                    _LOGGER.warning(
                        "Frigate calendar lookup returned HTTP %s for camera %s",
                        response.status,
                        camera,
                    )
                    return self.json(
                        {"error": "Frigate could not retrieve recording dates."},
                        status_code=502,
                    )
                recordings = await response.json()
        except (ClientError, TimeoutError, ValueError):
            _LOGGER.exception("Unable to retrieve Frigate recording dates")
            return self.json(
                {"error": "Could not reach Frigate to retrieve recording dates."},
                status_code=502,
            )

        if not isinstance(recordings, list):
            return self.json(
                {"error": "Frigate returned an unexpected recordings response."},
                status_code=502,
            )

        intervals = []
        for recording in recordings:
            if not isinstance(recording, dict):
                continue
            try:
                segment_start = float(recording["start_time"])
                segment_end = float(recording["end_time"])
            except (KeyError, TypeError, ValueError):
                continue
            if not math.isfinite(segment_start) or not math.isfinite(segment_end):
                continue
            clipped_start = max(float(start_ts), segment_start)
            clipped_end = min(float(end_ts), segment_end)
            if clipped_end > clipped_start:
                intervals.append([clipped_start, clipped_end])

        return self.json({"intervals": intervals})


class DownloadTicketView(HomeAssistantView):
    """Authenticate, verify recording availability, and mint a signed download URL."""

    url = "/api/frigate_recording_downloader/ticket"
    name = "api:frigate_recording_downloader:ticket"
    requires_auth = True

    async def post(self, request):
        hass = request.app["hass"]
        if not request["hass_user"].is_admin:
            return self.json({"error": "Administrator access required."}, status_code=403)
        try:
            data = await request.json()
        except (ValueError, web.HTTPBadRequest):
            return self.json({"error": "Invalid request body."}, status_code=400)
        if not isinstance(data, dict):
            return self.json({"error": "Invalid request body."}, status_code=400)

        camera = data.get("camera")
        username = data.get("username")
        password = data.get("password")
        try:
            start_ts = int(data.get("start"))
            duration_seconds = int(data.get("duration"))
        except (TypeError, ValueError):
            return self.json({"error": "Invalid recording start time or duration."}, status_code=400)

        if not isinstance(camera, str) or not CAMERA_RE.fullmatch(camera):
            return self.json({"error": "Invalid camera name."}, status_code=400)
        if start_ts < 0 or not MIN_CLIP_SECONDS <= duration_seconds <= MAX_CLIP_SECONDS:
            return self.json(
                {"error": "Duration must be between 1 minute and 24 hours."},
                status_code=400,
            )

        # Frigate cannot provide footage from the future. Reject future starts
        # as an ordinary no-recordings result, and never ask Frigate to query
        # beyond the current time (which can produce an upstream HTTP 500).
        now = int(time.time())
        if start_ts >= now:
            return self.json(
                {
                    "error": (
                        "No recordings are available for the selected camera and time period. "
                        "The selected start time is in the future."
                    )
                },
                status_code=404,
            )

        end_ts = min(start_ts + duration_seconds, now)
        if (
            not isinstance(username, str)
            or not username
            or not isinstance(password, str)
            or not password
        ):
            return self.json({"error": "Frigate username and password are required."}, status_code=400)

        internal_url, auth_url, verify_ssl = get_frigate_settings(hass)
        ha_session = async_get_clientsession(hass)
        try:
            async with ha_session.get(
                f"{internal_url}/api/config",
                ssl=verify_ssl,
                timeout=ClientTimeout(total=15),
            ) as cfg_response:
                if cfg_response.status != 200:
                    return self.json({"error": "Frigate camera discovery failed."}, status_code=502)
                config = await cfg_response.json()
            if camera not in config.get("cameras", {}):
                return self.json(
                    {"error": "Camera is not present in Frigate's current configuration."},
                    status_code=400,
                )

            # Keep Frigate authentication cookies isolated from HA's shared session.
            async with ClientSession(cookie_jar=DummyCookieJar()) as frigate_session:
                async with frigate_session.post(
                    f"{auth_url}/api/login",
                    json={"user": username, "password": password},
                    ssl=verify_ssl,
                    timeout=ClientTimeout(total=20),
                ) as login_response:
                    if login_response.status != 200:
                        return self.json(
                            {"error": "Frigate rejected the username or password."},
                            status_code=401,
                        )
                    cookie = login_response.cookies.get("frigate_token")
                    if cookie is None:
                        return self.json(
                            {"error": "Frigate login did not return its authentication cookie."},
                            status_code=502,
                        )
                    frigate_token = cookie.value
                    frigate_cookie = f"frigate_token={frigate_token}"

                camera_path = quote(camera, safe="")
                async with frigate_session.get(
                    f"{auth_url}/api/{camera_path}/recordings",
                    params={"after": start_ts, "before": end_ts},
                    headers={"Cookie": frigate_cookie},
                    ssl=verify_ssl,
                    timeout=ClientTimeout(total=30),
                ) as recordings_response:
                    if recordings_response.status != 200:
                        _LOGGER.warning(
                            "Frigate recordings lookup returned HTTP %s for camera %s",
                            recordings_response.status,
                            camera,
                        )
                        return self.json(
                            {
                                "error": (
                                    "Frigate could not check recording availability "
                                    f"(HTTP {recordings_response.status})."
                                )
                            },
                            status_code=502,
                        )
                    recordings = await recordings_response.json()
                available_seconds, interval_count = _available_recording_seconds(
                    recordings, start_ts, end_ts
                )
        except ValueError as err:
            _LOGGER.warning("Invalid recordings response from Frigate: %s", err)
            return self.json({"error": "Frigate returned invalid recording availability data."}, status_code=502)
        except (ClientError, TimeoutError):
            _LOGGER.exception("Frigate authentication or recording availability check failed")
            return self.json(
                {"error": "Could not authenticate with Frigate or check recording availability."},
                status_code=502,
            )

        if available_seconds <= 0:
            return self.json(
                {
                    "error": (
                        "No recordings are available for the selected camera and time period. "
                        "Check that recording was enabled and the footage is still within retention."
                    )
                },
                status_code=404,
            )

        # Put only non-secret recording parameters in the signed URL. The
        # Frigate session token is delivered as a short-lived HttpOnly cookie,
        # never in a URL or JavaScript-readable response body.
        download_query = urlencode(
            {"camera": camera, "start": start_ts, "end": end_ts}
        )
        download_path = async_sign_path(
            hass,
            f"{DOWNLOAD_COOKIE_PATH}?{download_query}",
            timedelta(seconds=DOWNLOAD_URL_TTL_SECONDS),
        )
        response = self.json(
            {
                "download_path": download_path,
                "expires_in": DOWNLOAD_URL_TTL_SECONDS,
                "requested_seconds": duration_seconds,
                "available_seconds": available_seconds,
                "recording_intervals": interval_count,
            }
        )
        response.set_cookie(
            DOWNLOAD_COOKIE_NAME,
            frigate_token,
            max_age=DOWNLOAD_URL_TTL_SECONDS,
            httponly=True,
            secure=request.secure,
            samesite="Strict",
            path=DOWNLOAD_COOKIE_PATH,
        )
        return response


class StreamDownloadView(HomeAssistantView):
    """Stream an authenticated, signed MP4 download directly to the browser."""

    url = DOWNLOAD_COOKIE_PATH
    name = "api:frigate_recording_downloader:download"
    requires_auth = True
    cors_allowed = False

    async def get(self, request):
        hass = request.app["hass"]
        if not request["hass_user"].is_admin:
            response = self.json(
                {"error": "Administrator access required."}, status_code=403
            )
            response.del_cookie(DOWNLOAD_COOKIE_NAME, path=DOWNLOAD_COOKIE_PATH)
            return response

        def error_response(status, message):
            response = web.Response(status=status, text=message)
            response.del_cookie(DOWNLOAD_COOKIE_NAME, path=DOWNLOAD_COOKIE_PATH)
            return response

        camera_name = request.query.get("camera", "")
        try:
            start_ts = int(request.query.get("start", ""))
            end_ts = int(request.query.get("end", ""))
        except (TypeError, ValueError):
            return error_response(400, "Invalid download request.")

        frigate_token = request.cookies.get(DOWNLOAD_COOKIE_NAME)
        if (
            not CAMERA_RE.fullmatch(camera_name)
            or not frigate_token
            or start_ts < 0
            or end_ts <= start_ts
            or end_ts - start_ts > MAX_CLIP_SECONDS
        ):
            return error_response(400, "Invalid or expired download request.")

        internal_url, _, _ = get_frigate_settings(hass)
        direct_api_url = get_frigate_direct_api_url(internal_url)
        camera = quote(camera_name, safe="")
        clip_url = (
            f"{direct_api_url}/{camera}/start/{start_ts}/end/{end_ts}/clip.mp4"
        )
        filename = (
            f"{camera_name}_{datetime.fromtimestamp(start_ts).strftime('%Y%m%d_%H%M')}.mp4"
        )
        frigate_cookie = f"frigate_token={frigate_token}"

        response_prepared = False
        try:
            async with ClientSession(
                cookie_jar=DummyCookieJar(), auto_decompress=False
            ) as frigate_session:
                # Authenticate directly with Frigate's Python API. Its /auth
                # endpoint validates the JWT cookie and returns the identity
                # headers normally added by Frigate's Nginx proxy.
                async with frigate_session.get(
                    f"{direct_api_url}/auth",
                    headers={"Cookie": frigate_cookie},
                    ssl=False,
                    timeout=ClientTimeout(total=15),
                ) as auth_response:
                    if auth_response.status != 202:
                        _LOGGER.warning(
                            "Direct Frigate authentication returned HTTP %s for camera %s",
                            auth_response.status,
                            camera_name,
                        )
                        return error_response(
                            401, "Frigate authentication expired or was rejected."
                        )
                    remote_user = auth_response.headers.get("remote-user")
                    remote_role = auth_response.headers.get("remote-role")
                    if not remote_user or not remote_role:
                        _LOGGER.error(
                            "Frigate authentication response omitted identity headers"
                        )
                        return error_response(
                            502, "Frigate did not provide authenticated identity details."
                        )

                # Pass only the identity headers returned by Frigate's own
                # authentication endpoint to the camera-scoped clip route.
                async with frigate_session.get(
                    clip_url,
                    headers={
                        "remote-user": remote_user,
                        "remote-role": remote_role,
                        "Accept-Encoding": "identity",
                    },
                    ssl=False,
                    timeout=ClientTimeout(total=None, sock_connect=30),
                ) as upstream:
                    if upstream.status != 200:
                        _LOGGER.warning(
                            "Frigate clip request returned HTTP %s for camera %s",
                            upstream.status,
                            camera_name,
                        )
                        return error_response(
                            502,
                            f"Frigate could not provide this recording (HTTP {upstream.status}).",
                        )
                    if "video/mp4" not in upstream.headers.get("Content-Type", "").lower():
                        return error_response(
                            502, "Frigate did not return an MP4 file."
                        )

                    headers = {
                        "Content-Type": "video/mp4",
                        "Content-Disposition": f'attachment; filename="{filename}"',
                        "Cache-Control": "no-store",
                        "X-Content-Type-Options": "nosniff",
                        "Referrer-Policy": "no-referrer",
                    }
                    # Frigate generates this MP4 as a streaming response. Do not
                    # copy an upstream Content-Length: the clip is produced by
                    # FFmpeg and its response length is not known in advance.
                    # Force the browser connection closed after the final chunk
                    # so completion does not depend on HTTP keep-alive behavior.
                    response = web.StreamResponse(status=200, headers=headers)
                    response.force_close()
                    response.del_cookie(
                        DOWNLOAD_COOKIE_NAME, path=DOWNLOAD_COOKIE_PATH
                    )
                    await response.prepare(request)
                    response_prepared = True
                    bytes_sent = 0
                    try:
                        async for chunk in upstream.content.iter_chunked(
                            DOWNLOAD_CHUNK_SIZE
                        ):
                            await response.write(chunk)
                            bytes_sent += len(chunk)
                    except (ClientError, TimeoutError, ConnectionError, OSError):
                        _LOGGER.exception(
                            "MP4 stream interrupted for camera %s", camera_name
                        )
                        # Abort the response so the browser sees a truncated file,
                        # rather than a seemingly successful incomplete download.
                        if request.transport is not None:
                            request.transport.close()
                        return response

                await response.write_eof()
                _LOGGER.debug(
                    "Completed MP4 download for camera %s (%s bytes)",
                    camera_name,
                    bytes_sent,
                )
                return response
        except (ClientError, TimeoutError, ConnectionError, OSError):
            _LOGGER.exception("Frigate MP4 request failed for camera %s", camera_name)
            if response_prepared:
                raise
            return error_response(
                502, "Unable to complete the Frigate recording download."
            )
