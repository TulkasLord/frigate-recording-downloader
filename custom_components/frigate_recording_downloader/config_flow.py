"""Config flow for Frigate Recording Downloader."""
from __future__ import annotations

from urllib.parse import urlsplit, urlunsplit

import voluptuous as vol
from aiohttp import ClientError, ClientTimeout
from homeassistant import config_entries
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import callback
from homeassistant.data_entry_flow import FlowResult
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .const import (
    CONF_AUTH_URL,
    CONF_INTERNAL_URL,
    DEFAULT_AUTH_URL,
    DEFAULT_INTERNAL_URL,
    DOMAIN,
)

CONNECTION_FIELDS = {
    vol.Required(CONF_INTERNAL_URL, default=DEFAULT_INTERNAL_URL): str,
    vol.Required(CONF_AUTH_URL, default=DEFAULT_AUTH_URL): str,
}


def _normalize_url(value: str) -> str:
    """Validate and normalize a Frigate base URL."""
    parsed = urlsplit(value.strip())
    if (
        parsed.scheme not in ("http", "https")
        or not parsed.hostname
        or parsed.username is not None
        or parsed.password is not None
        or parsed.path not in ("", "/")
        or parsed.query
        or parsed.fragment
    ):
        raise ValueError("Enter an HTTP or HTTPS base URL, including its port if needed.")
    try:
        parsed.port
    except ValueError:
        raise ValueError("The URL contains an invalid port.") from None
    return urlunsplit((parsed.scheme, parsed.netloc, "", "", "")).rstrip("/")


async def _validate_connection(hass, user_input: dict) -> tuple[dict, dict]:
    """Validate URLs and verify both Frigate endpoints are reachable."""
    errors = {}
    normalized = {}
    for key in (CONF_INTERNAL_URL, CONF_AUTH_URL):
        try:
            normalized[key] = _normalize_url(user_input[key])
        except (KeyError, TypeError, ValueError):
            errors[key] = "invalid_url"

    if errors:
        return normalized, errors

    session = async_get_clientsession(hass)
    try:
        async with session.get(
            f"{normalized[CONF_INTERNAL_URL]}/api/config",
            timeout=ClientTimeout(total=10),
        ) as response:
            if response.status != 200:
                errors[CONF_INTERNAL_URL] = "cannot_connect"
            else:
                config = await response.json()
                if not isinstance(config, dict) or not isinstance(config.get("cameras"), dict):
                    errors[CONF_INTERNAL_URL] = "invalid_response"

        # Keep the current authenticated-endpoint behavior for this first
        # configuration pass. Certificate verification will be configurable
        # in the subsequent TLS work.
        async with session.get(
            normalized[CONF_AUTH_URL],
            ssl=False,
            timeout=ClientTimeout(total=10),
        ) as response:
            if response.status >= 500 or response.status == 404:
                errors[CONF_AUTH_URL] = "cannot_connect"
    except (ClientError, TimeoutError, ValueError):
        errors.setdefault(CONF_INTERNAL_URL, "cannot_connect")
        errors.setdefault(CONF_AUTH_URL, "cannot_connect")

    return normalized, errors


class FrigateRecordingDownloaderConfigFlow(
    config_entries.ConfigFlow, domain=DOMAIN
):
    """Set up the downloader."""

    VERSION = 1

    async def async_step_user(self, user_input=None) -> FlowResult:
        """Configure the Frigate endpoints and verify connectivity."""
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")

        errors = {}
        if user_input is not None:
            normalized, errors = await _validate_connection(self.hass, user_input)
            if not errors:
                return self.async_create_entry(
                    title="Frigate Recording Downloader",
                    data=normalized,
                )

        return self.async_show_form(
            step_id="user",
            data_schema=vol.Schema(CONNECTION_FIELDS),
            errors=errors,
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry):
        """Get the options flow for an existing entry."""
        return FrigateRecordingDownloaderOptionsFlow(config_entry)


class FrigateRecordingDownloaderOptionsFlow(config_entries.OptionsFlow):
    """Manage Frigate connection settings."""

    def __init__(self, config_entry: ConfigEntry) -> None:
        self.config_entry = config_entry

    async def async_step_init(self, user_input=None) -> FlowResult:
        """Update Frigate endpoints and verify connectivity."""
        current = {**self.config_entry.data, **self.config_entry.options}
        schema = vol.Schema(
            {
                vol.Required(
                    CONF_INTERNAL_URL,
                    default=current.get(CONF_INTERNAL_URL, DEFAULT_INTERNAL_URL),
                ): str,
                vol.Required(
                    CONF_AUTH_URL,
                    default=current.get(CONF_AUTH_URL, DEFAULT_AUTH_URL),
                ): str,
            }
        )

        errors = {}
        if user_input is not None:
            normalized, errors = await _validate_connection(self.hass, user_input)
            if not errors:
                return self.async_create_entry(title="", data=normalized)

        return self.async_show_form(
            step_id="init",
            data_schema=schema,
            errors=errors,
        )
