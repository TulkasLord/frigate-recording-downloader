# Security and privacy

Frigate Recording Downloader handles credentials and video recordings. Treat the Home Assistant instance, Frigate instance, and network between them as trusted infrastructure.

## Credentials

- Frigate credentials are entered by the user for each download.
- The browser sends the credentials to the authenticated Home Assistant ticket endpoint over the existing Home Assistant connection.
- The password is used for the Frigate login request and is not persisted by this integration.
- The integration does not log the password.
- Frigate's authentication cookie is retained in backend memory for the short-lived download operation; it is not sent to frontend JavaScript.

Do not reuse or share a download URL or ticket.

## Download ticket

Native browser navigation/download requests cannot attach Home Assistant's bearer token in the same way as the frontend's authenticated API calls. The integration therefore uses a short-lived capability ticket:

1. The frontend submits the requested camera, start time, duration, and Frigate credentials to the Home Assistant-authenticated ticket endpoint.
2. The backend authenticates to Frigate and checks recording availability.
3. If footage is available, the backend creates a cryptographically random ticket with a five-minute lifetime.
4. The ticket is stored server-side with the camera, clip interval, and Frigate authentication cookie.
5. The browser requests the download URL containing the ticket.
6. The backend removes the ticket from its store before making the upstream MP4 request. The ticket cannot be reused.
7. The backend streams the MP4 response to the browser.

The download endpoint does not require Home Assistant authentication because possession of the high-entropy, expiring, one-use ticket is the authorization capability. The ticket is not a general login credential, but anyone who obtains it before use may be able to redeem it. Protect it accordingly.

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
- Download ticket URLs.
- Public or private IP addresses, internal hostnames, or network diagrams that expose your environment.
- Camera snapshots, recordings, or identifying footage.
- Configuration files containing secrets or environment-specific information.

Redact sensitive values before sharing logs or screenshots.

## Reporting a security issue

Do not publish an unpatched vulnerability or an exploitable ticket/credential disclosure in a public issue. Use GitHub's private vulnerability reporting mechanism if it is enabled for the repository; otherwise contact the repository maintainer privately before disclosing technical details publicly.
