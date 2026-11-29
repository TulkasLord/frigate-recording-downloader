"""Frigate Recording Downloader integration."""
from __future__ import annotations

from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv

from .api import CamerasView, DownloadTicketView, RecordingDatesView, StreamDownloadView

DOMAIN = "frigate_recording_downloader"
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

PANEL_PATH = DOMAIN
STATIC_PATH = f"/{DOMAIN}_static"


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Set up the integration."""
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Register backend endpoints and the sidebar panel."""
    if DOMAIN not in hass.data:
        hass.data[DOMAIN] = {
            "tickets": {},
            "static_registered": False,
        }
        hass.http.register_view(CamerasView())
        hass.http.register_view(RecordingDatesView())
        hass.http.register_view(DownloadTicketView())
        hass.http.register_view(StreamDownloadView())

    state = hass.data[DOMAIN]
    if not state["static_registered"]:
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
        state["static_registered"] = True

    if not frontend.async_panel_exists(hass, PANEL_PATH):
        await panel_custom.async_register_panel(
            hass,
            webcomponent_name="frigate-recording-downloader",
            frontend_url_path=PANEL_PATH,
            sidebar_title="Frigate Downloads",
            sidebar_icon="mdi:archive-arrow-down-outline",
            module_url=f"{STATIC_PATH}/frigate-downloader.js",
            embed_iframe=False,
            require_admin=True,
            config={},
        )
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload the integration panel.

    HTTP views and the static path remain registered for the lifetime of HA;
    retaining their state makes a subsequent config-entry reload safe.
    """
    frontend.async_remove_panel(hass, PANEL_PATH)
    return True
