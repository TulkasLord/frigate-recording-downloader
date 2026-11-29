"""Authenticated Frigate proxy with short-lived one-use download tickets."""
from __future__ import annotations

import logging
import re
import secrets
import time
from datetime import datetime
from urllib.parse import quote

from aiohttp import ClientError, ClientSession, ClientTimeout, DummyCookieJar, web
from homeassistant.components.http import HomeAssistantView
from homeassistant.helpers.aiohttp_client import async_get_clientsession

_LOGGER = logging.getLogger(__name__)

# HA and Frigate share the host network in the documented deployment.
FRIGATE_INTERNAL_URL = "http://127.0.0.1:5000"
FRIGATE_AUTH_URL = "https://127.0.0.1:8971"
TICKET_TTL_SECONDS = 300
MAX_CLIP_SECONDS = 3600
CAMERA_RE = re.compile(r"^[A-Za-z0-9_.-]{1,128}$")


def _tickets(hass):
    return hass.data["frigate_recording_downloader"]["tickets"]


def _prune_tickets(tickets):
    now = time.monotonic()
    for key, value in list(tickets.items()):
        if value["expires"] <= now:
            tickets.pop(key, None)


class CamerasView(HomeAssistantView):
    """Discover camera names from Frigate's local config API."""

    url = "/api/frigate_recording_downloader/cameras"
    name = "api:frigate_recording_downloader:cameras"
    requires_auth = True

    async def get(self, request):
        hass = request.app["hass"]
        session = async_get_clientsession(hass)
        try:
            async with session.get(
                f"{FRIGATE_INTERNAL_URL}/api/config",
                timeout=ClientTimeout(total=15),
            ) as response:
                if response.status != 200:
                    return self.json(
                        {"error": f"Frigate camera discovery returned HTTP {response.status}."},
                        status=502,
                    )
                config = await response.json()
        except (ClientError, TimeoutError, ValueError):
            _LOGGER.exception("Unable to discover Frigate cameras")
            return self.json(
                {"error": "Cannot reach Frigate's local camera API."},
                status=502,
            )

        cameras = config.get("cameras", {})
        if not isinstance(cameras, dict):
            return self.json({"error": "Unexpected Frigate camera configuration."}, status=502)
        return self.json({"cameras": sorted(c for c in cameras if CAMERA_RE.fullmatch(c))})


class DownloadTicketView(HomeAssistantView):
    """Authenticate and mint a short-lived, one-use download ticket."""

    url = "/api/frigate_recording_downloader/ticket"
    name = "api:frigate_recording_downloader:ticket"
    requires_auth = True

    async def post(self, request):
        hass = request.app["hass"]
        try:
            data = await request.json()
        except (ValueError, web.HTTPBadRequest):
            return self.json({"error": "Invalid request body."}, status=400)

        camera = data.get("camera")
        username = data.get("username")
        password = data.get("password")
        try:
            start_ts = int(data.get("start"))
            end_ts = int(data.get("end"))
        except (TypeError, ValueError):
            return self.json({"error": "Invalid recording time."}, status=400)

        if not isinstance(camera, str) or not CAMERA_RE.fullmatch(camera):
            return self.json({"error": "Invalid camera name."}, status=400)
        if not isinstance(username, str) or not username or not isinstance(password, str) or not password:
            return self.json({"error": "Frigate username and password are required."}, status=400)
        if start_ts < 0 or end_ts - start_ts != MAX_CLIP_SECONDS:
            return self.json({"error": "The selected recording period must be exactly one hour."}, status=400)

        # Camera discovery is unauthenticated in Frigate's internal API. Keep
        # that request separate from the authenticated client session below.
        ha_session = async_get_clientsession(hass)
        try:
            async with ha_session.get(
                f"{FRIGATE_INTERNAL_URL}/api/config",
                timeout=ClientTimeout(total=15),
            ) as cfg_response:
                if cfg_response.status != 200:
                    return self.json({"error": "Frigate camera discovery failed."}, status=502)
                config = await cfg_response.json()
            if camera not in config.get("cameras", {}):
                return self.json({"error": "Camera is not present in Frigate's current configuration."}, status=400)

            # Do not use HA's shared aiohttp session for Frigate authentication:
            # its cookie jar is shared with other integrations. Capture the
            # HttpOnly cookie in an isolated, non-persistent session instead.
            async with ClientSession(cookie_jar=DummyCookieJar()) as frigate_session:
                async with frigate_session.post(
                    f"{FRIGATE_AUTH_URL}/api/login",
                    json={"user": username, "password": password},
                    ssl=False,
                    timeout=ClientTimeout(total=20),
                ) as login_response:
                    if login_response.status != 200:
                        return self.json({"error": "Frigate rejected the username or password."}, status=401)
                    cookie = login_response.cookies.get("frigate_token")
                    if cookie is None:
                        return self.json({"error": "Frigate login did not return its authentication cookie."}, status=502)
                    frigate_cookie = f"frigate_token={cookie.value}"
        except (ClientError, TimeoutError, ValueError):
            _LOGGER.exception("Frigate authentication or camera validation failed")
            return self.json({"error": "Could not authenticate with Frigate or validate the camera."}, status=502)

        tickets = _tickets(hass)
        _prune_tickets(tickets)
        ticket = secrets.token_urlsafe(32)
        tickets[ticket] = {
            "camera": camera,
            "start": start_ts,
            "end": end_ts,
            "cookie": frigate_cookie,
            "expires": time.monotonic() + TICKET_TTL_SECONDS,
        }
        return self.json(
            {
                "download_path": f"/api/frigate_recording_downloader/download/{ticket}",
                "expires_in": TICKET_TTL_SECONDS,
            }
        )


