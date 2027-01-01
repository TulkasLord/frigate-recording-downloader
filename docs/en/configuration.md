# Configuration and networking

The integration uses two Frigate base URLs because camera discovery/calendar lookups and authenticated recording downloads use different access paths.

Both URLs must be reachable **from the Home Assistant backend**. A URL that works in a browser on your desktop is not necessarily reachable from the Home Assistant host or container.

## The two Frigate endpoints

| Setting | Used for | Expected access |
| --- | --- | --- |
| **Internal API URL** | Camera discovery and calendar recording-date lookups | Frigate internal API |
| **Authenticated API URL** | Frigate login, recording availability checks, MP4 export creation/status/cleanup, and export download | Frigate authenticated API |

The default values are:

| Setting | Default |
| --- | --- |
| Internal API URL | `http://127.0.0.1:5000` |
| Authenticated API URL | `https://127.0.0.1:8971` |
| Verify HTTPS certificates | Disabled |
| Sidebar name | `Frigate Download` |

These defaults preserve the shared-network deployment for which the integration was initially configured. They are not universal values. In particular, `127.0.0.1` means the loopback interface of the Home Assistant network namespace. It does not automatically refer to a different Frigate container or host.

## Choose the correct URLs

Use the address and port that the Home Assistant backend can reach for each Frigate service.

Examples (replace these examples with the actual addresses in your network):

- If Home Assistant and Frigate share a network namespace, a loopback address may be appropriate.
- If Frigate runs in another container, use a hostname or address reachable on the shared container network.
- If Frigate runs on another machine, use that machine's reachable LAN hostname or IP address and the appropriate port.

Do not enter a URL that includes an API path, credentials, query string, or fragment. Enter only the base URL, including scheme and port where needed, for example:

```text
http://frigate-host:5000
https://frigate-host:8971
```

The configuration flow accepts HTTP and HTTPS base URLs and checks each endpoint separately. The internal endpoint is expected to return a Frigate configuration containing a camera map. The authenticated endpoint is checked for basic reachability; successful setup does not prove that a particular Frigate account can download a clip.

## TLS certificate verification

**Verify HTTPS certificates** applies to both configured endpoints:

- Enable verification when Frigate presents a certificate trusted by the Home Assistant host.
- Disable verification only when you intentionally use a self-signed or otherwise untrusted certificate on a network you control and trust.
- The setting does not change behavior for plain HTTP URLs.

Disabling certificate verification weakens protection against interception. Prefer installing and trusting a valid certificate rather than disabling verification. Never expose the internal, unauthenticated Frigate API to the public internet.

## Change settings later

1. Open **Settings → Devices & services**.
2. Select **Frigate Recording Downloader**.
3. Open **Configure** (gear icon).
4. Update the endpoint URLs, TLS verification setting, or sidebar name.
5. Submit the form. Both endpoints are checked before the new settings are saved.

The sidebar name is optional. Leave it blank to use **Frigate Download**.

The **Allow non-administrator users** option controls panel and API access for authenticated Home Assistant users who are not administrators. It is disabled by default. Enable it only if those users should be able to access camera names, recording availability, and downloaded footage.

## Network checklist

From the Home Assistant environment, verify:

- The internal API URL is reachable and returns Frigate's configuration.
- The authenticated API URL is reachable.
- Home Assistant can resolve the configured hostnames.
- Firewalls permit outbound connections from Home Assistant to the Frigate ports.
- TLS certificates are trusted when verification is enabled.
- Frigate authentication is enabled and the account can access the intended camera recordings.

## Security note

Use HTTP only on an isolated, trusted network. Do not publish the internal Frigate API port to the internet. See [Security and privacy](security.md) for credential, signed-URL, and temporary-export handling.
