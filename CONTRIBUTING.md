# Contributing

Thank you for considering a contribution to Frigate Recording Downloader!

The project uses a fork-and-pull-request workflow. The official repository has one integration branch: `main`. Please do not expect to push directly to it.

## Before you start

1. Check existing issues and pull requests to see whether the work is already being discussed.
2. For a significant change, open an issue first so the approach can be discussed before implementation.
3. Keep changes focused. Avoid unrelated formatting or cleanup in a bug-fix or feature PR.
4. Never include private IP addresses, credentials, authentication tokens, camera footage, or personal/environment-specific configuration in commits, screenshots, or issue reports.
5. Read [Project Governance](GOVERNANCE.md) and the [Versioning policy](docs/VERSIONING.md). Release-critical files have additional Code Owner review requirements.

## Roles and acceptance criteria

Developers are responsible for understanding the technical change, implementing it, adding appropriate code-level tests, and reporting the exact validation they performed.

Business or user acceptance criteria should be defined by the issue author, product owner, business analyst, or stakeholder responsible for the user outcome. A developer should not invent missing business requirements. If acceptance criteria are absent or unclear, ask the issue owner for clarification and identify what remains unverified in the PR.

A passing CI run demonstrates only the technical checks that the workflows actually execute. It does not automatically mean a user-facing requirement has been accepted or that the change is production-ready.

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

These commands correspond to the Python GitHub Actions workflow. The pytest suite is pure Python and does not require a running Home Assistant or Frigate instance. The current automated pytest suite covers recording-availability interval calculations only. The HACS and Home Assistant hassfest workflows run in GitHub Actions; check their results on your pull request.

For runtime behavior changes, test in a disposable Home Assistant instance connected to a Frigate test instance when possible. Describe the exact scenario, environment, and outcome. Do not claim an end-to-end scenario was verified unless it was actually tested.

See [Testing and validation](docs/en/testing.md) for the scope and limitations of the automated checks.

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
- Reference the issue or acceptance criteria when available; identify missing or unverified business acceptance separately.
- List the validation commands and manual tests you actually performed, with results.
- Include screenshots only when they help explain a frontend change; remove private information first.
- Keep the PR focused and ready for review.
- Be open to requested changes and discussion.
- Do not change the manifest version in an ordinary feature or bug-fix PR. Stable version changes are handled by the owner-authorized release process.

All contributions are reviewed before they are merged into the official `main` branch. Opening a PR does not guarantee acceptance.
