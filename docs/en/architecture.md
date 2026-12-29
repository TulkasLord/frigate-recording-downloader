# Architecture

This page describes the current implementation in the repository. It is a maintainer-oriented overview, not a promise that internal details will remain stable across 0.x releases.

## Components

The integration lives in `custom_components/frigate_recording_downloader/`.

| File | Responsibility |
| --- | --- |
| `__init__.py` | Sets up the integration, registers backend HTTP views and static frontend assets, and registers the administrator-only sidebar panel. |
| `api.py` | Implements camera discovery, calendar recording lookups, authenticated download preparation, signed download URLs, and authenticated MP4 streaming. |
| `config_flow.py` | Provides initial setup and options flows; normalizes and validates the two Frigate base URLs. |
| `const.py` | Defines configuration keys, defaults, and helpers for resolving current settings. |
| `frontend/frigate-downloader.js` | Implements the browser UI, calendar, selection controls, authentication dialog, and download interaction. |
| `strings.json` and `translations/en.json` | Provide Home Assistant config-flow and frontend translation strings. |
| `manifest.json` | Declares integration metadata and Home Assistant dependencies. |

## Setup lifecycle

1. Home Assistant loads the integration config flow.
2. The user supplies the internal and authenticated Frigate base URLs, TLS verification preference, and optional sidebar title.
3. The flow normalizes the base URLs and independently checks each endpoint.
4. On successful setup, the integration registers its HTTP views and static frontend assets.
5. It registers the custom sidebar panel with administrator access required.
6. Updating options reloads the config entry and panel.

Only one config entry is currently supported.

## Data paths

### Camera discovery

The authenticated Home Assistant frontend calls the integration's camera endpoint. The backend requests Frigate's `/api/config` from the internal base URL and returns the filtered camera names.

### Calendar availability

The frontend requests recording data for a selected camera and date range. The backend queries Frigate's internal recordings endpoint and returns time intervals. A separate latest-recording request uses Frigate's recording summary endpoint and the browser-provided timezone.

These integration endpoints require Home Assistant authentication. Frigate credentials are not required for calendar browsing.

### Download

1. The frontend posts the camera, start timestamp, duration, username, and password to the Home Assistant-authenticated download-preparation endpoint.
2. The backend confirms the camera exists in Frigate's configuration.
3. The backend logs in to Frigate using an isolated HTTP client session and obtains the Frigate authentication token.
4. The backend checks recording segments and calculates the available interval.
5. If footage is available, the backend creates a Home Assistant-signed URL containing the camera and clip time range. The signed URL has a five-minute lifetime.
6. The backend returns the signed URL details and sets the Frigate token in a five-minute, path-scoped `HttpOnly` cookie. The token is not included in the URL or JSON response.
7. The browser navigates to the signed URL. The download view requires Home Assistant authentication and checks the integration's user-access policy.
8. The backend reads the Frigate token from the cookie, requests the MP4 clip from Frigate, and streams response chunks to the browser.
9. The response clears the Frigate cookie.

See [Security and privacy](security.md) for the security rationale and trust boundaries.

## Network boundaries

The integration separates two Frigate base URLs:

- The internal API URL is used for camera discovery and calendar lookups.
- The authenticated API URL is used for login, download availability checks, and MP4 retrieval.

Both are contacted by the Home Assistant backend. The frontend does not connect directly to Frigate.

## Runtime state

The integration does not keep a server-side collection of one-use download tickets or retain the Frigate token in backend ticket state. Instead, the download-preparation response sets the Frigate token as a short-lived, path-scoped `HttpOnly` browser cookie. The signed URL carries the non-secret camera and clip time parameters and expires after five minutes.

The browser manages the cookie and sends it with the authenticated download request. The integration clears it in the download response.

## Design constraints

- The integration does not modify Home Assistant's built-in Frigate integration.
- It does not open an additional listening port; it registers routes on Home Assistant's HTTP server.
- MP4 data is streamed through Home Assistant rather than fully buffered in frontend JavaScript.
- Both download preparation and MP4 streaming require Home Assistant authentication. The signed URL is time-limited and does not replace Home Assistant authentication.
- The Frigate authentication token is delivered only as a short-lived `HttpOnly` cookie, not in frontend-readable JavaScript data or the URL.
- The panel requires a Home Assistant administrator unless non-administrator access is explicitly enabled in the integration options.

For route details, see the [API reference](api-reference.md).
