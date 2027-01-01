# Frigate Recording Downloader

[![Latest tag](https://img.shields.io/github/v/tag/TulkasLord/frigate-recording-downloader?label=latest%20tag)](https://github.com/TulkasLord/frigate-recording-downloader/tags)
[![HACS validation](https://img.shields.io/github/actions/workflow/status/TulkasLord/frigate-recording-downloader/hacs.yaml?label=HACS%20validation)](https://github.com/TulkasLord/frigate-recording-downloader/actions/workflows/hacs.yaml)
[![Home Assistant validation](https://img.shields.io/github/actions/workflow/status/TulkasLord/frigate-recording-downloader/hassfest.yaml?label=Home%20Assistant%20validation)](https://github.com/TulkasLord/frigate-recording-downloader/actions/workflows/hassfest.yaml)
[![Python sanity checks](https://img.shields.io/github/actions/workflow/status/TulkasLord/frigate-recording-downloader/python.yaml?label=Python%20checks)](https://github.com/TulkasLord/frigate-recording-downloader/actions/workflows/python.yaml)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A Home Assistant custom integration that adds a sidebar panel for browsing and downloading MP4 recordings directly from Frigate.

**Project website:** [Frigate Recording Downloader](https://tulkaslord.github.io/frigate-recording-downloader/) — overview, screenshots, installation steps, and security information.

## See it in Home Assistant

| Frigate Download panel | Integration settings |
| --- | --- |
| ![Frigate Download sidebar panel](https://github.com/user-attachments/assets/efa23ec7-d99d-4bb1-a06f-e5796545f769) | ![Frigate Recording Downloader settings](https://github.com/user-attachments/assets/8b3a2e84-4c64-47fb-835b-554f1ec9bcd8) |

## What it does

- Browse Frigate cameras and a recording-aware calendar.
- Jump to today or the latest date with footage.
- Choose a start time and a preset or custom recording duration.
- Check recording availability before downloading.
- Download available footage as MP4, preserving the source recording's speed and audio.
- Stream downloads through Home Assistant without buffering the entire recording in the browser.
- Ask Frigate to prepare a temporary MP4 export, poll its status, and stream the completed file through Home Assistant.
- Use signed status/cancel/download URLs and a scoped `HttpOnly` cookie for Frigate authentication.
- Attempt cleanup of temporary exports after successful downloads and abandoned preparation.

## Quick start

**Project status: early development (0.x). Not yet recommended for production use.**

### Install from the Home Assistant Marketplace / HACS

1. Open **Marketplace** (Home Assistant 2026.11 and newer) or **HACS** on earlier supported versions.
2. Open the **Integrations** category and search for **Frigate Recording Downloader**.
3. Open the integration and select **Download** / **Install**.
4. If Home Assistant requests a restart, restart Home Assistant before continuing.

### Add the integration in Home Assistant

Installing the package does not automatically create its Home Assistant configuration entry. After installation and any required restart:

1. Open **Settings → Devices & services**.
2. Select **Add integration**.
3. Search for **Frigate Recording Downloader**.
4. Select it and complete the configuration flow.
5. Open **Frigate Download** from the Home Assistant sidebar.

**Important:** Installation and setup are two separate steps. The Marketplace/HACS step downloads the integration files; adding the integration creates its configuration entry and registers the sidebar panel.

### Install manually

For manual installation, copy `custom_components/frigate_recording_downloader` into your Home Assistant configuration's `custom_components` directory, restart Home Assistant, then follow the steps under **Add the integration in Home Assistant** above.

Home Assistant must be able to reach both configured Frigate API endpoints. Initial setup asks for the internal API URL, authenticated API URL, and HTTPS certificate-verification preference. A Home Assistant administrator is required for setup. The panel is administrator-only by default; authenticated non-administrator access can be enabled in the integration options.

See [latest releases](https://github.com/TulkasLord/frigate-recording-downloader/releases) for version-specific notes.

## Documentation

The [documentation index](docs/README.md) organizes the complete, version-controlled documentation:

- **Home Assistant users:** [installation](docs/en/installation.md), [configuration](docs/en/configuration.md), [user guide](docs/en/user-guide.md), [troubleshooting](docs/en/troubleshooting.md), and [security](docs/en/security.md).
- **Developers:** [development guide](docs/en/development.md), [testing and validation](docs/en/testing.md), [architecture](docs/en/architecture.md), and [contributing](CONTRIBUTING.md).
- **Maintainers:** [governance](GOVERNANCE.md), [versioning and release procedure](docs/VERSIONING.md), and the detailed [GitHub Actions release automation guide](docs/maintainers/release-automation.md).

The repository is the source of truth. The GitHub Wiki and project website are publication surfaces; keep separately maintained copies synchronized with the reviewed documentation here.

## Compatibility and security notes

- The Frigate login and MP4 export/download workflow have been verified against Frigate 0.17.1 with a 60-second sample. Broader compatibility and end-to-end testing remain necessary.
- Only one integration instance is supported.
- By default, the panel requires a Home Assistant administrator. Authenticated non-administrator access can be explicitly enabled in the integration options.
- Frigate credentials are requested for each download and are not saved by this integration. The Frigate authentication token is delivered to the browser in a short-lived `HttpOnly` cookie; it is not exposed to frontend JavaScript or placed in the download URL.
- Do not expose Frigate's unauthenticated internal API to the internet. Use a trusted network for HTTP connections.

Automated validation passing does not, by itself, establish production readiness. See the detailed documentation for configuration, limitations, security details, and validation status.

## Contributing

Bug reports and contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md), [project governance](GOVERNANCE.md), and the [versioning policy](docs/VERSIONING.md) before submitting changes.

## License

[MIT](LICENSE)
