# Backend API reference

This page documents the integration's current Home Assistant HTTP endpoints. These are internal implementation endpoints used by the bundled frontend; they are not a separately versioned public API.

All paths are relative to the Home Assistant origin. Every endpoint requires Home Assistant authentication and applies the integration's user-access policy.

## Authentication summary

| Endpoint | Method | Additional requirements |
| --- | --- | --- |
| `/api/frigate_recording_downloader/cameras` | GET | None |
| `/api/frigate_recording_downloader/recordings` | GET | None |
| `/api/frigate_recording_downloader/session` | GET | Validates/refreshes this browser's optional remembered Frigate session |
| `/api/frigate_recording_downloader/session/logout` | POST | Clears this browser's remembered Frigate session |
| `/api/frigate_recording_downloader/ticket` | POST | Frigate credentials when no remembered session is available |
| `/api/frigate_recording_downloader/preview` | POST | Frigate credentials when no remembered session is available |
| `/api/frigate_recording_downloader/status` | GET | Home Assistant-signed URL and temporary Frigate `HttpOnly` cookie |
| `/api/frigate_recording_downloader/cancel` | POST | Home Assistant-signed URL and temporary Frigate `HttpOnly` cookie |
| `/api/frigate_recording_downloader/download` | GET | Home Assistant-signed URL and temporary Frigate `HttpOnly` cookie |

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

## Prepare an export

`POST /api/frigate_recording_downloader/ticket`

Requires an allowed Home Assistant user. The JSON body contains:

| Field | Type | Description |
| --- | --- | --- |
| `camera` | string | Frigate camera identifier. |
| `start` | integer | Requested start time as Unix timestamp in seconds. |
| `duration` | integer | Requested duration in seconds, from 60 through 86,400. |
| `username` | string, optional | Frigate username; required with `password` when no valid remembered session exists. |
| `password` | string, optional | Frigate password; never stored by the integration. |
| `remember_device` | boolean, optional | When `true`, stores the returned Frigate JWT in this browser's scoped `HttpOnly` cookie using Frigate's own cookie lifetime. Defaults to `false`. |

The endpoint validates the camera, duration, Frigate session or credentials, and recording availability. A future start time or a range with no available recordings is rejected. If any footage is available, the backend asks Frigate to create an MP4 export for the requested time window (bounded by the current time). The availability calculation is used to report coverage; it does not narrow the export request to a continuous segment.

On success, the JSON response includes:

| Field | Description |
| --- | --- |
| `status_path` | Home Assistant-signed path used to poll Frigate export status. |
| `cancel_path` | Home Assistant-signed path used to request cleanup if preparation is abandoned. |
| `download_path` | Home Assistant-signed path used to stream the completed MP4. |
| `expires_in` | Signed URL and cookie lifetime in seconds (21,600; six hours). |
| `requested_seconds` | Requested clip duration. |
| `available_seconds` | Duration for which recording footage is available. |
| `recording_intervals` | Number of available recording intervals. |

The response sets a temporary Frigate authentication cookie named `frigate_recording_downloader_auth` for the active export. It uses `SameSite=Strict`, is marked `Secure` when the Home Assistant request uses HTTPS, is scoped to `/api/frigate_recording_downloader/`, and expires with the six-hour signed URLs. If `remember_device` is true and a new or refreshed Frigate cookie is available, the response also sets a cookie named `frigate_recording_downloader_session_<user-hash>`. That browser-managed cookie follows the lifetime supplied by Frigate and is used only after the backend validates it with Frigate's `/api/auth` endpoint. Neither token is included in the JSON response or URLs.

Do not log or share the request body, returned signed paths, or browser cookies.

## Remembered browser session

`GET /api/frigate_recording_downloader/session`

Validates the optional remembered Frigate JWT held in this browser's `HttpOnly` cookie by calling Frigate's authenticated `/api/auth` endpoint. It returns `{"authenticated": true}` when the session is valid, or `{"authenticated": false}` when no valid remembered session exists. If Frigate refreshes the JWT, the integration updates the browser cookie using Frigate's returned cookie lifetime.

`POST /api/frigate_recording_downloader/session/logout`

Clears the remembered cookie from this browser. It does not revoke a JWT copied elsewhere; Frigate remains responsible for token expiry and invalidation.

The cookie is isolated to the current Home Assistant user and browser profile on this device and is not synchronized to other devices or browsers. It contains a Frigate session token, not the Frigate password. Remembering is optional and disabled by default.

## Preview recording

`POST /api/frigate_recording_downloader/preview`

Accepts a camera and recording start timestamp, plus optional username/password when no remembered session is available. The optional `remember_device` boolean controls whether a newly authenticated session is retained in this browser. The preview is returned through Home Assistant; the browser does not connect directly to Frigate.

## Check export status

`GET /api/frigate_recording_downloader/status`

The frontend polls the signed `status_path` returned by the preparation endpoint. The request requires the authenticated Home Assistant session and Frigate cookie.

The response reports one of these states:

- `running`: Frigate is still preparing the export; the response may include a current step and progress percentage.
- `ready`: the export record is complete and its MP4 path is valid.
- `failed`: Frigate reported a failed/cancelled job or the export cannot be used.

The endpoint supports Frigate versions that expose the export job status endpoint and falls back to the persistent export record when that job endpoint is unavailable.

## Cancel export preparation

`POST /api/frigate_recording_downloader/cancel`

The frontend sends this request when the user cancels while Frigate is preparing an export. It requires the signed `cancel_path`, Home Assistant authentication, and the Frigate cookie.

The endpoint schedules cleanup rather than assuming Frigate can immediately stop an export that is already being generated. The cleanup task waits for the export to finish and then attempts to delete that specific integration-created export.

## Download MP4

`GET /api/frigate_recording_downloader/download`

The frontend navigates to the signed `download_path` after Frigate reports that the export is ready. The request requires:

- A valid Home Assistant authenticated session.
- The unexpired Home Assistant URL signature.
- The Frigate authentication cookie set by the preparation endpoint.
- The signed export identifier, camera, and start-time query parameters.

The download view retrieves the completed export from Frigate and streams it to the browser as `video/mp4`. It validates the upstream content type and, when Frigate supplies a content length, checks that the complete response was received before completing the HTTP response.

After the transfer, the integration attempts to delete the temporary Frigate export. If the Frigate account cannot delete exports or cleanup fails, the export may remain in Frigate's Exports page. The integration also attempts to remove eligible completed exports created by this integration that are older than 24 hours when a later download starts.

## Error handling

The integration returns JSON error objects from its authenticated API endpoints where applicable. Depending on the failure stage, clients may see validation errors (400), authentication or authorization errors (401/403), missing recordings (404), or upstream/service errors (502). The streaming endpoint returns plain-text errors for some failures.

## Compatibility warning

These endpoints are implementation details for the bundled frontend. They may change without a separate API compatibility guarantee, especially during the 0.x development series.
