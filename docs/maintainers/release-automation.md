# GitHub Actions release automation

This guide explains the release automation used by **Frigate Recording Downloader**. It is intended for developers and maintainers who want to understand the design, operate it safely, troubleshoot it, or adapt the pattern to another repository.

The guide documents the implementation in this repository. It is not a drop-in workflow for every project: names, paths, identities, version files, checks, and GitHub settings must be adapted.

## 1. What problem does this solve?

A release often requires several coordinated changes:

1. Decide whether the change is a patch, minor, or major release.
2. Update the version in the project's authoritative version file.
3. Ensure the version change is reviewed and tested.
4. Create a Git tag that matches the version file.
5. Publish the release notes and release page.

Doing these steps manually creates opportunities for mistakes. For example, a tag can say `v0.1.4` while the Home Assistant manifest still says `0.1.3`. A developer may also update a version during an ordinary feature PR, unintentionally bypassing the intended release review.

This repository automates the mechanical steps while preserving a human decision point:

- Developers submit normal code changes through pull requests.
- CI validates the proposed changes.
- Release Managers can review, recommend a release type, and prepare release notes.
- The repository owner alone authorizes release preparation and makes the final merge decision.
- GitHub Actions calculates the next version, opens a dedicated version PR, and creates the matching tag after that PR is merged.
- The owner publishes the GitHub Release.

The automation does **not** decide whether the product is ready, perform business acceptance testing, write final release notes, or publish the GitHub Release.

## 2. Design principles

### Automate mechanical work, not project judgment

Calculating the next version, editing one JSON property, checking a tag, and creating a tag are repeatable operations. Whether a feature is acceptable to users, whether a migration is safe, and whether the project is ready to ship are human decisions.

### Keep version changes separate from code changes

A normal feature or bug-fix PR must not edit the manifest version. The release process creates a separate PR that changes only:

`custom_components/frigate_recording_downloader/manifest.json`

This keeps the version change small, easy to review, and attributable to an explicit release decision.

### Make authorization different from review

These are separate controls:

- **Code review** checks the proposed change.
- **CI** checks automated technical properties.
- **The protected GitHub Environment** authorizes the release-preparation job to run.
- **The branch ruleset** controls who can merge into `main`.
- **The tag workflow** verifies the release PR's origin and the version before creating a tag.

A Release Manager's review is not release authorization. The owner-only environment approval is not a substitute for CI or PR review.

### Use GitHub-native controls

The design uses GitHub Actions, repository rulesets, CODEOWNERS, an Actions secret, and a protected Environment. It does not require a paid consensus, voting, or quorum service.

There is intentionally no consensus file, vote count, or quorum. Release Managers can make recommendations; the owner decides.

### Fail closed

If the manifest does not match the latest stable tag, the version is malformed, a tag already exists, the release PR is not from the expected branch/author, or extra files are changed in the version PR, the workflow stops instead of guessing.

## 3. The end-to-end flow

```mermaid
flowchart TD
    A[Developer opens code PR] --> B[Python, HACS and Home Assistant checks]
    B --> C{Checks and reviews pass?}
    C -- No --> D[Fix PR; checks run again]
    D --> B
    C -- Yes --> E[Owner merges code PR]
    E --> F[Release Managers assess changes and recommend bump]
    F --> G[Owner dispatches Prepare release]
    G --> H[release-authorization Environment approval]
    H --> I[Calculate next SemVer; verify manifest equals latest stable tag]
    I --> J[Open manifest-only release PR]
    J --> K[Release PR checks and Code Owner review]
    K --> L{Owner approves merge?}
    L -- No --> M[Request changes or close proposal]
    M --> J
    L -- Yes --> N[Merge release PR to main]
    N --> O[Verify PR origin, changed files and version]
    O --> P[Create vMAJOR.MINOR.PATCH tag on pushed commit]
    P --> Q[Owner drafts and publishes GitHub Release]
    Q --> R[Release publication version check]
```

### Who does what?

