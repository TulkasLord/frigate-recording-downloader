"""Constants and connection settings for Frigate Recording Downloader."""
from __future__ import annotations

DOMAIN = "frigate_recording_downloader"

CONF_INTERNAL_URL = "internal_url"
CONF_AUTH_URL = "auth_url"
CONF_VERIFY_SSL = "verify_ssl"
CONF_SIDEBAR_TITLE = "sidebar_title"
CONF_ALLOW_NON_ADMIN_USERS = "allow_non_admin_users"

# Preserve the currently documented deployment as the first-run defaults.
DEFAULT_INTERNAL_URL = "http://127.0.0.1:5000"
DEFAULT_AUTH_URL = "https://127.0.0.1:8971"
DEFAULT_SIDEBAR_TITLE = "Frigate Download"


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


def get_allow_non_admin_users(entry) -> bool:
    """Return whether authenticated non-admin HA users may use the downloader."""
    settings = {**entry.data, **entry.options}
    return bool(settings.get(CONF_ALLOW_NON_ADMIN_USERS, False))


def is_user_allowed(hass, user) -> bool:
    """Allow administrators, or non-admin users when explicitly enabled."""
    if user.is_admin:
        return True
    entries = hass.config_entries.async_entries(DOMAIN)
    return bool(entries and get_allow_non_admin_users(entries[0]))
