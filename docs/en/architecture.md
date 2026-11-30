# Architecture

This page describes the current implementation in the repository. It is a maintainer-oriented overview, not a promise that internal details will remain stable across 0.x releases.

## Components

The integration lives in `custom_components/frigate_recording_downloader/`.

| File | Responsibility |
| --- | --- |
| `__init__.py` | Sets up the integration, registers backend HTTP views and static frontend assets, and registers the administrator-only sidebar panel. |
| `api.py` | Implements camera discovery, calendar recording lookups, authenticated download-ticket creation, and ticketed MP4 streaming. |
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

1. The frontend posts the camera, start timestamp, duration, username, and password to the authenticated ticket endpoint.
2. The backend confirms the camera exists in Frigate's configuration.
3. The backend logs in to Frigate using an isolated HTTP client session.
4. The backend checks recording segments and calculates the available interval.
5. The backend creates a random, expiring, one-use ticket and stores the clip details and Frigate cookie in Home Assistant backend memory.
6. The frontend navigates the browser to the ticketed download endpoint.
7. The backend consumes the ticket before requesting Frigate's MP4 clip.
8. The backend streams response chunks to the browser.

See [Security and privacy](security.md) for the security rationale and trust boundaries.

## Network boundaries

The integration separates two Frigate base URLs:

- The internal API URL is used for camera discovery and calendar lookups.
- The authenticated API URL is used for login, download availability checks, and MP4 retrieval.

Both are contacted by the Home Assistant backend. The frontend does not connect directly to Frigate.

## Runtime state

Download tickets are kept in the integration's in-memory Home Assistant state. Each ticket has a five-minute expiry and is removed when redeemed. Expired tickets are pruned when ticket operations run.

The Frigate authentication cookie is stored with the server-side ticket and is not exposed to the browser.

## Design constraints

- The integration does not modify Home Assistant's built-in Frigate integration.
- It does not open an additional listening port; it registers routes on Home Assistant's HTTP server.
- MP4 data is streamed through Home Assistant rather than fully buffered in frontend JavaScript.
- The ticket download endpoint is unauthenticated at the HTTP-view layer, with authorization provided by the random, expiring, one-use ticket.
- The panel requires a Home Assistant administrator.

For route details, see the [API reference](api-reference.md).