| Participant | Responsibility | Does not have authority to |
| --- | --- | --- |
| Contributor / developer | Implement code, add code-level tests, open PR, fix CI failures | Change the release version in a normal PR or authorize a release |
| Release Manager / Code Owner | Review designated sensitive files, review release proposal, recommend bump, prepare release notes | Approve the protected release Environment or merge on behalf of the owner |
| Repository owner | Decide release readiness, approve the Environment, make final merge decision, publish GitHub Release | Bypass the need to understand failed checks; approval is not evidence that tests passed |
| GitHub Actions | Run checks, calculate version, create PR, validate and create tag | Make product/business acceptance decisions |

Business acceptance criteria belong to the product owner, business analyst, or stakeholder responsible for the user outcome. A developer should not be expected to invent business acceptance criteria from a technical ticket. Developers should document the technical tests they performed and identify any business validation still required.

## 4. Repository files and what each one does

### Release workflow files

| File | Purpose |
| --- | --- |
| `.github/workflows/prepare-release.yaml` | Manually dispatched, owner-authorized workflow. Calculates the next version and opens the version PR. |
| `.github/workflows/tag-release.yaml` | Runs when the manifest changes on `main`. Verifies the merge came from the expected release PR and creates the matching Git tag. |
| `.github/workflows/release-version.yaml` | Compares a release tag with the manifest version when a tag push or GitHub Release publication event runs it. |
| `.github/workflows/manifest-version-policy.yaml` | PR policy check that rejects unauthorized manifest edits and requires the release PR to be manifest-only. |

### CI workflow files

| File | Purpose |
| --- | --- |
| `.github/workflows/python.yaml` | Runs unit tests, Python compilation, JavaScript syntax validation, and JSON parsing on Python 3.13 and 3.14. |
| `.github/workflows/hacs.yaml` | Runs the HACS integration-category validator. |
| `.github/workflows/hassfest.yaml` | Runs Home Assistant's hassfest validation. |

### Policy and contributor files

| File | Purpose |
| --- | --- |
| `.github/CODEOWNERS` | Assigns Release Managers as Code Owners for release-critical files. |
| `GOVERNANCE.md` | Defines roles, approval authority, and required repository controls. |
| `docs/VERSIONING.md` | Defines SemVer and the short release procedure. |
| `CONTRIBUTING.md` | Explains developer workflow and local validation. |
| `requirements_test.txt` | Declares Python test dependencies. |
| `tests/` | Contains the automated Python tests. |

There is no separate release script directory in this implementation. The release logic is intentionally visible in the workflow YAML: the version calculation is an inline Python script, while the PR and tag validation steps use Bash and the GitHub CLI (`gh`). This makes the executed logic easy to locate, but if it grows substantially, moving it into version-controlled scripts (for example, `.github/scripts/`) can improve independent testing and reuse.

## 5. The release-preparation workflow, step by step

File: `.github/workflows/prepare-release.yaml`

### Trigger and input

The workflow uses `workflow_dispatch`, so a maintainer starts it manually from **Actions → Prepare release → Run workflow**. The required `bump` input is one of:

- `patch`: `0.1.4` becomes `0.1.5`.
- `minor`: `0.1.4` becomes `0.2.0`.
- `major`: `0.1.4` becomes `1.0.0`.

These are conventional SemVer examples. During a `0.x` development phase, the project may choose to use minor bumps for changes that would be major after `1.0.0`; the project owner and maintainers decide the policy.

The input is a proposed release classification, not an instruction to publish. The workflow still waits for the protected Environment approval.

### Permissions

The workflow-level permissions are read-only by default. The job grants only the permissions it needs:

- `contents: write` to create the release proposal branch/commit.
- `pull-requests: write` to open the PR.

Use the smallest permissions that allow the job to function. Do not grant broad repository administration permissions to an automation token.

### Concurrency

The `release-preparation` concurrency group prevents two preparation runs from racing. `cancel-in-progress: false` avoids cancelling a run halfway through an approval or version calculation.

### Environment gate

The job declares:

```yaml
environment: release-authorization
```

GitHub pauses the job until the Environment's required reviewer approves it. In this repository, the intended reviewer is the repository owner only. This gate is configured in GitHub Settings, not in the YAML alone.

The Environment must be created under **Settings → Environments** and configured with the owner as the only required reviewer. Self-review prevention must be disabled if the owner is expected to approve a run they personally dispatched. Do not add Release Managers as required reviewers if they are not intended to authorize releases.

