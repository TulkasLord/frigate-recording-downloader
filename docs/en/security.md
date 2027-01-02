# Security and privacy

Frigate Recording Downloader handles Frigate credentials, an authentication token, and video recordings. Treat the Home Assistant instance, Frigate instance, and network between them as trusted infrastructure.

## Credentials and authentication token

- Frigate credentials are requested when this browser does not have a valid remembered session.
- The browser sends credentials only to a Home Assistant-authenticated integration endpoint. The backend uses them to log in to Frigate through its authenticated API on port `8971`.
- The password is not persisted by this integration, placed in browser storage, or logged.
- Frigate authentication is performed with an isolated HTTP client session.
- The user may optionally select **Remember this device**. When selected, the backend stores only the Frigate JWT in a browser-managed, path-scoped `HttpOnly` cookie. It does not create a server-side session record or store the username/password.
- The remembered cookie uses `SameSite=Strict`, is marked `Secure` when Home Assistant is accessed over HTTPS, and uses the lifetime supplied by Frigate's login cookie. The integration validates it through Frigate's `/api/auth` endpoint and accepts Frigate's refreshed token when one is issued.
- The cookie is not readable by frontend JavaScript and is never placed in a URL or JSON response. It is separate from the six-hour temporary cookie used by an active export.

Remembering a device is optional and is off by default. The cookie is scoped to the current Home Assistant user and browser profile on that device; it is not shared with other HA users, phones, tablets, computers, or browsers. **Forget this device** clears that browser's remembered cookie. It does not revoke a token already copied elsewhere; Frigate invalidates sessions when the user's password changes or the JWT expires. The browser's cookie lifetime follows Frigate's configured session length.

## Signed URLs and export workflow

The integration uses Home Assistant-signed URLs for export status, cancellation, and download. These URLs are not replacements for Home Assistant authentication:

1. The frontend submits the camera, start time, duration, and Frigate credentials to the Home Assistant-authenticated preparation endpoint.
2. The backend validates the request, confirms the camera exists, logs in to Frigate, and checks recording availability.
3. If footage is available, the backend uses recording-segment checks to determine how much of the requested interval is available, then asks Frigate to create an MP4 export for the requested time window, bounded by the current time.
4. The backend returns signed status, cancellation, and download paths. The paths contain the export identifier and, for download, the camera and start time. They do not contain the Frigate token.
5. The backend sets the Frigate authentication token in a scoped `HttpOnly` cookie. The browser polls the signed status path while Frigate prepares the export.
6. When the export is ready, the browser navigates to the signed download path. The download view requires Home Assistant authentication, validates the signature, and uses the Frigate cookie to retrieve the exported MP4.
7. Home Assistant streams the MP4 to the browser and attempts to delete the temporary Frigate export. If the user cancels during preparation, the integration schedules cleanup after Frigate finishes preparing it.

The signed URLs and temporary export cookie have a six-hour lifetime. A remembered session cookie, when opted into, follows Frigate's own session lifetime and refresh behavior. The URLs do not replace Home Assistant authentication: each endpoint still requires an authenticated Home Assistant session and applies the integration's user-access policy. Do not share signed URLs or expose browser cookies.

## Network security

- Keep Frigate and Home Assistant on a trusted network.
- Do not expose Frigate's unauthenticated internal API to the public internet.
- Prefer HTTPS with a certificate trusted by Home Assistant.
- Disable certificate verification only when intentionally using a self-signed certificate on a trusted network.
- Use HTTP only on an isolated network where traffic interception is not a concern.
- Restrict network access to Frigate and Home Assistant using your firewall and network segmentation.

## Video data

The integration creates a temporary MP4 export in Frigate, downloads it through the authenticated Frigate API, and streams it through Home Assistant. It attempts to delete the export after a successful download and schedules cleanup for exports abandoned during preparation. Cleanup depends on the Frigate account having permission to delete exports; if deletion fails, the file may remain in Frigate's Exports page. A later download also attempts to remove eligible completed exports created by this integration that are older than 24 hours. Original recordings remain subject to Frigate's storage and retention behavior.

The browser saves the downloaded MP4 according to the user's browser settings. Protect downloaded files as sensitive video data.

## Safe issue reports

Never publish:

- Frigate or Home Assistant passwords.
- Frigate authentication cookies or session tokens.
- Signed status, cancellation, or download URLs.
- Public or private IP addresses, internal hostnames, or network diagrams that expose your environment.
- Camera snapshots, recordings, or identifying footage.
- Configuration files containing secrets or environment-specific information.

Redact sensitive values before sharing logs or screenshots.

## Reporting a security issue

Do not publish an unpatched vulnerability or an exploitable credential/token disclosure in a public issue. Use GitHub's private vulnerability reporting mechanism if it is enabled for the repository; otherwise contact the repository maintainer privately before disclosing technical details.
