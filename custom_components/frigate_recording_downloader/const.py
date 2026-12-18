"""Constants and connection settings for Frigate Recording Downloader."""
from __future__ import annotations

DOMAIN = "frigate_recording_downloader"

CONF_INTERNAL_URL = "internal_url"
CONF_AUTH_URL = "auth_url"
CONF_VERIFY_SSL = "verify_ssl"
CONF_SIDEBAR_TITLE = "sidebar_title"

# Preserve the currently documented deployment as the first-run defaults.
DEFAULT_INTERNAL_URL = "http://127.0.0.1:5000"
DEFAULT_AUTH_URL = "https://127.0.0.1:8971"
DEFAULT_SIDEBAR_TITLE = "Frigate Download"


def get_frigate_direct_api_url(internal_url: str) -> str:
    """Build the loopback URL for Frigate's Python API, bypassing Nginx."""
    from urllib.parse import urlsplit, urlunsplit

    parsed = urlsplit(internal_url)
    hostname = parsed.hostname
    if not hostname:
        raise ValueError("Frigate internal URL must include a hostname.")
    host = f"[{hostname}]" if ":" in hostname else hostname
    return urlunsplit(("http", f"{host}:5001", "", "", ""))


def get_frigate_settings(hass) -> tuple[str, str, bool]:
    """Return configured Frigate endpoints and TLS policy.

    Existing entries retain the previous self-signed-certificate behavior.
    """
    entries = hass.config_entries.async_entries(DOMAIN)
    if not entries:
        return DEFAULT_INTERNAL_URL, DEFAULT_AUTH_URL, False

    entry = entries[0]
    settings = {**entry.data, **entry.options}
    return (
        settings.get(CONF_INTERNAL_URL, DEFAULT_INTERNAL_URL).rstrip("/"),
        settings.get(CONF_AUTH_URL, DEFAULT_AUTH_URL).rstrip("/"),
        settings.get(CONF_VERIFY_SSL, False),
    )


def get_sidebar_title(entry) -> str:
    """Return the configured sidebar title or its default."""
    settings = {**entry.data, **entry.options}
    return (settings.get(CONF_SIDEBAR_TITLE) or "").strip() or DEFAULT_SIDEBAR_TITLE
