# Backend API reference

This page documents the integration's current Home Assistant HTTP endpoints. These are internal implementation endpoints used by the frontend; they are not a separately versioned public API.

All paths are relative to the Home Assistant origin.

## Authentication summary

| Endpoint | Method | Home Assistant authentication |
| --- | --- | --- |
| `/api/frigate_recording_downloader/cameras` | GET | Required |
| `/api/frigate_recording_downloader/recordings` | GET | Required |
| `/api/frigate_recording_downloader/ticket` | POST | Required |
| `/api/frigate_recording_downloader/download/{ticket}` | GET | Not required; ticket is the capability |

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

## Create a download ticket

`POST /api/frigate_recording_downloader/ticket`

Requires Home Assistant authentication. The JSON body contains:

| Field | Type | Description |
| --- | --- | --- |
| `camera` | string | Frigate camera identifier. |
| `start` | integer | Requested start time as Unix timestamp in seconds. |
| `duration` | integer | Requested duration in seconds, from 60 through 86,400. |
| `username` | string | Frigate username. |
| `password` | string | Frigate password. |

On success, the response includes a relative `download_path`, ticket expiry, requested duration, available duration, and recording interval count. The ticket lifetime is 300 seconds.

The endpoint validates the camera, duration, credentials, Frigate login, and recording availability. A future start time or a range with no available recordings is rejected.

Do not log or share the request body or returned ticket path.

## Download MP4

`GET /api/frigate_recording_downloader/download/{ticket}`

This endpoint does not require Home Assistant bearer authentication. The random ticket is the authorization capability. A ticket:

- Is generated using a cryptographically secure random token.
- Expires after five minutes.
- Is removed from server-side storage before the upstream clip request.
- Can be redeemed only once.

On success, the endpoint streams `video/mp4` from Frigate and sets attachment and no-store response headers. An invalid, expired, or previously used ticket returns HTTP 404.

## Error handling

The integration returns JSON error objects from its authenticated API endpoints where applicable. Depending on the failure stage, clients may see validation errors (400), authentication errors (401), missing recordings (404), or upstream/service errors (502). The ticketed streaming endpoint returns plain-text errors for some failures.

## Compatibility warning

These endpoints are implementation details for the bundled frontend. They may change without a separate API compatibility guarantee, especially during the 0.x development series.
