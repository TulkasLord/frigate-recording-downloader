"""Config flow for Frigate Recording Downloader."""
from __future__ import annotations

from urllib.parse import urlsplit, urlunsplit

import voluptuous as vol
from aiohttp import (
    ClientConnectorCertificateError,
    ClientError,
    ClientSSLError,
    ClientTimeout,
)
from homeassistant import config_entries
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import callback
from homeassistant.data_entry_flow import FlowResult
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .const import (
    CONF_ALLOW_NON_ADMIN_USERS,
    CONF_AUTH_URL,
    CONF_INTERNAL_URL,
    CONF_SIDEBAR_TITLE,
    CONF_VERIFY_SSL,
    DEFAULT_AUTH_URL,
    DEFAULT_INTERNAL_URL,
    DEFAULT_SIDEBAR_TITLE,
    DOMAIN,
)


def _connection_schema(
    defaults: dict, *, include_access_option: bool = False
) -> vol.Schema:
    """Build the form using the latest submitted values as defaults."""
    schema = {
        vol.Required(
            CONF_INTERNAL_URL,
            default=defaults.get(CONF_INTERNAL_URL, DEFAULT_INTERNAL_URL),
        ): str,
        vol.Required(
            CONF_AUTH_URL,
            default=defaults.get(CONF_AUTH_URL, DEFAULT_AUTH_URL),
        ): str,
        vol.Optional(
            CONF_VERIFY_SSL,
            default=defaults.get(CONF_VERIFY_SSL, False),
        ): bool,
        vol.Optional(
            CONF_SIDEBAR_TITLE,
            default=defaults.get(CONF_SIDEBAR_TITLE, ""),
        ): str,
    }
    if include_access_option:
        schema[
            vol.Optional(
                CONF_ALLOW_NON_ADMIN_USERS,
                default=defaults.get(CONF_ALLOW_NON_ADMIN_USERS, False),
            )
        ] = bool
    return vol.Schema(schema)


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
    """Validate each URL independently and verify both Frigate endpoints."""
    errors = {}
    normalized = {
        CONF_VERIFY_SSL: bool(user_input.get(CONF_VERIFY_SSL, False)),
        CONF_SIDEBAR_TITLE: (
            str(user_input.get(CONF_SIDEBAR_TITLE, "")).strip()
            or DEFAULT_SIDEBAR_TITLE
        ),
    }
    if CONF_ALLOW_NON_ADMIN_USERS in user_input:
        normalized[CONF_ALLOW_NON_ADMIN_USERS] = bool(
            user_input[CONF_ALLOW_NON_ADMIN_USERS]
        )
    for key in (CONF_INTERNAL_URL, CONF_AUTH_URL):
        try:
            normalized[key] = _normalize_url(user_input[key])
        except (KeyError, TypeError, ValueError):
            errors[key] = "invalid_url"

    if errors:
        return normalized, errors

    session = async_get_clientsession(hass)

    # Check the internal API independently so its failure is reported only
    # against the internal URL field.
    try:
        async with session.get(
            f"{normalized[CONF_INTERNAL_URL]}/api/config",
            ssl=normalized[CONF_VERIFY_SSL],
            timeout=ClientTimeout(total=10),
        ) as response:
            if response.status != 200:
                errors[CONF_INTERNAL_URL] = "cannot_connect"
            else:
                try:
                    config = await response.json()
                except (ValueError, TypeError):
                    errors[CONF_INTERNAL_URL] = "invalid_response"
                else:
                    if not isinstance(config, dict) or not isinstance(
                        config.get("cameras"), dict
                    ):
                        errors[CONF_INTERNAL_URL] = "invalid_response"
    except ClientConnectorCertificateError:
        errors[CONF_INTERNAL_URL] = "certificate_error"
    except ClientSSLError:
        errors[CONF_INTERNAL_URL] = "tls_error"
    except (ClientError, TimeoutError):
        errors[CONF_INTERNAL_URL] = "cannot_connect"

    # Check the authenticated API separately using the selected TLS policy.
    try:
        async with session.get(
            normalized[CONF_AUTH_URL],
            ssl=normalized[CONF_VERIFY_SSL],
            timeout=ClientTimeout(total=10),
        ) as response:
            if response.status >= 500 or response.status == 404:
                errors[CONF_AUTH_URL] = "cannot_connect"
    except ClientConnectorCertificateError:
        errors[CONF_AUTH_URL] = "certificate_error"
    except ClientSSLError:
        errors[CONF_AUTH_URL] = "tls_error"
    except (ClientError, TimeoutError):
        errors[CONF_AUTH_URL] = "cannot_connect"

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
        defaults = user_input or {}
        if user_input is not None:
            normalized, errors = await _validate_connection(self.hass, user_input)
            if not errors:
                return self.async_create_entry(
                    title="Frigate Recording Downloader",
                    data=normalized,
                )

        return self.async_show_form(
            step_id="user",
            data_schema=_connection_schema(defaults),
            errors=errors,
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry):
        """Get the options flow for an existing entry."""
        return FrigateRecordingDownloaderOptionsFlow()


class FrigateRecordingDownloaderOptionsFlow(config_entries.OptionsFlow):
    """Manage Frigate connection settings."""

    async def async_step_init(self, user_input=None) -> FlowResult:
        """Update Frigate connection and access settings."""
        current = {**self.config_entry.data, **self.config_entry.options}
        errors = {}
        defaults = {**current, **(user_input or {})}
        if user_input is not None:
            normalized, errors = await _validate_connection(self.hass, user_input)
            if not errors:
                return self.async_create_entry(title="", data=normalized)

        return self.async_show_form(
            step_id="init",
            data_schema=_connection_schema(defaults, include_access_option=True),
            errors=errors,
        )
