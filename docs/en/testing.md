# Testing and validation

This page distinguishes automated repository checks from runtime compatibility testing.

## Automated GitHub Actions

The repository currently defines three validation workflows:

| Workflow | What it checks |
| --- | --- |
| Python sanity checks | Compiles Python modules, checks frontend JavaScript syntax with Node.js, and parses selected JSON metadata files. |
| HACS validation | Runs the HACS integration validation action. |
| Home Assistant validation | Runs Home Assistant's hassfest action. |

The Python workflow tests Python 3.13 and 3.14 and runs the standalone pytest unit suite. The tests use pure Python modules and do not start Home Assistant or Frigate. Test dependencies are listed in `requirements_test.txt`. HACS and hassfest are run by GitHub Actions. Check the workflow run attached to the branch or pull request for its actual result.

A passing workflow means the checks in that workflow passed for that commit. It does not mean every runtime path, Home Assistant version, Frigate version, or browser has been tested.

## Run unit tests locally

From the repository root, install the test dependency and run pytest:

```bash
python -m pip install -r requirements_test.txt
python -m pytest -v
```

These unit tests cover recording interval clipping, overlap/adjacency merging, gaps, stream preference and invalid response data. They do not require a running Home Assistant or Frigate instance.

## Current verification status

The repository's published status notes report:

- The Frigate login and MP4 export/download workflow were verified against Frigate 0.17.1 with a 60-second sample.
- Variable-duration downloads, recording availability checks, and the recording-aware calendar are implemented.
- The integration has been exercised on a Home Assistant Container installation.
- Broader compatibility and end-to-end testing are still needed.

Do not expand this list without new test evidence.

## Recommended manual test matrix

Use a disposable Home Assistant and Frigate environment. Do not test with footage or credentials that you are not authorized to access.

| Area | Test cases |
| --- | --- |
| Setup | Valid endpoints; invalid URL; unreachable internal endpoint; unreachable authenticated endpoint; invalid internal API response. |
| TLS | Trusted certificate with verification enabled; self-signed certificate with verification disabled; HTTP endpoints. |
| Camera discovery | One camera; multiple cameras; no cameras; camera list changes after Frigate configuration changes. |
| Calendar | Dates with recordings; dates without recordings; month and year selectors; direct jump to an older year (for example, 2020); selecting only highlighted dates; current date; latest recording; camera switching; timezone handling. |
| Time selection | Valid past time; future time; current partial hour; midnight/date boundary. |
| Duration | Each preset; custom minimum (1 minute); custom maximum (24 hours); invalid values. |
| Availability | Full interval; partial interval; gaps; no footage; retention-expired footage. |
| Authentication | Valid credentials; invalid username/password; missing password; close/cancel dialog; retry after failure. |
| Export and download | Short MP4; long-running export; export status polling; Frigate job endpoint unavailable; export failure; user cancellation; cleanup success/failure; interrupted MP4 stream; upstream non-200; unexpected content type; browser download behavior. |
| Access control | Non-admin panel access with option disabled/enabled; authenticated API routes; invalid or expired signed URL; missing/expired Frigate cookie. |
| Platforms | Supported desktop browsers and Home Assistant Companion app platforms. |

## Record test evidence

For each manual test, record:

- Home Assistant version and installation type.
- Frigate version and deployment/network layout.
- Browser and operating system, when relevant.
- Exact steps and expected result.
- Actual result and relevant redacted logs.
- Whether the result is repeatable.

Never put passwords, cookies, signed URLs, export identifiers, private IP addresses, camera recordings, or snapshots in test reports.

## Test reporting

The pytest suite currently covers the pure recording-availability calculation. It does not exercise Home Assistant routes, Frigate authentication, or MP4 streaming. Do not describe the integration as fully tested based only on unit tests, compile, JavaScript syntax, JSON, HACS, or hassfest checks.

When a test fails, create a focused issue with reproducible steps and sanitized evidence. See the [bug report form](https://github.com/TulkasLord/frigate-recording-downloader/issues/new?template=bug_report.yml).
