"""Config flow for Frigate Recording Downloader."""
from __future__ import annotations

from homeassistant import config_entries
from homeassistant.data_entry_flow import FlowResult

DOMAIN = "frigate_recording_downloader"


class FrigateRecordingDownloaderConfigFlow(
    config_entries.ConfigFlow, domain=DOMAIN
):
    """Set up the downloader."""

    VERSION = 1

    async def async_step_user(self, user_input=None) -> FlowResult:
        """Create the single integration entry."""
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        if user_input is not None:
            return self.async_create_entry(
                title="Frigate Recording Downloader", data={}
            )
        return self.async_show_form(step_id="user")
