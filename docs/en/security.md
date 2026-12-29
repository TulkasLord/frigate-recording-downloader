# Security and privacy

Frigate Recording Downloader handles Frigate credentials, an authentication token, and video recordings. Treat the Home Assistant instance, Frigate instance, and network between them as trusted infrastructure.

## Credentials and authentication token

- Frigate credentials are entered by the user for each download.
- The browser sends the credentials to the Home Assistant-authenticated download-preparation endpoint.
- The backend uses the password to log in to Frigate. The password is not persisted by this integration and is not logged.
- The Frigate login is performed with an isolated HTTP client session.
- After successful login and recording-availability checks, the backend sends the Frigate authentication token to the browser in a short-lived `HttpOnly` cookie.
- The cookie is not readable by frontend JavaScript. The token is not placed in the download URL or returned in the JSON response body.

The cookie is scoped to the download endpoint, uses `SameSite=Strict`, and is marked `Secure` when the Home Assistant request uses HTTPS. Its lifetime is five minutes. The integration clears the cookie when the download request completes or fails.

## Signed download URL

The integration uses a signed URL on a Home Assistant-authenticated view rather than an unauthenticated, one-use ticket:

1. The frontend submits the camera, start time, duration, and Frigate credentials to the Home Assistant-authenticated download-preparation endpoint.
2. The backend validates the request, confirms the camera exists, logs in to Frigate, and checks recording availability.
3. If footage is available, the backend creates a Home Assistant-signed download URL. The URL contains only the camera and clip time range; it does not contain the Frigate token.
4. The backend returns the signed URL details and sets the short-lived Frigate authentication token as an `HttpOnly` cookie.
5. The browser navigates to the signed download URL. The browser sends its normal Home Assistant authentication along with the scoped Frigate cookie.
6. The download view requires Home Assistant authentication and validates the signed URL. It uses the Frigate cookie to request the MP4 clip.
7. Home Assistant streams the MP4 response to the browser and clears the Frigate cookie.

The signed URL and Frigate cookie are both short-lived (five minutes). The URL is not a replacement for Home Assistant authentication: the download view still requires an authenticated Home Assistant session and applies the integration's user-access policy. Do not share signed download URLs or expose browser cookies.

## Network security

- Keep Frigate and Home Assistant on a trusted network.
- Do not expose Frigate's unauthenticated internal API to the public internet.
- Prefer HTTPS with a certificate trusted by Home Assistant.
- Disable certificate verification only when intentionally using a self-signed certificate on a trusted network.
- Use HTTP only on an isolated network where traffic interception is not a concern.
- Restrict network access to Frigate and Home Assistant using your firewall and network segmentation.

## Video data

The integration requests a clip from Frigate's direct MP4 endpoint and streams the response through Home Assistant. It does not create a permanent export in Frigate. The recording remains subject to Frigate's storage and retention behavior.

The browser saves the downloaded MP4 according to the user's browser settings. Protect downloaded files as sensitive video data.

## Safe issue reports

Never publish:

- Frigate or Home Assistant passwords.
- Frigate authentication cookies or session tokens.
- Signed download URLs.
- Public or private IP addresses, internal hostnames, or network diagrams that expose your environment.
- Camera snapshots, recordings, or identifying footage.
- Configuration files containing secrets or environment-specific information.

Redact sensitive values before sharing logs or screenshots.

## Reporting a security issue

Do not publish an unpatched vulnerability or an exploitable credential/token disclosure in a public issue. Use GitHub's private vulnerability reporting mechanism if it is enabled for the repository; otherwise contact the repository maintainer privately before disclosing technical details.
