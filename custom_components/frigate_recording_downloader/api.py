"""Authenticated Frigate proxy with short-lived signed download URLs."""
from __future__ import annotations

import asyncio
import hashlib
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

from .const import get_frigate_settings, is_user_allowed
from .recording import (
    available_recording_seconds,
    download_bytes_match,
    export_cleanup_ready,
    export_cleanup_url,
    export_creation_url,
    export_download_url,
    export_job_state,
    export_job_url,
    export_record_url,
    legacy_export_cleanup_url,
    stale_downloader_export_id,
)

_LOGGER = logging.getLogger(__name__)

DOWNLOAD_URL_TTL_SECONDS = 6 * 60 * 60
DOWNLOAD_COOKIE_NAME = "frigate_recording_downloader_auth"
DOWNLOAD_COOKIE_SCOPE = "/api/frigate_recording_downloader/"
DOWNLOAD_COOKIE_PATH = f"{DOWNLOAD_COOKIE_SCOPE}download"
DOWNLOAD_STATUS_PATH = f"{DOWNLOAD_COOKIE_SCOPE}status"
DOWNLOAD_CANCEL_PATH = f"{DOWNLOAD_COOKIE_SCOPE}cancel"
MIN_CLIP_SECONDS = 60
MAX_CLIP_SECONDS = 24 * 60 * 60
CAMERA_RE = re.compile(r"^[A-Za-z0-9_.-]{1,128}$")
SESSION_COOKIE_NAME_PREFIX = "frigate_recording_downloader_session"
SESSION_COOKIE_PATH = DOWNLOAD_COOKIE_SCOPE


async def _delete_frigate_export(session, auth_url, export_id, headers, verify_ssl):
    """Delete one integration-created export using the supported Frigate API."""
    async with session.post(
        export_cleanup_url(auth_url),
        json={"ids": [export_id]},
        headers=headers,
        ssl=verify_ssl,
        timeout=ClientTimeout(total=20),
    ) as response:
        status = response.status

    if status in (404, 405):
        async with session.delete(
            legacy_export_cleanup_url(auth_url, export_id),
            headers=headers,
            ssl=verify_ssl,
            timeout=ClientTimeout(total=20),
        ) as response:
            status = response.status
    return status



async def _cleanup_stale_downloader_exports(session, auth_url, headers, verify_ssl):
    """Remove only completed downloader exports older than 24 hours."""
    try:
        async with session.get(
            f"{auth_url.rstrip('/')}/api/exports",
            headers=headers,
            ssl=verify_ssl,
            timeout=ClientTimeout(total=20),
        ) as response:
            if response.status != 200:
                _LOGGER.warning(
                    "Could not check old Frigate exports for cleanup: HTTP %s.",
                    response.status,
                )
                return
            exports = await response.json()

        if not isinstance(exports, list):
            _LOGGER.warning("Frigate returned an invalid export list; skipping old-export cleanup.")
            return

        now = time.time()
        for exported in exports:
            export_id = stale_downloader_export_id(exported, now)
            if export_id is None:
                continue
            try:
                status = await _delete_frigate_export(
                    session, auth_url, export_id, headers, verify_ssl
                )
                if status in (200, 204, 404):
                    _LOGGER.info("Removed stale Frigate downloader export %s.", export_id)
                else:
                    _LOGGER.warning(
                        "Could not remove stale Frigate downloader export %s: HTTP %s.",
                        export_id,
                        status,
                    )
            except (ClientError, TimeoutError):
                _LOGGER.warning(
                    "Could not remove stale Frigate downloader export %s.",
                    export_id,
                    exc_info=True,
                )
    except (ClientError, TimeoutError, ValueError):
        _LOGGER.warning("Could not inspect old Frigate exports for cleanup.", exc_info=True)


