# Frigate Recording Downloader

[![Latest tag](https://img.shields.io/github/v/tag/TulkasLord/frigate-recording-downloader?label=latest%20tag)](https://github.com/TulkasLord/frigate-recording-downloader/tags)
[![HACS validation](https://img.shields.io/github/actions/workflow/status/TulkasLord/frigate-recording-downloader/hacs.yaml?label=HACS%20validation)](https://github.com/TulkasLord/frigate-recording-downloader/actions/workflows/hacs.yaml)
[![Home Assistant validation](https://img.shields.io/github/actions/workflow/status/TulkasLord/frigate-recording-downloader/hassfest.yaml?label=Home%20Assistant%20validation)](https://github.com/TulkasLord/frigate-recording-downloader/actions/workflows/hassfest.yaml)
[![Python sanity checks](https://img.shields.io/github/actions/workflow/status/TulkasLord/frigate-recording-downloader/python.yaml?label=Python%20checks)](https://github.com/TulkasLord/frigate-recording-downloader/actions/workflows/python.yaml)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A Home Assistant custom integration that adds a sidebar panel for browsing and downloading MP4 recordings directly from Frigate.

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
- Keep Frigate passwords and authentication cookies on the Home Assistant backend.

## Quick start

**Project status: early development (0.x). Not yet recommended for production use.**

### Install with HACS

In HACS, open **Integrations** and search for **Frigate Recording Downloader**. Once the integration is available in the HACS default repository, you can install it directly from the search results.

While the HACS default-repository submission is still awaiting review, add the repository as a custom repository:

[Add Frigate Recording Downloader to HACS](https://my.home-assistant.io/redirect/marketplace_repository/?owner=TulkasLord&repository=frigate-recording-downloader&category=integration)

If the link does not open HACS, add `https://github.com/TulkasLord/frigate-recording-downloader` through **HACS → ⋮ → Custom repositories**, and select **Integration** as the category.

After HACS downloads the integration:

1. If HACS displays **Restart required**, restart Home Assistant.
2. Open **Settings → Devices & services → Add integration**.
3. Search for **Frigate Recording Downloader** and complete setup.
4. Open **Frigate Download** from the Home Assistant sidebar.

**Important:** Installing through HACS downloads the integration files. You must also add the integration in Home Assistant to create its configuration entry and register the sidebar panel.

### Install manually

For manual installation, copy `custom_components/frigate_recording_downloader` into your Home Assistant configuration's `custom_components` directory, restart Home Assistant, then follow steps 2–4 above.

Home Assistant must be able to reach both configured Frigate API endpoints. Initial setup asks for the internal API URL, authenticated API URL, and HTTPS certificate-verification preference. A Home Assistant administrator is required.

See [latest releases](https://github.com/TulkasLord/frigate-recording-downloader/releases) for version-specific notes.

## Documentation

The README is intentionally a short introduction. The detailed manual is available in the [GitHub Wiki](https://github.com/TulkasLord/frigate-recording-downloader/wiki). The reviewed Markdown source is also versioned with the code in [docs/](docs/README.md).

The manual covers installation, configuration and networking, usage, troubleshooting, security and privacy, architecture, API reference, development, testing, and translations.

## Compatibility and security notes

- The direct Frigate MP4 endpoint and login flow have been verified against Frigate 0.17.1 with a 60-second sample. Broader compatibility and end-to-end testing remain necessary.
- Only one integration instance is supported.
- By default, the panel requires a Home Assistant administrator. Non-administrator access can be explicitly enabled in the integration options.
- Frigate credentials are requested for each download and are not saved by this integration.
- Do not expose Frigate's unauthenticated internal API to the internet. Use a trusted network for HTTP connections.

Automated validation passing does not, by itself, establish production readiness. See the detailed documentation for configuration, limitations, security details, and validation status.

## Contributing

Bug reports and contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and the [versioning policy](docs/VERSIONING.md) before submitting changes.

## License

[MIT](LICENSE)
