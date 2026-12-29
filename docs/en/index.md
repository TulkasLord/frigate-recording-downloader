# Frigate Recording Downloader

A Home Assistant custom integration that adds a sidebar panel for downloading MP4 recordings directly from Frigate.

**Project website:** [Frigate Recording Downloader](https://tulkaslord.github.io/frigate-recording-downloader/) — an overview of the integration, screenshots, installation steps, and security information.

## Project status

**Early development (0.x) — not yet recommended for production use.**

The published stable release and its release notes are available from the [GitHub releases page](https://github.com/TulkasLord/frigate-recording-downloader/releases). Public behavior and configuration may change while the integration matures.

## Application overview

The Home Assistant sidebar opens the Frigate Download panel. The integration's settings dialog is used to configure the Frigate API endpoints and connection options.

![Frigate Download panel in the Home Assistant sidebar](https://github.com/user-attachments/assets/efa23ec7-d99d-4bb1-a06f-e5796545f769)

*Frigate Download panel in the Home Assistant sidebar.*

![Frigate Recording Downloader integration settings](https://github.com/user-attachments/assets/8b3a2e84-4c64-47fb-835b-554f1ec9bcd8)

*Integration settings.*

The direct Frigate MP4 endpoint and Frigate login flow have been verified against Frigate 0.17.1 with a 60-second sample. Variable-duration downloads, recording-availability checks, and a recording-aware calendar are implemented. The integration has also been exercised on a Home Assistant Container installation. Broader compatibility and end-to-end testing remain necessary.

Passing automated checks confirms only the checks that were run. It does not establish production readiness or compatibility with every Home Assistant, Frigate, browser, or deployment configuration.

## What it does

- Discovers camera names from Frigate.
- Displays a calendar of dates with recordings for the selected camera.
- Provides **Today** and **Latest recording** shortcuts.
- Lets users choose a start date, start time, and duration.
- Supports preset durations from 5 minutes to 2 hours and custom durations from 1 minute to 24 hours.
- Checks recording availability before creating the download.
- Downloads available footage when only part of the requested interval exists and reports the shorter available duration.
- Downloads MP4 through Frigate's direct clip endpoint, preserving the source recording's speed and audio.
- Streams the MP4 through Home Assistant to the browser rather than buffering the complete file in frontend JavaScript.

Frigate credentials are requested for each download and are not saved by this integration. See [Security and privacy](security.md).

## Requirements at a glance

- A working Home Assistant installation.
- A reachable Frigate instance.
- Network connectivity from the Home Assistant backend to both configured Frigate base URLs.
- A Frigate account that can authenticate and access the requested recordings.
- Home Assistant administrator access to configure and open the panel.

See [Installation](installation.md) and [Configuration and networking](configuration.md) before setup.

## Documentation map

### For Home Assistant users

1. [Install the integration](installation.md).
2. [Configure the Frigate endpoints](configuration.md).
3. [Download a recording](user-guide.md).
4. [Resolve common problems](troubleshooting.md).
5. Review [security and privacy](security.md).

### For developers and maintainers

- [Architecture](architecture.md)
- [Backend API reference](api-reference.md)
- [Development setup](development.md)
- [Testing and validation](testing.md)
- [Translation guide](translation-guide.md)
- Repository [contribution guidelines](../../CONTRIBUTING.md)
- [Versioning policy](../VERSIONING.md)

## Important limitations

- Only one integration instance is supported.
- The panel requires a Home Assistant administrator.
- The integration is listed in the official HACS default catalog. On Home Assistant 2026.11 and newer, find it in Marketplace; on earlier supported versions, find it in HACS.
- Compatibility outside the environments explicitly tested by maintainers should be treated as unverified.

For current work and known gaps, see the repository's [issues](https://github.com/TulkasLord/frigate-recording-downloader/issues) and [release notes](https://github.com/TulkasLord/frigate-recording-downloader/releases).