async def _cleanup_abandoned_export(export_id, auth_url, verify_ssl, frigate_token):
    """Wait for an abandoned export to finish, then remove only that export."""
    headers = {"Cookie": f"frigate_token={frigate_token}"}
    deadline = time.monotonic() + DOWNLOAD_URL_TTL_SECONDS

    try:
        async with ClientSession(cookie_jar=DummyCookieJar()) as session:
            while time.monotonic() < deadline:
                try:
                    async with session.get(
                        export_record_url(auth_url, export_id),
                        headers=headers,
                        ssl=verify_ssl,
                        timeout=ClientTimeout(total=20),
                    ) as response:
                        if response.status == 404:
                            # The export may not be visible immediately after creation,
                            # or it may already have been removed.
                            await asyncio.sleep(15)
                            continue
                        if response.status in (401, 403):
                            _LOGGER.warning(
                                "Cannot clean up abandoned Frigate export %s: "
                                "the Frigate account lacks permission (HTTP %s).",
                                export_id,
                                response.status,
                            )
                            return
                        if response.status != 200:
                            _LOGGER.warning(
                                "Cannot inspect abandoned Frigate export %s: HTTP %s.",
                                export_id,
                                response.status,
                            )
                            await asyncio.sleep(30)
                            continue
                        exported = await response.json()

                    if export_cleanup_ready(exported):
                        status = await _delete_frigate_export(
                            session, auth_url, export_id, headers, verify_ssl
                        )
                        if status in (200, 204, 404):
                            _LOGGER.info(
                                "Removed abandoned Frigate export %s.", export_id
                            )
                        else:
                            _LOGGER.warning(
                                "Could not remove abandoned Frigate export %s: "
                                "Frigate returned HTTP %s. Delete it from Frigate's Exports page.",
                                export_id,
                                status,
                            )
                        return
                except (ClientError, TimeoutError, ValueError):
                    _LOGGER.warning(
                        "Temporary error while cleaning up abandoned Frigate export %s; will retry.",
                        export_id,
                        exc_info=True,
                    )
                await asyncio.sleep(15)

        _LOGGER.warning(
            "Abandoned Frigate export %s was not cleaned up before the cleanup timeout. "
            "Check Frigate's Exports page.",
            export_id,
        )
    except asyncio.CancelledError:
        raise


def _schedule_export_cleanup(hass, export_id, auth_url, verify_ssl, frigate_token):
    """Start at most one in-memory cleanup task for an abandoned export."""
    tasks = hass.data.setdefault("frigate_recording_downloader_cleanup_tasks", {})
    existing = tasks.get(export_id)
    if existing is not None and not existing.done():
        return

    task = hass.async_create_task(
        _cleanup_abandoned_export(
            export_id, auth_url, verify_ssl, frigate_token
        )
    )
    tasks[export_id] = task
    task.add_done_callback(
        lambda completed: tasks.pop(export_id, None)
        if tasks.get(export_id) is completed
        else None
    )



def _session_cookie_name(request):
    """Keep remembered Frigate sessions isolated between Home Assistant users."""
    user_id = request["hass_user"].id
    user_hash = hashlib.sha256(user_id.encode("utf-8")).hexdigest()[:16]
    return f"{SESSION_COOKIE_NAME_PREFIX}_{user_hash}"


def _frigate_cookie_max_age(cookie):
    """Return Frigate's own cookie lifetime, if it supplied one."""
    if cookie is None:
        return None
    try:
        value = int(cookie["max-age"])
    except (KeyError, TypeError, ValueError):
        return None
    return value if value > 0 else None


def _set_remembered_session(response, request, token, cookie=None):
    """Store the Frigate JWT only in this browser's scoped HttpOnly cookie."""
    response.set_cookie(
        _session_cookie_name(request),
        token,
        max_age=_frigate_cookie_max_age(cookie),
        httponly=True,
        secure=request.secure,
        samesite="Strict",
        path=SESSION_COOKIE_PATH,
    )