### Checkout full history and tags

The checkout step uses `fetch-depth: 0`. A shallow checkout may not contain the complete tag history, but the calculation depends on finding the latest stable tag. Full history also allows the workflow to inspect tags reliably.

### Refuse to replace an open proposal

The workflow runs:

```bash
gh pr list --repo "${GITHUB_REPOSITORY}" --head automation/release-version --state open
```

If an open PR already exists from `automation/release-version`, the run stops. This avoids silently replacing a release proposal that may already be under review. A maintainer must review, merge, or close the existing PR before another proposal is prepared.

### Calculate the next SemVer version

The inline Python script performs these operations:

1. Reads `custom_components/frigate_recording_downloader/manifest.json`.
2. Reads its `version` property.
3. Accepts only stable `MAJOR.MINOR.PATCH` values with no leading zeroes (except the number zero itself).
4. Lists Git tags matching the `v[0-9]*` prefix, then retains only tags that match the stable three-number format.
5. Finds the numerically greatest stable tag.
6. Stops if no stable tag exists.
7. Stops if the manifest version is not equal to the latest stable tag version.
8. Applies the selected patch, minor, or major increment.
9. Writes the new version to the manifest while preserving the other manifest fields.
10. Writes the calculated version to the GitHub Actions output for use in the PR title and commit message.

The manifest/tag equality check is an important consistency guard. If the manifest says `0.1.4` but the latest stable tag is `v0.1.3`, the workflow does not guess which is correct. Resolve the mismatch deliberately before running another release.

This implementation handles stable three-part versions only. It does not calculate prerelease versions such as `0.2.0-beta.1`. Prerelease publishing needs its own explicit policy and automation.

### Open the release PR

The workflow uses `peter-evans/create-pull-request@v7` and the Actions secret `RELEASE_AUTOMATION_TOKEN`.

Important settings:

- Branch: `automation/release-version`.
- The PR title and commit message include the proposed version.
- The PR body records the selected bump and says that the owner authorized preparation.
- `add-paths` restricts the proposed commit to the manifest file.
- The branch is configured for deletion after merge.

The PR is not a GitHub Release and does not publish anything to end users. It is a reviewable proposal to change the manifest version.

### Why use a fine-grained PAT instead of only GITHUB_TOKEN?

GitHub suppresses most workflow runs triggered by events created using the repository's `GITHUB_TOKEN`, to prevent recursive workflow execution. The release proposal needs normal `pull_request` CI to run. This repository therefore uses a fine-grained personal access token for the PR creation step.

The token is stored as the repository Actions secret named `RELEASE_AUTOMATION_TOKEN`. Its intended access is limited to this repository, with:

- Contents: Read and write.
- Pull requests: Read and write.
- Metadata: read-only (GitHub requires this).

Never put the token value in source code, documentation, an issue, or workflow output. Document only the secret name and required permission scopes. If the token is exposed, revoke it and create a replacement. The PR author is the token owner's GitHub identity, so the identity check in the policy and tag workflows must be updated if another repository uses a different release owner.

## 6. The manifest policy check

File: `.github/workflows/manifest-version-policy.yaml`

This workflow runs for PR opened, synchronized, and reopened events.

It asks GitHub which files the PR changes. If the manifest is not among them, the check passes because the PR did not attempt to change the protected version.

If the manifest is changed, it requires both:

- PR author login is `TulkasLord`.
- PR head branch is `automation/release-version`.

It also requires the complete changed-file list to contain only:

`custom_components/frigate_recording_downloader/manifest.json`

This is a policy guard, not a general code-quality test. It prevents ordinary contributor PRs from incrementing the integration version and prevents unrelated code from being bundled into the release-version PR.

When adapting this workflow, replace the owner login, branch name, and manifest path. If the project has multiple trusted automation identities, define and validate that policy explicitly rather than weakening the check to accept any PR author.

## 7. The tag workflow, step by step

File: `.github/workflows/tag-release.yaml`

The workflow runs when a push to `main` changes the manifest path.

### Verify the PR origin

The workflow asks GitHub for pull requests associated with the pushed commit and searches for a PR whose:

