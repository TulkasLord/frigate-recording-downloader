# Frigate Recording Downloader

[![Latest tag](https://img.shields.io/github/v/tag/TulkasLord/frigate-recording-downloader?label=latest%20tag)](https://github.com/TulkasLord/frigate-recording-downloader/tags)
[![HACS validation](https://img.shields.io/github/actions/workflow/status/TulkasLord/frigate-recording-downloader/hacs.yaml?label=HACS%20validation)](https://github.com/TulkasLord/frigate-recording-downloader/actions/workflows/hacs.yaml)
[![Home Assistant validation](https://img.shields.io/github/actions/workflow/status/TulkasLord/frigate-recording-downloader/hassfest.yaml?label=Home%20Assistant%20validation)](https://github.com/TulkasLord/frigate-recording-downloader/actions/workflows/hassfest.yaml)
[![Python sanity checks](https://img.shields.io/github/actions/workflow/status/TulkasLord/frigate-recording-downloader/python.yaml?label=Python%20checks)](https://github.com/TulkasLord/frigate-recording-downloader/actions/workflows/python.yaml)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A Home Assistant custom integration that adds a sidebar panel for downloading MP4 recordings directly from Frigate.

## Application preview

The integration adds a **Frigate Download** panel to the Home Assistant sidebar and provides a settings dialog for connecting to Frigate.

| Home Assistant sidebar | Integration settings |
| --- | --- |
| ![Frigate Download sidebar panel](https://github.com/user-attachments/assets/efa23ec7-d99d-4bb1-a06f-e5796545f769) | ![Frigate Recording Downloader settings](https://github.com/user-attachments/assets/8b3a2e84-4c64-47fb-835b-554f1ec9bcd8) |


## Project status

**Public early-development release — not yet production-ready.**

The current published stable release is available from the [latest release](https://github.com/TulkasLord/frigate-recording-downloader/releases/latest) page. The current version is in the 0.x development series: its public behavior and configuration may still change as the integration matures. A successful release and passing automated validation do not, by themselves, mean the integration is production-ready.

The direct Frigate MP4 endpoint and Frigate login flow have been verified against Frigate 0.17.1 with a 60-second sample. Variable-duration downloads, recording-availability checks, and a recording-aware calendar are implemented. The integration has also been exercised on a Home Assistant Container installation. Broader compatibility and end-to-end testing are still needed before recommending it for production use.

- Current stable release: [latest release](https://github.com/TulkasLord/frigate-recording-downloader/releases/latest).
- HACS default-catalog listing: not available yet.
- HACS, Home Assistant, and Python automated validation workflows pass.
- Contributions and bug reports are welcome; please read [CONTRIBUTING.md](CONTRIBUTING.md) first.

## Documentation

The project maintains a [multi-page documentation wiki](docs/README.md) in the repository. English is the authoritative source; the structure is ready for reviewed translations.

**For users**
- [Installation](docs/en/installation.md)
- [Configuration and networking](docs/en/configuration.md)
- [User guide](docs/en/user-guide.md)
- [Troubleshooting](docs/en/troubleshooting.md)
- [Security and privacy](docs/en/security.md)

**For developers and maintainers**
- [Architecture](docs/en/architecture.md)
- [Backend API reference](docs/en/api-reference.md)
- [Development guide](docs/en/development.md)
- [Testing and validation](docs/en/testing.md)
- [Translation guide](docs/en/translation-guide.md)
- [Versioning guide](docs/VERSIONING.md)
- [Contributing guide](CONTRIBUTING.md)

## Features

- Discover cameras dynamically from Frigate.
- Browse a calendar that highlights dates with recordings for the selected camera and disables dates without footage.
- Use **Today** to jump to the current month or **Latest recording** to jump directly to the most recent date with footage for the selected camera.
- Select a start time independently from the recording date.
- Choose a quick duration (5, 10, 15, or 30 minutes; 1 or 2 hours) or enter a custom duration from 1 minute to 24 hours.
- Check Frigate's recording segments for the requested interval before creating a download.
- If only part of the requested interval is recorded, download the available footage and explain the shorter duration.
- Report clear, user-friendly errors when no recordings are available or a request fails.
- Show GitHub-style information, success, warning, and error messages with matching icons and colors.
- Allow the authentication dialog to be closed with Cancel or an X control, including after validation or authentication errors.
- Download MP4 footage while preserving the source recording's speed and audio.
- Prompt for Frigate credentials for every download.
- Keep the Frigate password and authentication cookie on the Home Assistant backend.
- Use Frigate's direct MP4 endpoint instead of creating permanent exports.
- Stream the file to the browser without buffering the entire recording in JavaScript.
- No changes to the built-in Frigate integration and no additional listening ports.

## Requirements and network assumptions

- Home Assistant and Frigate must be reachable from the Home Assistant backend.
- Home Assistant must be able to reach both configured Frigate endpoints.
- During initial setup, enter the base URL for Frigate's internal API and the base URL for its authenticated API. The defaults preserve the verified shared-network deployment: `http://127.0.0.1:5000` and `https://127.0.0.1:8971`.
- Camera discovery and calendar recording-date lookups use the internal API URL. The calendar endpoint is protected by Home Assistant authentication and does not require Frigate credentials.
- Recording availability, authentication, and MP4 retrieval use the authenticated API URL. Frigate credentials are requested for each actual download and are not saved.
- Both URLs can be changed later through the integration's **Configure** (gear) action. The integration tests both endpoints before saving connection settings.
- The **Verify HTTPS certificates** setting controls certificate verification for both Frigate endpoints. Enable it when Frigate uses a certificate trusted by Home Assistant. Disable it only when using a self-signed certificate on a trusted network. The setting has no effect on plain HTTP URLs.
- Use an isolated, trusted network for HTTP connections. Do not expose Frigate's unauthenticated internal API to the internet.

## Install

The project is not yet listed in the HACS default repository and is not recommended for production use.

For local development or evaluation:

1. Copy the `custom_components/frigate_recording_downloader` directory into your Home Assistant configuration's `custom_components` directory. Create `custom_components` if it does not already exist.
2. Restart Home Assistant.
3. In Home Assistant, go to **Settings → Devices & services → Add integration** and add **Frigate Recording Downloader**.
4. Open **Frigate Download** in the sidebar. The sidebar name can be customized in the integration's configuration options. The integration currently supports one instance and requires a Home Assistant administrator.

Initial setup asks for both Frigate base URLs and whether HTTPS certificates should be verified. The default keeps compatibility with existing self-signed local Frigate setups. Use the integration's gear icon to update these settings later, including the optional sidebar name.

## Security and privacy

- Frigate credentials are submitted to Home Assistant over the existing authenticated HA connection.
- The password is used only for the login request and is not persisted or logged by this integration.
- The Frigate authentication cookie remains on the backend.
- A random, five-minute, single-use ticket authorizes the browser's native download request; the ticket is consumed before the upstream clip request.
- The ticket endpoint is intentionally unauthenticated because native browser downloads cannot attach HA's bearer token to a navigation request. The ticket is a high-entropy, short-lived, one-use capability. Do not share its URL.
- Do not include private addresses, credentials, authentication tokens, camera snapshots, or environment-specific configuration in issues, documentation, or commits.

## Validation roadmap

The following work remains before recommending this integration for production use and considering HACS default-catalog inclusion:

1. Continue testing on additional Home Assistant and Frigate versions and deployment/network layouts.
2. Verify per-download authentication and short- and long-duration MP4 streaming.
3. Verify calendar behavior: dates with recordings are enabled, dates without recordings are disabled, month navigation works, and changing cameras refreshes availability.
4. Verify authentication dialog Cancel and X controls with an empty password and after a failed login.
5. Verify plain-text/HTML and JSON error responses display readable messages; verify information, success, warning, and error status styles.
6. Verify partial-availability and no-recordings messages, including dates with recordings but gaps in the requested time window.
7. Test browser and mobile Companion app download behavior.
8. Test both TLS modes: trusted certificates with verification enabled, and self-signed certificates with verification disabled. Confirm HTTP endpoints continue to work.
9. Complete the security and compatibility review. The first 1.0.0 release should wait until the integration's behavior, compatibility, and documentation are mature enough for a production recommendation.

## License

This project is licensed under the [MIT License](LICENSE).