async def _authenticate_frigate(session, auth_url, verify_ssl, token=None, username=None, password=None):
    """Validate/refresh a remembered Frigate token, or log in with submitted credentials."""
    refreshed_cookie = None
    if token:
        async with session.get(
            f"{auth_url.rstrip('/')}/api/auth",
            headers={"Cookie": f"frigate_token={token}"},
            ssl=verify_ssl,
            timeout=ClientTimeout(total=15),
        ) as auth_response:
            if auth_response.status in (200, 202):
                refreshed_cookie = auth_response.cookies.get("frigate_token")
                if refreshed_cookie is not None:
                    token = refreshed_cookie.value
                return token, refreshed_cookie
            if auth_response.status not in (401, 403):
                raise ClientError(f"Frigate authentication check returned HTTP {auth_response.status}")

    if not isinstance(username, str) or not username or not isinstance(password, str) or not password:
        raise PermissionError("Frigate authentication is required.")

    async with session.post(
        f"{auth_url.rstrip('/')}/api/login",
        json={"user": username, "password": password},
        ssl=verify_ssl,
        timeout=ClientTimeout(total=20),
    ) as login_response:
        if login_response.status != 200:
            if login_response.status in (401, 403):
                raise PermissionError("Frigate rejected the username or password.")
            raise ClientError(f"Frigate login returned HTTP {login_response.status}")
        login_cookie = login_response.cookies.get("frigate_token")
        if login_cookie is None:
            raise ClientError("Frigate login did not return its authentication cookie.")
        return login_cookie.value, login_cookie


class FrigateSessionView(HomeAssistantView):
    """Validate and refresh the remembered Frigate session for this browser."""

    url = "/api/frigate_recording_downloader/session"
    name = "api:frigate_recording_downloader:session"
    requires_auth = True

    async def get(self, request):
        hass = request.app["hass"]
        if not is_user_allowed(hass, request["hass_user"]):
            return self.json({"error": "Administrator access required."}, status_code=403)

        token = request.cookies.get(_session_cookie_name(request))
        if not token:
            return self.json({"authenticated": False})

        _, auth_url, verify_ssl = get_frigate_settings(hass)
        try:
            async with ClientSession(cookie_jar=DummyCookieJar()) as session:
                async with session.get(
                    f"{auth_url.rstrip('/')}/api/auth",
                    headers={"Cookie": f"frigate_token={token}"},
                    ssl=verify_ssl,
                    timeout=ClientTimeout(total=15),
                ) as auth_response:
                    if auth_response.status in (200, 202):
                        refreshed_cookie = auth_response.cookies.get("frigate_token")
                        response = self.json({"authenticated": True})
                        if refreshed_cookie is not None:
                            _set_remembered_session(response, request, refreshed_cookie.value, refreshed_cookie)
                        return response
                    if auth_response.status in (401, 403):
                        response = self.json({"authenticated": False})
                        response.del_cookie(_session_cookie_name(request), path=SESSION_COOKIE_PATH)
                        return response
                    return self.json(
                        {"error": f"Frigate session validation returned HTTP {auth_response.status}."},
                        status_code=502,
                    )
        except (ClientError, TimeoutError):
            _LOGGER.warning("Unable to validate the remembered Frigate session.", exc_info=True)
            return self.json({"error": "Could not validate the Frigate session."}, status_code=502)


class FrigateSessionLogoutView(HomeAssistantView):
    """Forget the remembered Frigate session in this browser."""

    url = "/api/frigate_recording_downloader/session/logout"
    name = "api:frigate_recording_downloader:session_logout"
    requires_auth = True

    async def post(self, request):
        hass = request.app["hass"]
        if not is_user_allowed(hass, request["hass_user"]):
            return self.json({"error": "Administrator access required."}, status_code=403)
        response = self.json({"success": True})
        response.del_cookie(_session_cookie_name(request), path=SESSION_COOKIE_PATH)
        return response