- Base branch is `main`.
- Head branch is `automation/release-version`.
- Author login is `TulkasLord`.

If no matching PR is found, it stops. This ties tag creation to the expected release proposal rather than every arbitrary manifest change.

This identity/branch check is one layer of the trust model. It is not cryptographic proof that a particular Environment approval happened. The owner-only Environment gate, protected `main` branch, CODEOWNERS review, and owner-controlled merge decision are also required parts of the overall control.

### Verify the changed-file set

The workflow compares the before and after commits and requires the manifest to be the only changed file. If the push includes code or documentation changes, no tag is created.

This check assumes the manifest-only release PR is merged as its own commit/push. If a repository's merge strategy or batching process combines unrelated changes into the same push, adapt the comparison logic and test that behavior before relying on it.

### Validate the version

The workflow reads the manifest version and checks that it is stable `MAJOR.MINOR.PATCH`.

It then constructs the tag name by adding the `v` prefix. For example:

- Manifest: `0.1.5`
- Tag: `v0.1.5`

It refuses to overwrite an existing tag. It also compares the new version with the latest stable tag and requires the new version to be greater.

### Create the tag on the exact pushed commit

The workflow configures the GitHub Actions bot identity, creates the tag at `PUSHED_SHA`, and pushes that tag to origin. This ensures the tag points at the commit containing the version change.

The tag workflow uses the job's `GITHUB_TOKEN` with `contents: write`. GitHub normally does not start additional workflows for events caused by `GITHUB_TOKEN`. Therefore, do not assume that the `push.tags` trigger in `release-version.yaml` will run for this automation-created tag. The owner publishing the GitHub Release produces a separate `release: published` event, which is the intended verification point in the normal manual publishing sequence. If you change the tag workflow to use a PAT or GitHub App token to trigger downstream workflows, review the resulting event chain and permissions deliberately.

## 8. The release tag/version check

File: `.github/workflows/release-version.yaml`

This workflow listens for:

- Pushes to tags matching `v*`.
- GitHub Releases being published.

It checks out the ref and compares the release/tag name (without its leading `v`) with the manifest's `version` value. It fails if the manifest cannot be read, the version is missing, or the values differ.

For the normal process in this repository, the owner publishes a GitHub Release after the tag workflow has created the tag. The `release: published` event then runs this validation. A successful validation confirms only that the tag and manifest strings match; it does not prove the software passed business acceptance or is production-ready.

## 9. What each CI test checks

The repository has three general validation workflows plus the manifest policy check. These checks serve different purposes and should not be treated as interchangeable.

### Python sanity checks — `.github/workflows/python.yaml`

Runs on pushes and pull requests using a matrix of Python 3.13 and 3.14.

| Step | What it checks | What it does not prove |
| --- | --- | --- |
| Install `requirements_test.txt` | Installs the test dependencies needed by pytest. | Does not test the integration itself. |
| `python -m pytest -v` | Runs the repository's automated Python unit tests and reports individual test outcomes. | The current suite covers recording-availability interval calculations; it is not full Home Assistant/Frigate end-to-end coverage. |
| `python -m compileall -q custom_components` | Compiles Python source files to detect syntax/compilation errors. | Does not prove runtime behavior, correct Home Assistant registration, or correct API behavior. |
| `node --check .../frigate-downloader.js` | Parses the frontend JavaScript and detects syntax errors. | Does not execute browser behavior or test the UI in Home Assistant. |
| JSON parsing | Confirms `hacs.json`, `manifest.json`, and `strings.json` are valid JSON. | Does not validate every schema rule or semantic correctness of every value. |

The matrix runs the same checks on both supported Python targets. If one version fails and the other passes, investigate compatibility rather than ignoring the failing matrix entry.

### HACS validation — `.github/workflows/hacs.yaml`

Runs the HACS action with category `integration`. It checks whether the repository's HACS integration metadata and structure meet HACS validation expectations.

It does not test the runtime integration against a real Home Assistant or Frigate server.

The action currently references `hacs/action@main`. For stronger supply-chain reproducibility, consider pinning third-party actions to reviewed full commit SHAs and updating them through a controlled dependency process.

### Home Assistant validation — `.github/workflows/hassfest.yaml`

