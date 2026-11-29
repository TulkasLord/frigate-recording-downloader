"""Constants and connection settings for Frigate Recording Downloader."""
from __future__ import annotations

DOMAIN = "frigate_recording_downloader"

CONF_INTERNAL_URL = "internal_url"
CONF_AUTH_URL = "auth_url"

# Preserve the currently documented deployment as the first-run defaults.
DEFAULT_INTERNAL_URL = "http://127.0.0.1:5000"
DEFAULT_AUTH_URL = "https://127.0.0.1:8971"


def get_frigate_urls(hass) -> tuple[str, str]:
    """Return configured Frigate endpoint URLs, with legacy-entry defaults."""
    entries = hass.config_entries.async_entries(DOMAIN)
    if not entries:
        return DEFAULT_INTERNAL_URL, DEFAULT_AUTH_URL

    entry = entries[0]
    settings = {**entry.data, **entry.options}
    return (
        settings.get(CONF_INTERNAL_URL, DEFAULT_INTERNAL_URL).rstrip("/"),
        settings.get(CONF_AUTH_URL, DEFAULT_AUTH_URL).rstrip("/"),
    )
