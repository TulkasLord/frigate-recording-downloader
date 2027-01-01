# Troubleshooting

Start with the exact message shown in the panel or setup form. Check the Home Assistant logs at the same time. The integration logs useful failure context, but never post unredacted logs containing private network details or other sensitive data.

## Setup cannot connect to a Frigate endpoint

**Possible causes**

- The URL or port is incorrect.
- Home Assistant cannot resolve the hostname.
- A firewall blocks the connection.
- The endpoint is not listening on the selected interface.
- The URL points to the wrong network namespace (especially when using `127.0.0.1`).
- TLS verification fails.

**What to check**

1. Confirm the URL is a base URL with an `http://` or `https://` scheme and the correct port.
2. Test connectivity from the Home Assistant host/container, not only from a desktop browser.
3. Confirm the service is listening and the network path is allowed.
4. If using HTTPS, inspect the certificate and TLS settings.
5. Use the certificate-verification option only as appropriate for your trusted network; prefer a trusted certificate.

## Internal API response is invalid

The internal endpoint must return Frigate's configuration with a `cameras` object. An HTML login page, reverse-proxy landing page, unrelated service, or malformed response will fail validation.

Check that the internal URL points to Frigate's internal API and that the path is not already included in the configured base URL.

## Camera list is empty or does not load

- Confirm the internal API URL is correct.
- Confirm the Frigate configuration contains cameras.
- Confirm Home Assistant can reach the internal endpoint.
- Open the integration's configuration and re-submit the endpoint settings to run the connection checks.
- Check Home Assistant logs for the camera-discovery request failure.

The integration filters camera identifiers to the supported safe name format. Unusual camera IDs may therefore not appear.

## Calendar has no enabled dates

- Confirm the selected camera has recordings in Frigate.
- Confirm the recording is still within Frigate's retention period.
- Confirm the internal API URL is correct and reachable.
- Check whether Frigate's recording endpoint returns data for that camera and date range.
- Try **Latest recording** to determine whether Frigate reports any recording date for that camera.

A highlighted day indicates recording data exists for that date, not that the entire day is continuously recorded.

## Frigate rejects the username or password

- Confirm the credentials work with the same Frigate instance used by the configured authenticated API URL.
- Check the username and password for typing errors.
- Confirm the account is permitted to authenticate and access the camera.
- Ensure the authenticated API URL points to the Frigate endpoint that handles login.

Credentials are entered for each download and are not stored by the integration.

## No recordings are available for the selected period

- Confirm the correct camera and date are selected.
- Check the selected start time and duration.
- Confirm recording was enabled for the camera.
- Check Frigate retention settings and whether the footage has expired.
- Remember that a future start time cannot have footage.

The calendar may show a date with recordings even when the specific requested time window has no footage.

## The downloaded clip is shorter than requested

Frigate may have recordings for only part of the requested interval. The integration checks recording segments to determine coverage, then asks Frigate to export the requested time window, bounded by the current time. The resulting MP4 may be shorter than requested or contain gaps, and the panel warns when coverage is partial.

## Download fails or the browser does not save the MP4

- Check that the browser permits downloads from the Home Assistant origin.
- Check whether a browser extension or security policy blocks the download.
- Confirm Home Assistant can reach the authenticated Frigate endpoint for the full duration of the stream.
- Check Home Assistant logs for upstream HTTP errors or an interrupted stream.
- Try a shorter interval to help isolate network or timeout problems.

Browser and mobile Companion app behavior is still part of the project's broader compatibility testing. If a problem occurs only on one browser or device, include its version and platform in the report.

## Long MP4 downloads stall or remain at 0 B/s

Long recordings are prepared through Frigate's background export API instead of the direct `clip.mp4` endpoint. The panel shows the export step and progress, then starts the MP4 download after Frigate finishes preparing the file.

If a long export does not finish:

1. Check Frigate's **Exports** page for the export and whether it is still processing.
2. Check Frigate logs for FFmpeg/export errors and confirm the Frigate media volume has enough free space.
3. Confirm the authenticated Frigate URL can serve files from its `/exports/` path.
4. Check Home Assistant logs for export status or MP4 streaming errors.

The integration deletes its temporary export after the download. If you cancel preparation or leave the page while an export is running, it schedules cleanup and waits for Frigate to finish before deleting that specific export. Cleanup results are recorded in the Home Assistant log. The supplied Frigate account must have permission to delete exports. If it lacks that permission, the export remains in Frigate's Exports page and must be deleted there manually. If Home Assistant stops before a scheduled cleanup finishes, check Frigate's Exports page after it starts again.

## HTTPS certificate or TLS errors

When certificate verification is enabled, Home Assistant must trust the certificate presented by the Frigate endpoint. Check the certificate chain, expiration, hostname, and TLS configuration.

Disabling verification may help isolate a self-signed-certificate problem on a trusted local network, but it reduces connection security. Do not use it as a substitute for a valid certificate on an untrusted network.

## Report a bug

Before opening an issue:

1. Search existing issues for the same problem.
2. Record the Home Assistant version, Frigate version, installation type, browser/device, and the steps that reproduce the problem.
3. Include the exact user-visible error and relevant redacted log lines.
4. Never include passwords, cookies, download tickets, private addresses, camera footage, snapshots, or other sensitive information.

Use the [bug report form](https://github.com/TulkasLord/frigate-recording-downloader/issues/new?template=bug_report.yml). See [Contributing](../../CONTRIBUTING.md).