class CamerasView(HomeAssistantView):
    """Discover camera names from Frigate's local config API."""

    url = "/api/frigate_recording_downloader/cameras"
    name = "api:frigate_recording_downloader:cameras"
    requires_auth = True

    async def get(self, request):
        hass = request.app["hass"]
        if not is_user_allowed(hass, request["hass_user"]):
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
        if not is_user_allowed(hass, request["hass_user"]):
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
        if not is_user_allowed(hass, request["hass_user"]):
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
        if (username is not None or password is not None) and (
            not isinstance(username, str) or not username
            or not isinstance(password, str) or not password
        ):
            return self.json({"error": "Provide both Frigate username and password."}, status_code=400)
        remember_device = data.get("remember_device") is True
        remembered_token = request.cookies.get(_session_cookie_name(request))
        session_cookie = None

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
                try:
                    frigate_token, session_cookie = await _authenticate_frigate(
                        frigate_session,
                        auth_url,
                        verify_ssl,
                        token=remembered_token,
                        username=username,
                        password=password,
                    )
                except PermissionError as err:
                    response = self.json({"error": str(err)}, status_code=401)
                    if remembered_token:
                        response.del_cookie(_session_cookie_name(request), path=SESSION_COOKIE_PATH)
                    return response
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
                available_seconds, interval_count = available_recording_seconds(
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

        try:
            async with ClientSession(cookie_jar=DummyCookieJar()) as frigate_session:
                # Sweep old temporary exports before creating another one. The
                # helper only targets this integration's completed exports.
                await _cleanup_stale_downloader_exports(
                    frigate_session,
                    auth_url,
                    {"Cookie": f"frigate_token={frigate_token}"},
                    verify_ssl,
                )
                async with frigate_session.post(
                    export_creation_url(auth_url, camera, start_ts, end_ts),
                    json={"source": "recordings"},
                    headers={"Cookie": f"frigate_token={frigate_token}"},
                    ssl=verify_ssl,
                    timeout=ClientTimeout(total=30),
                ) as export_response:
                    export_data = await export_response.json()
                    if export_response.status not in (200, 202):
                        _LOGGER.warning(
                            "Frigate export creation returned HTTP %s for camera %s: %s",
                            export_response.status,
                            camera,
                            export_data.get("message", "no details"),
                        )
                        return self.json(
                            {
                                "error": export_data.get("message")
                                or f"Frigate could not start the export (HTTP {export_response.status})."
                            },
                            status_code=502,
                        )
                    export_id = export_data.get("export_id")
                    if export_data.get("success") is not True or not isinstance(export_id, str):
                        return self.json(
                            {
                                "error": export_data.get("message")
                                or "Frigate did not return a valid export ID."
                            },
                            status_code=502,
                        )
        except (ClientError, TimeoutError, ValueError):
            _LOGGER.exception("Unable to start Frigate export for camera %s", camera)
            return self.json(
                {"error": "Could not start the Frigate MP4 export. Check the Frigate connection and logs."},
                status_code=502,
            )

        # The export ID is non-secret, but both endpoints are signed and require
        # the short-lived HttpOnly Frigate cookie set below.
        export_query = urlencode({"export_id": export_id})
        status_path = async_sign_path(
            hass,
            f"{DOWNLOAD_STATUS_PATH}?{export_query}",
            timedelta(seconds=DOWNLOAD_URL_TTL_SECONDS),
        )
        download_query = urlencode(
            {"export_id": export_id, "camera": camera, "start": start_ts}
        )
        download_path = async_sign_path(
            hass,
            f"{DOWNLOAD_COOKIE_PATH}?{download_query}",
            timedelta(seconds=DOWNLOAD_URL_TTL_SECONDS),
        )
        cancel_path = async_sign_path(
            hass,
            f"{DOWNLOAD_CANCEL_PATH}?{export_query}",
            timedelta(seconds=DOWNLOAD_URL_TTL_SECONDS),
        )
        response = self.json(
            {
                "status_path": status_path,
                "cancel_path": cancel_path,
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
            path=DOWNLOAD_COOKIE_SCOPE,
        )
        if remember_device:
            if session_cookie is not None:
                _set_remembered_session(response, request, frigate_token, session_cookie)
        elif remembered_token:
            response.del_cookie(_session_cookie_name(request), path=SESSION_COOKIE_PATH)
        return response


class ExportStatusView(HomeAssistantView):
    """Report Frigate export progress without holding the browser download open."""

    url = DOWNLOAD_STATUS_PATH
    name = "api:frigate_recording_downloader:export_status"
    requires_auth = True

    async def get(self, request):
        hass = request.app["hass"]
        if not is_user_allowed(hass, request["hass_user"]):
            return self.json({"error": "Administrator access required."}, status_code=403)

        export_id = request.query.get("export_id", "")
        frigate_token = request.cookies.get(DOWNLOAD_COOKIE_NAME)
        if not re.fullmatch(r"[A-Za-z0-9_.-]{1,160}", export_id) or not frigate_token:
            return self.json({"error": "Invalid or expired export request."}, status_code=400)

        _, auth_url, verify_ssl = get_frigate_settings(hass)
        headers = {"Cookie": f"frigate_token={frigate_token}"}

        try:
            async with ClientSession(cookie_jar=DummyCookieJar()) as frigate_session:
                job = None
                async with frigate_session.get(
                    export_job_url(auth_url, export_id),
                    headers=headers,
                    ssl=verify_ssl,
                    timeout=ClientTimeout(total=20),
                ) as job_response:
                    if job_response.status == 200:
                        job = await job_response.json()
                    elif job_response.status not in (404, 405):
                        _LOGGER.warning(
                            "Frigate export job lookup returned HTTP %s for export %s",
                            job_response.status,
                            export_id,
                        )
                        return self.json(
                            {"error": f"Frigate export status lookup failed (HTTP {job_response.status})."},
                            status_code=502,
                        )

                if job:
                    job_status = str(job.get("status", "")).lower()
                    state = export_job_state(job_status)
                    if state == "failed":
                        _schedule_export_cleanup(
                            hass, export_id, auth_url, verify_ssl, frigate_token
                        )
                        return self.json(
                            {
                                "status": "failed",
                                "error": job.get("error_message") or "Frigate could not complete this export.",
                            }
                        )
                    if state != "ready":
                        return self.json(
                            {
                                "status": "running",
                                "current_step": job.get("current_step") or job_status or "preparing",
                                "progress_percent": job.get("progress_percent"),
                            }
                        )

                # The jobs endpoint was added after the export API. This
                # persistent export record is also the compatibility path for
                # older Frigate releases without /api/jobs/export/{id}.
                async with frigate_session.get(
                    export_record_url(auth_url, export_id),
                    headers=headers,
                    ssl=verify_ssl,
                    timeout=ClientTimeout(total=20),
                ) as export_response:
                    if export_response.status == 404 and job:
                        # Frigate may briefly remove the in-memory job before
                        # the completed export row becomes visible.
                        return self.json(
                            {"status": "running", "current_step": "finalizing", "progress_percent": None}
                        )
                    if export_response.status != 200:
                        return self.json(
                            {"error": f"Frigate export lookup failed (HTTP {export_response.status})."},
                            status_code=502,
                        )
                    exported = await export_response.json()

                if not export_cleanup_ready(exported):
                    return self.json(
                        {
                            "status": "running",
                            "current_step": "preparing",
                            "progress_percent": None,
                        }
                    )

                try:
                    export_download_url(auth_url, exported.get("video_path"))
                except ValueError as err:
                    _LOGGER.warning("Frigate returned an invalid export path for %s: %s", export_id, err)
                    return self.json({"status": "failed", "error": "Frigate returned an invalid MP4 export path."})

                return self.json({"status": "ready"})
        except (ClientError, TimeoutError, ValueError):
            _LOGGER.exception("Unable to retrieve Frigate export status for %s", export_id)
            return self.json(
                {"error": "Could not retrieve export status from Frigate. Check the Frigate connection and logs."},
                status_code=502,
            )


class CancelExportView(HomeAssistantView):
    """Schedule cleanup when the user abandons an in-progress export."""

    url = DOWNLOAD_CANCEL_PATH
    name = "api:frigate_recording_downloader:cancel_export"
    requires_auth = True

    async def post(self, request):
        hass = request.app["hass"]
        if not is_user_allowed(hass, request["hass_user"]):
            return self.json({"error": "Administrator access required."}, status_code=403)

        export_id = request.query.get("export_id", "")
        frigate_token = request.cookies.get(DOWNLOAD_COOKIE_NAME)
        if not re.fullmatch(r"[A-Za-z0-9_.-]{1,160}", export_id) or not frigate_token:
            return self.json({"error": "Invalid or expired export request."}, status_code=400)

        _, auth_url, verify_ssl = get_frigate_settings(hass)
        _schedule_export_cleanup(
            hass, export_id, auth_url, verify_ssl, frigate_token
        )
        return self.json(
            {"status": "cleanup_scheduled"},
            status_code=202,
        )


class StreamDownloadView(HomeAssistantView):
    """Stream a completed Frigate export directly to the browser."""

    url = DOWNLOAD_COOKIE_PATH
    name = "api:frigate_recording_downloader:download"
    requires_auth = True
    cors_allowed = False

    async def get(self, request):
        hass = request.app["hass"]
        if not is_user_allowed(hass, request["hass_user"]):
            response = self.json(
                {"error": "Administrator access required."}, status_code=403
            )
            response.del_cookie(DOWNLOAD_COOKIE_NAME, path=DOWNLOAD_COOKIE_SCOPE)
            return response

        def error_response(status, message):
            response = web.Response(status=status, text=message)
            response.del_cookie(DOWNLOAD_COOKIE_NAME, path=DOWNLOAD_COOKIE_SCOPE)
            return response

        export_id = request.query.get("export_id", "")
        camera_name = request.query.get("camera", "")
        try:
            start_ts = int(request.query.get("start", ""))
        except (TypeError, ValueError):
            return error_response(400, "Invalid download request.")
        frigate_token = request.cookies.get(DOWNLOAD_COOKIE_NAME)
        if (
            not re.fullmatch(r"[A-Za-z0-9_.-]{1,160}", export_id)
            or not CAMERA_RE.fullmatch(camera_name)
            or start_ts < 0
            or not frigate_token
        ):
            return error_response(400, "Invalid or expired export request.")

        _, auth_url, verify_ssl = get_frigate_settings(hass)
        headers = {"Cookie": f"frigate_token={frigate_token}"}
        filename = f"{camera_name}_{datetime.fromtimestamp(start_ts).strftime('%Y%m%d_%H%M')}.mp4"
        response_prepared = False
        export_ready = False
        bytes_sent = 0
        expected_bytes = None

        try:
            async with ClientSession(cookie_jar=DummyCookieJar()) as frigate_session:
                try:
                    async with frigate_session.get(
                        export_record_url(auth_url, export_id),
                        headers=headers,
                        ssl=verify_ssl,
                        timeout=ClientTimeout(total=20),
                    ) as export_response:
                        if export_response.status != 200:
                            return error_response(
                                502,
                                f"Frigate could not retrieve the completed export (HTTP {export_response.status}).",
                            )
                        exported = await export_response.json()

                    if not export_cleanup_ready(exported):
                        return error_response(409, "The Frigate export is not finished yet.")

                    download_url = export_download_url(auth_url, exported.get("video_path"))
                    export_ready = True
                    async with frigate_session.get(
                        download_url,
                        headers=headers,
                        ssl=verify_ssl,
                        timeout=ClientTimeout(total=None, sock_connect=30, sock_read=300),
                    ) as upstream:
                        if upstream.status != 200:
                            _LOGGER.warning(
                                "Frigate export file returned HTTP %s for export %s",
                                upstream.status,
                                export_id,
                            )
                            return error_response(
                                502,
                                f"Frigate could not provide the exported MP4 (HTTP {upstream.status}).",
                            )

                        content_type = upstream.headers.get("Content-Type", "").lower()
                        if content_type and not any(
                            accepted in content_type
                            for accepted in ("video/mp4", "application/octet-stream")
                        ):
                            return error_response(502, "Frigate did not return an MP4 file.")

                        expected_bytes = upstream.content_length
                        response = web.StreamResponse(
                            status=200,
                            headers={
                                "Content-Type": "video/mp4",
                                "Content-Disposition": f'attachment; filename="{filename}"',
                                "Cache-Control": "no-store",
                                "X-Content-Type-Options": "nosniff",
                                "Referrer-Policy": "no-referrer",
                                **(
                                    {"Content-Length": str(expected_bytes)}
                                    if expected_bytes is not None
                                    else {}
                                ),
                            },
                        )
                        response.del_cookie(
                            DOWNLOAD_COOKIE_NAME, path=DOWNLOAD_COOKIE_SCOPE
                        )
                        await response.prepare(request)
                        response_prepared = True
                        async for chunk in upstream.content.iter_chunked(1024 * 1024):
                            await response.write(chunk)
                            bytes_sent += len(chunk)

                        # A short upstream response must remain an incomplete
                        # HTTP download. Do not send EOF, which could make a
                        # truncated MP4 look like a successful transfer.
                        if not download_bytes_match(bytes_sent, expected_bytes):
                            raise ConnectionError(
                                f"Frigate export ended early: received {bytes_sent} "
                                f"of {expected_bytes} bytes."
                            )

                        await response.write_eof()
                        _LOGGER.info(
                            "Frigate MP4 export %s streamed successfully (%s bytes)",
                            export_id,
                            bytes_sent,
                        )
                        return response
                finally:
                    # These exports are created solely for this download. Remove
                    # the generated file/record after the transfer when Frigate
                    # credentials have permission to manage exports. A 403 is
                    # non-fatal for users with camera-only Frigate permissions.
                    if export_ready:
                        try:
                            cleanup_status = await _delete_frigate_export(
                                frigate_session, auth_url, export_id, headers, verify_ssl
                            )
                            if cleanup_status in (200, 204, 404):
                                _LOGGER.info(
                                    "Cleaned up temporary Frigate export %s.", export_id
                                )
                            elif cleanup_status in (401, 403):
                                _LOGGER.warning(
                                    "Frigate export %s remains on disk: the Frigate account "
                                    "does not have permission to delete exports (HTTP %s).",
                                    export_id,
                                    cleanup_status,
                                )
                            else:
                                _LOGGER.warning(
                                    "Could not clean up temporary Frigate export %s: "
                                    "Frigate returned HTTP %s. Check Frigate's Exports page.",
                                    export_id,
                                    cleanup_status,
                                )
                        except (ClientError, TimeoutError):
                            _LOGGER.warning(
                                "Could not clean up temporary Frigate export %s; "
                                "it may remain on disk.",
                                export_id,
                                exc_info=True,
                            )
        except (ClientError, TimeoutError, ConnectionError, OSError, ValueError):
            _LOGGER.exception(
                "Frigate MP4 export download failed for %s after sending %s bytes "
                "(expected %s bytes)",
                export_id,
                bytes_sent,
                expected_bytes if expected_bytes is not None else "unknown",
            )
            if response_prepared:
                # HTTP headers are already committed. Raising closes the
                # response without a successful EOF so the browser can detect
                # an interrupted/incomplete download.
                raise
            return error_response(502, "Unable to complete the Frigate recording download.")



class FrigateVersionView(HomeAssistantView):
    """Return the version reported by the configured Frigate instance."""

    url = "/api/frigate_recording_downloader/frigate-version"
    name = "api:frigate_recording_downloader:frigate_version"
    requires_auth = True

    async def get(self, request):
        hass = request.app["hass"]
        if not is_user_allowed(hass, request["hass_user"]):
            return self.json({"error": "Administrator access required."}, status_code=403)

        internal_url, _, verify_ssl = get_frigate_settings(hass)
        session = async_get_clientsession(hass)
        try:
            async with session.get(
                f"{internal_url}/api/version",
                ssl=verify_ssl,
                timeout=ClientTimeout(total=10),
            ) as response:
                if response.status != 200:
                    return self.json(
                        {"error": f"Frigate version lookup returned HTTP {response.status}."},
                        status_code=502,
                    )
                version = (await response.text()).strip()
        except (ClientError, TimeoutError, ValueError):
            _LOGGER.warning("Unable to retrieve Frigate version.", exc_info=True)
            return self.json(
                {"error": "Could not retrieve the Frigate version."},
                status_code=502,
            )

        if not version:
            return self.json({"error": "Frigate returned an invalid version."}, status_code=502)
        return self.json({"version": version})


class RecordingPreviewView(HomeAssistantView):
    """Return a short MP4 preview of an existing Frigate recording."""

    url = "/api/frigate_recording_downloader/preview"
    name = "api:frigate_recording_downloader:preview"
    requires_auth = True
    cors_allowed = False

    async def post(self, request):
        hass = request.app["hass"]
        if not is_user_allowed(hass, request["hass_user"]):
            return self.json({"error": "Administrator access required."}, status_code=403)
        try:
            data = await request.json()
        except (ValueError, web.HTTPBadRequest):
            return self.json({"error": "Invalid preview request."}, status_code=400)
        if not isinstance(data, dict):
            return self.json({"error": "Invalid preview request."}, status_code=400)

        camera = data.get("camera")
        username = data.get("username")
        password = data.get("password")
        try:
            start_ts = int(data.get("start"))
        except (TypeError, ValueError):
            return self.json({"error": "Invalid preview start time."}, status_code=400)
        now = int(time.time())
        if (
            not isinstance(camera, str)
            or not CAMERA_RE.fullmatch(camera)
            or start_ts < 0
            or start_ts >= now
        ):
            return self.json({"error": "A valid camera and past recording start time are required."}, status_code=400)

        if (username is not None or password is not None) and (
            not isinstance(username, str) or not username
            or not isinstance(password, str) or not password
        ):
            return self.json({"error": "Provide both Frigate username and password."}, status_code=400)
        remember_device = data.get("remember_device") is True
        remembered_token = request.cookies.get(_session_cookie_name(request))
        end_ts = min(start_ts + 15, now)
        _, auth_url, verify_ssl = get_frigate_settings(hass)
        try:
            async with ClientSession(cookie_jar=DummyCookieJar()) as session:
                try:
                    frigate_token, session_cookie = await _authenticate_frigate(
                        session,
                        auth_url,
                        verify_ssl,
                        token=remembered_token,
                        username=username,
                        password=password,
                    )
                except PermissionError as err:
                    response = self.json({"error": str(err)}, status_code=401)
                    if remembered_token:
                        response.del_cookie(_session_cookie_name(request), path=SESSION_COOKIE_PATH)
                    return response
                headers = {"Cookie": f"frigate_token={frigate_token}"}

                camera_path = quote(camera, safe="")
                async with session.get(
                    f"{auth_url}/api/{camera_path}/start/{start_ts}/end/{end_ts}/clip.mp4",
                    headers=headers,
                    ssl=verify_ssl,
                    timeout=ClientTimeout(total=45),
                ) as clip:
                    if clip.status != 200:
                        _LOGGER.warning(
                            "Frigate preview request returned HTTP %s for camera %s",
                            clip.status,
                            camera,
                        )
                        return self.json(
                            {"error": "Frigate could not create a preview for this recording."},
                            status_code=502,
                        )
                    content_type = clip.headers.get("Content-Type", "")
                    if "video" not in content_type.lower():
                        return self.json({"error": "Frigate returned an invalid preview format."}, status_code=502)
                    preview = await clip.read()
                    if not preview or len(preview) > 25 * 1024 * 1024:
                        return self.json({"error": "The preview was empty or exceeded the size limit."}, status_code=502)
            response = web.Response(
                body=preview,
                content_type="video/mp4",
                headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"},
            )
            if remember_device:
                if session_cookie is not None:
                    _set_remembered_session(response, request, frigate_token, session_cookie)
            elif remembered_token:
                response.del_cookie(_session_cookie_name(request), path=SESSION_COOKIE_PATH)
            return response
        except (ClientError, TimeoutError, ValueError):
            _LOGGER.exception("Unable to retrieve Frigate preview for camera %s", camera)
            return self.json({"error": "Could not retrieve the preview from Frigate."}, status_code=502)
