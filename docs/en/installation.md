# Installation

> **Development-stage software:** Frigate Recording Downloader is in the 0.x early-development series and is not yet recommended for production use. Review the [project status](index.md#project-status) before installing it.

**Project website:** [Frigate Recording Downloader](https://tulkaslord.github.io/frigate-recording-downloader/) — see the screenshots and quick installation overview before following this detailed guide.

## Requirements

- Home Assistant with support for custom integrations.
- A Frigate instance reachable from the Home Assistant backend.
- The ability to reach both Frigate endpoints described in [Configuration](configuration.md).
- A Home Assistant administrator account to install and configure the integration. Panel access is administrator-only by default.

The integration currently supports one configured instance.

## Install from the Home Assistant Marketplace / HACS

The integration is available in the official HACS default catalog.

1. Open **Marketplace** (Home Assistant 2026.11 and newer) or **HACS** on earlier supported versions.
2. Open the **Integrations** category.
3. Search for **Frigate Recording Downloader** and open its listing.
4. Select **Download** / **Install**.
5. If Home Assistant requests a restart, restart Home Assistant before continuing.

### Add the integration in Home Assistant

Installing the package downloads the integration files; it does not create the Home Assistant configuration entry automatically. Complete these steps after installation and any required restart:

1. Open **Settings → Devices & services**.
2. Select **Add integration**.
3. Search for **Frigate Recording Downloader**.
4. Select it and complete the configuration flow.

The setup flow checks both Frigate endpoints before it saves the configuration. If validation fails, correct the URL, network, or certificate setting shown by the form and try again.

## Install manually

Use this method if you do not want to use Marketplace / HACS:

1. Download or clone this repository.
2. In your Home Assistant configuration directory, create `custom_components` if it does not exist.
3. Copy the repository's `custom_components/frigate_recording_downloader` directory into your Home Assistant `custom_components` directory.
4. Confirm the resulting path is:

   ```text
   <HA configuration>/
   └── custom_components/
       └── frigate_recording_downloader/
           ├── __init__.py
           ├── api.py
           ├── config_flow.py
           ├── const.py
           ├── manifest.json
           ├── strings.json
           ├── translations/
           └── frontend/
   ```

5. Restart Home Assistant.
6. Follow the steps in [Add the integration in Home Assistant](#add-the-integration-in-home-assistant).

## Open the panel

After setup, open **Frigate Download** from the Home Assistant sidebar. The sidebar title can be customized in the integration options.

By default, the panel is registered as administrator-only. In the integration options, an administrator can enable access for authenticated non-administrator Home Assistant users. Keep this disabled unless those users should be able to view and download recordings.

## Update

For a Marketplace / HACS installation, install the available update from Marketplace / HACS. Restart Home Assistant when requested.

For a manual installation:

1. Back up your Home Assistant configuration.
2. Replace the installed `custom_components/frigate_recording_downloader` directory with the version from the desired project release.
3. Restart Home Assistant.
4. Check the integration page and Home Assistant logs for setup errors.

Do not mix files from different releases. Use the same tagged release for the integration directory, and review its release notes for configuration or behavior changes.

## Uninstall

1. Remove the integration from **Settings → Devices & services**.
2. Stop Home Assistant before removing files.
3. Delete `custom_components/frigate_recording_downloader` from the Home Assistant configuration directory.
4. Start Home Assistant again.

Removing the integration does not delete Frigate recordings. Recordings remain managed by Frigate and its retention settings.

## Installation support

If setup fails, collect the Home Assistant log entry and the exact error shown by the config flow. Redact private IP addresses, hostnames, usernames, tokens, passwords, and other sensitive information before posting. See [Troubleshooting](troubleshooting.md) and [Security and privacy](security.md).