Runs Home Assistant's hassfest action. It validates Home Assistant integration metadata and conventions.

It does not perform business acceptance testing, install the integration into a real Home Assistant instance, or verify a complete download against Frigate.

The workflow currently references `home-assistant/actions/hassfest@master`. Consider pinning to a reviewed full commit SHA for stronger reproducibility.

### Manifest version policy — `.github/workflows/manifest-version-policy.yaml`

Checks the PR's changed files and author/branch when the manifest changes. It is a repository governance check, not a functional test.

### Why GitHub may show several runs with similar names

A workflow can run separately for different events. For example, `push` and `pull_request` can each create a run for the same commit. A workflow may also run again after a new commit or a manual rerun. Inspect the run's event, branch, commit SHA, and attempt number before concluding that a check ran twice unexpectedly.

### Required status checks in the ruleset

Configure the ruleset to require the checks that are relevant to PR merges. Select the actual check names emitted by GitHub Actions in this repository; names can change when workflow/job names change. Do not copy a status-check name from another repository without confirming it exists in the target repository.

For ordinary code PRs, require the Python, HACS, and Home Assistant validation checks. The manifest policy check should also be required so a contributor cannot bypass the version rule. Check the release PR's status checks before merging it as well.

## 10. GitHub repository configuration

Workflow YAML is only one part of the system. The following settings must be configured in GitHub.

### A. Protect `main`

Create an active ruleset targeting the `main` branch (or use equivalent branch protection settings).

Recommended controls:

- Require a pull request before merging.
- Require at least one approval.
- Require Code Owner review.
- Dismiss stale approvals when new commits are pushed.
- Require approval of the most recent reviewable push, if appropriate for the team.
- Require conversation resolution.
- Require the relevant CI status checks.
- Block force pushes.
- Restrict branch deletion.
- Keep the bypass list empty for routine contributors and automation.

The repository owner remains an administrator, so GitHub administrators may retain emergency powers. The goal is to prevent routine bypass, not to pretend administrators have no control.

Do not enable a setting merely because this guide recommends it. Confirm the setting is available on the repository's GitHub plan and verify the actual ruleset after saving it.

### B. Configure CODEOWNERS

Current file: `.github/CODEOWNERS`

```text
# Release Managers provide independent code-owner review.
# Repository owner retains final merge and release authorization.

/.github/workflows/ @accordinvestors
/.github/CODEOWNERS @accordinvestors
/GOVERNANCE.md @accordinvestors
/docs/VERSIONING.md @accordinvestors
```

The listed account/team is requested for review when matching files change. The ruleset must require Code Owner review for that request to be a merge requirement.

CODEOWNERS does not grant write access, merge permission, Environment approval, or release authority. It identifies who must review the protected paths.

When adapting this file, replace `@accordinvestors` with the correct GitHub username or team slug. Ensure the account/team exists and is eligible to review the repository.

### C. Configure the release Environment

Create an Environment named exactly:

`release-authorization`

Set the repository owner as the only required reviewer. If the owner must approve their own dispatched workflow, leave the prevention-of-self-review option disabled. Do not add Release Managers as required reviewers unless the governance model intentionally changes.

Environment protection is configured in GitHub Settings. The YAML reference alone does not create the Environment or configure its reviewers.

### D. Configure the automation token

Create a fine-grained PAT with access only to this repository. Grant Contents read/write and Pull requests read/write. Store it under:

`Settings → Secrets and variables → Actions → Repository secrets → RELEASE_AUTOMATION_TOKEN`

The secret name is referenced in the workflow; its value must never be committed. Restrict who can manage repository secrets and rotate the token if it is exposed or no longer needed.

### E. Verify workflow permissions

Review each workflow's `permissions` block. Prefer explicit least-privilege permissions. A workflow that only reads source should not have write access. Grant write access only to the job that must create the version PR or tag.

## 11. How to operate a normal release

### Before starting

1. Confirm the code intended for release is already merged into `main`.
2. Confirm CI for the merged code is green.
3. Ask Release Managers to review the changes and recommend PATCH, MINOR, or MAJOR.
4. Confirm any required business acceptance/UAT has been completed by the responsible stakeholder.
5. Prepare release notes or a summary of user-visible changes.
6. Check that no open `automation/release-version` PR is awaiting a decision.