class StreamDownloadView(HomeAssistantView):
    """Stream a ticketed MP4 response directly to the browser."""

    url = "/api/frigate_recording_downloader/download/{ticket}"
    name = "api:frigate_recording_downloader:download"
    requires_auth = False  # The high-entropy, expiring, one-use ticket is the capability.
    cors_allowed = False

    async def get(self, request, ticket):
        hass = request.app["hass"]
        tickets = _tickets(hass)
        _prune_tickets(tickets)
        item = tickets.pop(ticket, None)  # Consume before making the upstream request.
        if item is None:
            return web.Response(status=404, text="Download ticket is invalid, expired, or already used.")

        camera = quote(item["camera"], safe="")
        clip_url = (
            f"{FRIGATE_AUTH_URL}/api/{camera}/start/{item['start']}/end/{item['end']}/clip.mp4"
        )
        filename = (
            f"{item['camera']}_{datetime.fromtimestamp(item['start']).strftime('%Y%m%d_%H%M')}.mp4"
        )

        # Use a separate cookie-less client session for the upstream clip request.
        # The Frigate token is passed only as an explicit request header.
        response_prepared = False
        try:
            async with ClientSession(cookie_jar=DummyCookieJar()) as frigate_session:
                async with frigate_session.get(
                    clip_url,
                    headers={"Cookie": item["cookie"]},
                    ssl=False,
                    timeout=ClientTimeout(total=None, sock_connect=30),
                ) as upstream:
                    if upstream.status != 200:
                        return web.Response(
                            status=502,
                            text=f"Frigate could not provide this recording (HTTP {upstream.status}).",
                        )
                    if "video/mp4" not in upstream.headers.get("Content-Type", "").lower():
                        return web.Response(status=502, text="Frigate did not return an MP4 file.")

                    headers = {
                        "Content-Type": "video/mp4",
                        "Content-Disposition": f'attachment; filename="{filename}"',
                        "Cache-Control": "no-store",
                        "X-Content-Type-Options": "nosniff",
                        "Referrer-Policy": "no-referrer",
                    }
                    if upstream.headers.get("Content-Length"):
                        headers["Content-Length"] = upstream.headers["Content-Length"]

                    response = web.StreamResponse(status=200, headers=headers)
                    await response.prepare(request)
                    response_prepared = True
                    try:
                        async for chunk in upstream.content.iter_chunked(1024 * 1024):
                            await response.write(chunk)
                        await response.write_eof()
                    except (ClientError, ConnectionError, OSError):
                        _LOGGER.exception("MP4 stream interrupted for camera %s", item["camera"])
                        raise
                    return response
        except (ClientError, TimeoutError, ConnectionError, OSError):
            _LOGGER.exception("Frigate MP4 request failed for camera %s", item["camera"])
            if response_prepared:
                raise
            return web.Response(status=502, text="Unable to complete the Frigate recording download.")
