# Backend API reference

This page documents the integration's current Home Assistant HTTP endpoints. These are internal implementation endpoints used by the frontend; they are not a separately versioned public API.

All paths are relative to the Home Assistant origin.

## Authentication summary

| Endpoint | Method | Home Assistant authentication |
| --- | --- | --- |
| `/api/frigate_recording_downloader/cameras` | GET | Required |
| `/api/frigate_recording_downloader/recordings` | GET | Required |
| `/api/frigate_recording_downloader/ticket` | POST | Required |
| `/api/frigate_recording_downloader/download` | GET | Required; signed URL and Frigate cookie are also required |

## Camera discovery

`GET /api/frigate_recording_downloader/cameras`

Returns camera names discovered from Frigate's internal `/api/config` endpoint.

Example response:

```json
{
  "cameras": ["front_door", "driveway"]
}
```

Camera identifiers are filtered to letters, numbers, underscore, period, and hyphen, with a maximum length of 128 characters.

## Recording calendar data

`GET /api/frigate_recording_downloader/recordings`

Query parameters:

| Parameter | Required | Description |
| --- | --- | --- |
| `camera` | Yes | Frigate camera identifier. |
| `start` | For date-range lookup | Start Unix timestamp, in seconds. |
| `end` | For date-range lookup | End Unix timestamp, in seconds. |
| `latest` | No | Set to `1` to request the latest recording date. |
| `timezone` | For latest lookup | IANA timezone name; defaults to `UTC`. |

For a date-range lookup, the requested range must be positive and no longer than 32 days. The response contains recording intervals clipped to the requested range:

```json
{
  "intervals": [[1735689600.0, 1735693200.0]]
}
```

For a latest lookup, the response is:

```json
{
  "latest_date": "2025-01-01"
}
```

If no latest recording is found, `latest_date` is `null`.

## Prepare a download

`POST /api/frigate_recording_downloader/ticket`

Requires Home Assistant authentication and an allowed integration user. The JSON body contains:

| Field | Type | Description |
| --- | --- | --- |
| `camera` | string | Frigate camera identifier. |
| `start` | integer | Requested start time as Unix timestamp in seconds. |
| `duration` | integer | Requested duration in seconds, from 60 through 86,400. |
| `username` | string | Frigate username. |
| `password` | string | Frigate password. |

The endpoint validates the camera, duration, credentials, Frigate login, and recording availability. A future start time or a range with no available recordings is rejected.

On success, the JSON response includes:

| Field | Description |
| --- | --- |
| `download_path` | Relative Home Assistant-signed URL for the MP4 download. It contains the camera and clip time range, not the Frigate token. |
| `expires_in` | Signed URL lifetime in seconds (300). |
| `requested_seconds` | Requested clip duration. |
| `available_seconds` | Duration for which recording footage is available. |
| `recording_intervals` | Number of available recording intervals. |

The response also sets the Frigate authentication token in a short-lived `HttpOnly` cookie named `frigate_recording_downloader_auth`. The cookie is scoped to `/api/frigate_recording_downloader/download`, has a five-minute lifetime, and is not readable by frontend JavaScript. The Frigate token is not included in the JSON response or URL.

Do not log or share the request body, returned signed URL, or browser cookies.

## Download MP4

`GET /api/frigate_recording_downloader/download`

The frontend uses the signed `download_path` returned by the preparation endpoint. The request must include:

- A valid Home Assistant authenticated session.
- The unexpired Home Assistant URL signature.
- The Frigate authentication cookie set by the preparation response.
- The signed query parameters for `camera`, `start`, and `end`.

The download view also applies the integration's configured user-access policy. The signed URL is valid for five minutes and is not a substitute for Home Assistant authentication. The Frigate token is sent in the cookie, not in the URL.

On success, the endpoint streams `video/mp4` from Frigate and sets attachment and no-store response headers. The Frigate cookie is cleared in the response. Invalid request parameters or a missing/expired cookie are rejected; upstream Frigate failures are returned as gateway errors.

## Error handling

The integration returns JSON error objects from its authenticated API endpoints where applicable. Depending on the failure stage, clients may see validation errors (400), authentication or authorization errors (401/403), missing recordings (404), or upstream/service errors (502). The streaming endpoint returns plain-text errors for some failures.

## Compatibility warning

These endpoints are implementation details for the bundled frontend. They may change without a separate API compatibility guarantee, especially during the 0.x development series.