### Prepare the version PR

1. Open the repository's **Actions** tab.
2. Select **Prepare release**.
3. Select **Run workflow** on the `main` branch.
4. Choose the approved bump type.
5. Start the workflow.
6. Approve the pending `release-authorization` Environment request as the repository owner.
7. Wait for the job to complete and open the generated release-version PR.

If the job stops because a proposal already exists, do not simply rerun it. Inspect the existing PR and decide whether to merge, revise, or close it.

### Review and merge the version PR

1. Confirm only `custom_components/frigate_recording_downloader/manifest.json` changed.
2. Confirm the proposed version is the intended next SemVer version.
3. Confirm the PR author and branch are the expected automation identity and `automation/release-version`.
4. Wait for all required CI checks.
5. Obtain the required Code Owner review.
6. Resolve all review conversations.
7. The repository owner makes the final merge decision.

### Confirm tag creation

After merge, open **Actions → Tag approved release version**. Confirm the workflow completed successfully. Then inspect **Code → Tags** and confirm the expected `vX.Y.Z` tag exists.

The tag should point to the commit containing the manifest version change. If the workflow fails, do not create a replacement tag manually until the failure has been understood.

### Publish the GitHub Release

1. Open **Releases → Draft a new release**.
2. Select the tag that automation created. Do not create a new tag with a different name.
3. Add the release title and reviewed release notes.
4. Publish the release.
5. Confirm the **Release version check** workflow passes.

The automation prepares the version PR and tag; the owner remains responsible for publishing the GitHub Release and its release notes.

## 12. Troubleshooting

| Symptom | Likely cause | Safe response |
| --- | --- | --- |
| Preparation waits for approval | Environment protection is working. | The configured required reviewer must approve the run. |
| Preparation says an open release PR exists | An earlier proposal is still open. | Inspect it; merge or close it deliberately before retrying. |
| No stable tag found | Repository has no tag matching stable `vMAJOR.MINOR.PATCH`. | Establish the initial release baseline manually under owner review; do not guess. |
| Manifest differs from latest stable tag | Previous release state is inconsistent. | Inspect manifest, tags, and commit history; correct the source of truth before rerunning. |
| Manifest policy fails on an ordinary PR | The PR changed the version file. | Revert the version edit; version changes belong in the generated release PR. |
| Release PR fails manifest policy | Author, branch, or changed-file set does not match policy. | Verify the PAT identity, branch name, and PR contents. Do not weaken the check to make it pass. |
| PR checks do not start for generated PR | Token permissions, secret configuration, or PR event behavior is wrong. | Verify the PAT secret exists, has repository-scoped permissions, and is not expired. Never print the token. |
| Tag workflow cannot find the originating PR | Commit is not associated with the expected PR, or branch/author checks no longer match. | Inspect the merged PR, author, head branch, and pushed commit. Update policy only through reviewed changes. |
| Tag already exists | The version has already been tagged. | Do not overwrite or force-move a stable tag. Investigate whether this is a duplicate release attempt. |
| Release version check fails | Tag name and manifest version differ. | Stop publication, inspect the tag and manifest, and correct through a reviewed process. |
| A status check appears more than once | Multiple events or attempts created separate runs. | Compare event type, SHA, branch, and run attempt. |

## 13. Adapting this design to another repository

Use this as a pattern, not as a copy-and-paste deployment. Before enabling it, make these changes.

### Repository-specific values to replace

| Current value in this repository | Replace with |
| --- | --- |
| `TulkasLord` | The GitHub login authorized to own/author release proposals |
| `automation/release-version` | A dedicated release proposal branch name |
| `custom_components/frigate_recording_downloader/manifest.json` | The target project's authoritative version file |
| JSON key `version` | The actual version property or file format |
| Tag prefix `v` | The project's chosen tag naming convention |
| `release-authorization` | A protected Environment name used consistently in YAML and GitHub settings |
| `RELEASE_AUTOMATION_TOKEN` | A repository secret name for the narrowly scoped PR-creation token |
| `@accordinvestors` | The designated Code Owner username or team |
| Python 3.13/3.14, Node 24, pytest and HACS/hassfest checks | The target project's supported runtimes and actual test/validation commands |

