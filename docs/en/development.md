# Development guide

This guide is for contributors changing the integration. Read the repository's [Contributing guide](../../CONTRIBUTING.md) before starting work.

## Repository layout

```text
.
├── .github/
│   ├── ISSUE_TEMPLATE/
│   └── workflows/
├── custom_components/
│   └── frigate_recording_downloader/
│       ├── frontend/
│       ├── translations/
│       ├── __init__.py
│       ├── api.py
│       ├── config_flow.py
│       ├── const.py
│       ├── manifest.json
│       └── strings.json
├── docs/
│   ├── en/
│   └── VERSIONING.md
├── CONTRIBUTING.md
├── LICENSE
└── README.md
```

## Development environment

The integration is a Home Assistant custom integration. For meaningful runtime changes, use a disposable Home Assistant test instance connected to a Frigate test instance with non-sensitive sample footage and test credentials.

The repository's automated Python workflow currently uses Python 3.13 and runs syntax/metadata checks. It does not install Home Assistant or Frigate and does not provide full end-to-end coverage.

For frontend changes, use a browser with developer tools and inspect both the browser console and Home Assistant logs.

## Local checks

Run the following from the repository root:

```bash
python -m compileall -q custom_components
node --check custom_components/frigate_recording_downloader/frontend/frigate-downloader.js
python - <<'PY'
import json
from pathlib import Path

for path in [
    Path("hacs.json"),
    Path("custom_components/frigate_recording_downloader/manifest.json"),
    Path("custom_components/frigate_recording_downloader/strings.json"),
]:
    json.loads(path.read_text(encoding="utf-8"))
    print(f"Valid JSON: {path}")
PY
```

These checks correspond to the current Python GitHub Actions workflow.

## Change guidelines

- Keep the implementation consistent with Home Assistant's integration conventions.
- Preserve the separation between internal and authenticated Frigate endpoints.
- Keep Frigate credentials and authentication cookies on the backend.
- Do not log passwords, cookies, download tickets, or sensitive URLs.
- Validate and normalize all user-supplied values at the backend boundary.
- Treat the download ticket as a sensitive bearer capability: short lifetime, one use, high entropy.
- Stream MP4 data instead of loading the complete recording into browser memory.
- Avoid adding a new listening port or modifying unrelated Home Assistant integrations.
- Keep frontend behavior accessible and provide useful error messages.
- Update documentation and translations when user-visible behavior or configuration changes.

## Pull requests

Use the fork-and-pull-request workflow described in [CONTRIBUTING.md](../../CONTRIBUTING.md). Keep each pull request focused and describe:

- The problem and user impact.
- The implementation and any behavior changes.
- The exact automated checks and manual tests run.
- Known limitations or compatibility gaps.

Do not claim a runtime scenario is verified unless it was actually tested.
