# Frigate Recording Downloader

A Home Assistant custom integration that adds a sidebar panel for downloading MP4 recordings directly from Frigate.

## Project status

Early development. The direct Frigate MP4 endpoint and Frigate login flow have been verified against Frigate 0.17.1 with a 60-second sample. Variable-duration downloads and recording-availability checks are implemented; complete end-to-end testing on the target Home Assistant instance is still required.

## Features

- Discover cameras dynamically from Frigate.
- Select a local start date and time.
- Choose a quick duration (5, 10, 15, or 30 minutes; 1 or 2 hours) or enter a custom duration from 1 minute to 24 hours.
- Check Frigate's recording segments for the requested interval before creating a download.
- If only part of the requested interval is recorded, download the available footage and explain the shorter duration.
- Report a clear error when no recordings are available.
- Download MP4 footage while preserving the source recording's speed and audio.
- Prompt for Frigate credentials for every download.
- Keep the Frigate password and authentication cookie on the Home Assistant backend.
- Use Frigate's direct MP4 endpoint instead of creating permanent exports.
- Stream the file to the browser without buffering the entire recording in JavaScript.
- No changes to the built-in Frigate integration and no additional listening ports.

## Requirements and network assumptions

- Home Assistant and Frigate must be reachable from the Home Assistant backend.
- This initial version assumes both containers share the host network namespace.
- Camera discovery uses Frigate's local internal API at `http://127.0.0.1:5000`.
- Recording availability, authentication, and MP4 retrieval use Frigate's authenticated API at `https://127.0.0.1:8971`.
- Frigate's port 5000 must remain restricted to local access; do not expose it to the LAN or internet.
- Frigate's authenticated HTTPS endpoint currently uses a self-signed certificate in the verified environment. The initial implementation disables certificate verification for this loopback connection; a configurable CA/verification option is a pre-release hardening item.

## Install

This repository is under development and is not yet ready for HACS installation. Do not publish or install it as a production integration until Home Assistant validation and end-to-end download tests have passed.

For local development, copy `custom_components/frigate_recording_downloader` into the Home Assistant `custom_components` directory, restart Home Assistant, then add **Frigate Recording Downloader** through **Settings → Devices & services → Add integration**.

## Security and privacy

- Frigate credentials are submitted to Home Assistant over the existing authenticated HA connection.
- The password is used only for the login request and is not persisted or logged by this integration.
- The Frigate authentication cookie remains on the backend.
- A random, five-minute, single-use ticket authorizes the browser's native download request; the ticket is consumed before the upstream clip request.
- The ticket endpoint is intentionally unauthenticated because native browser downloads cannot attach HA's bearer token to a navigation request. The ticket is a high-entropy, short-lived, one-use capability. Do not share its URL.
- Do not include private addresses, credentials, authentication tokens, camera snapshots, or environment-specific configuration in issues, documentation, or commits.

## Validation roadmap

1. Run HACS validation and Home Assistant hassfest.
2. Install on a test Home Assistant instance.
3. Verify camera discovery with local Frigate access.
4. Verify per-download authentication and short- and long-duration MP4 streaming.
5. Verify partial-availability and no-recordings messages.
6. Test browser and mobile Companion app download behavior.
7. Add certificate configuration and complete security review.
8. Create a tagged release before making the repository public.