### Adaptation checklist

1. **Choose one authoritative version source.** Avoid maintaining the same version independently in several files. If multiple files must carry the version, add an explicit synchronization check.
2. **Define the version scheme.** Decide whether you use stable SemVer only or also prereleases. This implementation supports stable three-part versions only.
3. **Define release authority.** Identify who can recommend a release, who can approve preparation, who can merge, and who publishes.
4. **Create the protected Environment.** Configure its required reviewers in GitHub, not only in YAML.
5. **Protect the default branch.** Require PRs, reviews, Code Owner review, and relevant checks; block force pushes and deletion.
6. **Add CODEOWNERS.** Protect workflow files, release scripts, version policy, and governance documents.
7. **Create the least-privilege token.** Use a fine-grained token limited to the target repository and only the permissions needed to create a PR.
8. **Update the owner identity checks.** The author login must match the intended release automation identity. Remember that a PAT-created PR is authored as the PAT owner.
9. **Update the release PR path.** Change the branch, version file, JSON key or parser, and PR file allow-list.
10. **Update tag validation.** Ensure the tag is created on the exact approved commit, cannot overwrite an existing tag, and must be greater than the latest stable tag.
11. **Update CI.** Require checks that genuinely test the target project. Do not blindly copy HACS or Home Assistant checks into an unrelated project.
12. **Test in a disposable repository or test branch first.** Exercise the happy path and every intentional failure condition before enabling it for production releases.
13. **Document the manual release publication step.** If publishing is intentionally human-controlled, say so clearly.
14. **Review third-party actions.** For stronger supply-chain security, pin external actions to reviewed full commit SHAs and update them deliberately. Version tags such as `@v7` are easier to read but are mutable references.

### Minimum test scenarios before adoption

- A normal PR that does not touch the version file passes the version policy check.
- An ordinary PR that changes the version file fails.
- A PR changing the version plus another file fails.
- A preparation run without Environment approval cannot proceed.
- A preparation run with an existing open release PR stops safely.
- A mismatched manifest and latest stable tag stops safely.
- Each bump type calculates the expected next version.
- The generated release PR changes only the version file.
- The generated PR triggers the expected CI checks.
- A release PR with the wrong author or head branch cannot create a tag.
- A tag that already exists cannot be overwritten.
- A non-increasing version cannot be tagged.
- A successful release tag points to the exact commit containing the manifest update.
- A published GitHub Release with a mismatched tag and manifest fails validation.

Do not test destructive tag behavior against a production stable tag. Use a disposable repository or isolated test tags.

## 14. Security considerations and limitations

Documenting the workflow is not itself a security vulnerability. The workflows, repository settings, and policy files are already part of the repository's reviewable engineering design. Clear documentation helps maintainers audit and reproduce the process.

Do not publish:

- PAT values, passwords, signing keys, or other secret material.
- Private infrastructure details or operational credentials unrelated to the public project.
- Recovery credentials or instructions that would allow an untrusted person to bypass repository controls.

It is safe and useful to document the **name** of a required Actions secret, its minimum permission scopes, and where it is configured. Never document its value.

The main trust boundary is GitHub repository administration. An administrator who can change rulesets, secrets, Environment reviewers, CODEOWNERS, or workflows can change the process. Protect administrative access with MFA, keep the bypass list narrow, review changes to release-critical files, and monitor workflow runs.

The current workflows use third-party actions by version/tag references. Pinning them to full commit SHAs is a useful hardening improvement. Also remember that passing CI proves only the properties those checks actually exercise. It does not prove business acceptance, production readiness, or compatibility with every supported Home Assistant and Frigate version.

## 15. Maintenance rule

When changing release behavior, update all affected items in the same PR:

- Workflow YAML and any referenced script.
- `GOVERNANCE.md`.
- `docs/VERSIONING.md`.
- This guide.
- The relevant root and documentation index links.
- The GitHub Environment, ruleset, secrets, or CODEOWNERS configuration instructions if those requirements change.

A reviewer should be able to trace each documented claim to an actual workflow step or GitHub setting. If a setting is not verified, describe it as a required setup item rather than claiming it is active.
