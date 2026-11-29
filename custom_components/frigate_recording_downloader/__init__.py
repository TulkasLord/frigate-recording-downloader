"""Frigate Recording Downloader integration."""
from __future__ import annotations

from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from .api import CamerasView, DownloadTicketView, StreamDownloadView

DOMAIN = "frigate_recording_downloader"
PANEL_PATH = DOMAIN
STATIC_PATH = f"/{DOMAIN}_static"


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Set up the integration."""
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Register the backend endpoints and sidebar panel."""
    if DOMAIN not in hass.data:
        hass.data[DOMAIN] = {"tickets": {}}
        hass.http.register_view(CamerasView())
        hass.http.register_view(DownloadTicketView())
        hass.http.register_view(StreamDownloadView())

    if not frontend.async_panel_exists(hass, PANEL_PATH):
        frontend_dir = Path(__file__).parent / "frontend"
        await hass.http.async_register_static_paths(
            [
                StaticPathConfig(
                    STATIC_PATH,
                    str(frontend_dir),
                    cache_headers=False,
                )
            ]
        )
        await panel_custom.async_register_panel(
            hass,
            webcomponent_name="frigate-recording-downloader",
            frontend_url_path=PANEL_PATH,
            sidebar_title="Frigate Downloads",
            sidebar_icon="mdi:video-download",
            module_url=f"{STATIC_PATH}/frigate-downloader.js",
            embed_iframe=False,
            require_admin=True,
            config={},
        )
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload the integration."""
    frontend.async_remove_panel(hass, PANEL_PATH, warn_if_unknown=False)
    return True
