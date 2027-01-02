# User guide

This page explains how to select and download a Frigate recording from the Home Assistant sidebar panel.

## Open the downloader

Select **Frigate Download** in the Home Assistant sidebar. By default, the panel requires a Home Assistant administrator. An administrator can enable authenticated non-administrator access in the integration options.

![Frigate Download panel in the Home Assistant sidebar](https://github.com/user-attachments/assets/efa23ec7-d99d-4bb1-a06f-e5796545f769)

The integration's connection options are available from its settings dialog:

![Frigate Recording Downloader settings](https://github.com/user-attachments/assets/8b3a2e84-4c64-47fb-835b-554f1ec9bcd8)

## Select a camera

Choose a camera from the **Camera** list. Camera names are discovered from Frigate's current configuration. If the list is empty or fails to load, see [Troubleshooting](troubleshooting.md#camera-list-is-empty-or-does-not-load).

Changing the camera refreshes the calendar availability for that camera.

## Select a recording date

The calendar highlights dates for which Frigate reports recordings for the selected camera. Dates without available recording data are disabled.

- Use the left and right arrows to change months.
- Use the **Go to month** and **year** selectors to jump directly to any month, including dates several years in the past. The selectors change the displayed month only; select an available day in the calendar to choose a recording date.
- Select an enabled date to choose it.
- Select **Today** to return to the current month.
- Select **Latest recording** to jump to the most recent date Frigate reports for that camera.

The latest-recording shortcut depends on Frigate's recording summary and the timezone supplied by the browser. A date being highlighted means Frigate reports recording data for that date; it does not guarantee that every minute of that date is available.

## Choose the start time

Choose the time independently from the calendar date. The selected date and time together determine the requested start timestamp.

A future start time cannot produce a recording. The download action is unavailable for an invalid or future interval.

## Choose a duration

The preset choices are:

- 5 minutes
- 10 minutes
- 15 minutes
- 30 minutes
- 1 hour
- 2 hours

Choose **Custom…** to enter a value from 1 minute through 1,440 minutes (24 hours).

The requested end time is limited to the current time. The integration checks Frigate's recording segments before asking Frigate to create an MP4 export.

## Authenticate and download

1. Select **Download**.
2. If this browser does not have a valid Frigate session, enter your Frigate username and password.
3. Optionally select **Remember this device** to keep the Frigate session in this browser. This stores only the Frigate JWT in an HttpOnly cookie; your password is never saved. The cookie follows Frigate's configured session lifetime.
4. Select **Authenticate & download** (or continue with the existing remembered session).
5. The integration authenticates with Frigate, checks recording availability, and asks Frigate to prepare an MP4 export.
6. A progress dialog shows Frigate's export preparation status. You can cancel the operation while it is preparing.
7. When Frigate reports that the export is ready, Home Assistant streams the MP4 to your browser.

Remembering a device is optional and off by default. Each browser profile on each phone, tablet, or computer has its own session; sessions are not synchronized between devices or browsers. Use **Forget this device** in the authentication dialog to clear the local remembered session. An expired or invalid session requires Frigate credentials again. See [Security and privacy](security.md).

## Partial recordings

The requested time range may contain gaps or may extend beyond the available footage. If Frigate reports only part of the interval as recorded, the integration still asks Frigate to export the requested time window. The resulting MP4 may be shorter than requested or contain gaps, and the panel warns you about the partial coverage.

If no recording segments are available, the integration reports that no footage is available for the selected camera and period. Check that recording was enabled and that the footage has not expired under Frigate's retention settings.

## Download characteristics

The integration asks Frigate to create a temporary MP4 export from the available recordings. It polls Frigate for export status, then streams the completed MP4 through Home Assistant to the browser. The integration attempts to delete the temporary export after a successful transfer. If cleanup is not permitted or fails, the export may remain in Frigate's Exports page. The integration also checks for and removes eligible completed downloader-created exports older than 24 hours when starting a later download.

The MP4 retains the source recording's playback speed and audio.

The final file size and download time depend on the camera, recording settings, available footage, network throughput, and browser.
