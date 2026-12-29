# Contributing

Thank you for considering a contribution to Frigate Recording Downloader!

The project uses a simple fork-and-pull-request workflow. The official repository has one integration branch: `main`. Please do not expect to push directly to it.

## Before you start

1. Check the existing issues and pull requests to see whether the work is already being discussed.
2. For a significant change, open an issue first so the approach can be discussed before you spend time implementing it.
3. Keep changes focused. Avoid unrelated formatting or cleanup in a bug-fix or feature PR.
4. Never include private IP addresses, credentials, authentication tokens, camera footage, or personal/environment-specific configuration in commits, screenshots, or issue reports.

## Fork and create a branch

1. Open the [repository](https://github.com/TulkasLord/frigate-recording-downloader) and select **Fork**.
2. Clone your fork (replace `YOUR_GITHUB_NAME` with your GitHub username):

   ```bash
   git clone https://github.com/YOUR_GITHUB_NAME/frigate-recording-downloader.git
   cd frigate-recording-downloader
   ```

3. Add the official repository as the `upstream` remote:

   ```bash
   git remote add upstream https://github.com/TulkasLord/frigate-recording-downloader.git
   git fetch upstream
   ```

4. Start a focused branch from the latest official `main`:

   ```bash
   git switch -c fix/short-description upstream/main
   ```

Use a descriptive branch name, such as `fix/calendar-date` or `feature/download-progress`.

## Validate your changes locally

Run these checks from the repository root before pushing:

```bash
python -m pip install -r requirements_test.txt
python -m pytest -v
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

These commands match the checks in the Python GitHub Actions workflow. The pytest suite is pure Python and does not require a running Home Assistant or Frigate instance. The HACS and Home Assistant hassfest workflows run in GitHub Actions; check their results on your pull request.

The automated pytest suite currently covers recording-availability interval calculations only. Do not report tests as passing unless you actually ran them. For changes that affect runtime behavior, also test the integration in a Home Assistant test instance when possible and describe the exact scenario you verified.

## Push and open a pull request

Push your branch to your fork:

```bash
git push -u origin fix/short-description
```

Then open a pull request from your fork's branch into the official repository's `main` branch.

GitHub Actions should run the repository's validation workflows against the pull request. If a check fails, inspect its logs, fix the issue on your branch, and push another commit. The pull request updates automatically and the checks run again.

## Keep your branch up to date

If the official `main` changes while you are working:

```bash
git fetch upstream
git rebase upstream/main
git push --force-with-lease
```

Only rebase your own contribution branch. Do not force-push to the official repository.

## Pull request expectations

- Explain the problem and why the change is needed.
- Describe the implementation and any user-visible behavior changes.
- List the validation commands and manual tests you actually performed.
- Include screenshots only when they help explain a frontend change; remove private information first.
- Keep the PR focused and ready for review.
- Be open to requested changes and discussion.

All contributions are reviewed before they are merged into the official `main` branch. Opening a PR does not guarantee acceptance.
