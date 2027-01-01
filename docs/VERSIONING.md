# Versioning and releases

This page defines the project's version-number policy and gives maintainers the short operational release procedure.

For the implementation details—including every workflow, script, validation step, GitHub setting, security boundary, troubleshooting guidance, and instructions for adapting the design to another repository—see the [Release automation guide](maintainers/release-automation.md).

## Version source of truth

The Home Assistant integration version is stored in:

`custom_components/frigate_recording_downloader/manifest.json`

The manifest version must match the stable Git tag after removing its leading `v`. For example, manifest `0.1.5` corresponds to tag `v0.1.5`.

Routine feature and bug-fix pull requests must not change the manifest version. The version-policy workflow rejects unauthorized version changes. A stable version change is proposed through the owner-authorized release workflow as a dedicated manifest-only PR.

## Semantic Versioning

This project follows [Semantic Versioning 2.0.0 (SemVer)](https://semver.org/).

A stable release uses three numbers:

```text
MAJOR.MINOR.PATCH
```

| Component | Meaning | Example |
| --- | --- | --- |
| MAJOR | Incompatible changes that may require user action or configuration changes | `1.2.3` → `2.0.0` |
| MINOR | New backward-compatible functionality | `1.2.3` → `1.3.0` |
| PATCH | Backward-compatible bug fixes and corrections | `1.2.3` → `1.2.4` |

Before `1.0.0`, the project is in its initial development phase. During `0.x`, minor-version updates may include changes that would normally require a major-version increase after `1.0.0`. The first stable release is expected to be `1.0.0`.

## Prerelease versions

SemVer also supports prerelease identifiers such as `0.2.0-dev.1`, `0.2.0-beta.1`, and `0.2.0-rc.1`. These are useful for testing before a stable release.

**Important:** The current automated stable-release workflow accepts only stable `MAJOR.MINOR.PATCH` versions and stable `vMAJOR.MINOR.PATCH` tags. It does not calculate or publish prerelease versions. Prerelease automation must be designed and tested separately before using those identifiers in the manifest or tags.

## Roles and release authority

- Developers implement changes, add technical tests, and submit pull requests.
- Release Managers review changes, recommend a bump type, and prepare release notes.
- The repository owner alone authorizes release preparation through the protected `release-authorization` Environment, makes the final merge decision, and publishes the GitHub Release.
- GitHub Actions performs the mechanical version calculation, PR creation, validation, and tag creation.

There is no vote, quorum, or consensus file. A Release Manager recommendation is not release authorization.

See [Project Governance](../GOVERNANCE.md) for the approval model and [Maintainer documentation](maintainers/README.md) for related procedures.

## Stable release procedure

1. Merge the code changes intended for the release. Required CI checks must pass.
2. Have Release Managers review the release contents and recommend PATCH, MINOR, or MAJOR.
3. Complete any business acceptance/UAT required by the project. CI is not a substitute for business validation.
4. The repository owner opens **Actions → Prepare release**, selects the bump type, and starts the workflow on `main`.
5. The workflow pauses for approval at the protected `release-authorization` Environment. The owner approves.
6. Automation verifies that the manifest version matches the latest stable tag, calculates the next version, and creates a PR changing only the manifest version.
7. Required checks and Code Owner review run on the version PR. The owner reviews and makes the final merge decision.
8. After the PR is merged, the tag workflow validates the PR origin, changed-file set, and version, then creates the matching `vMAJOR.MINOR.PATCH` tag on the pushed commit.
9. The owner drafts and publishes the GitHub Release using the tag created by automation.
10. Confirm the Release version check passes.

The preparation workflow does not publish a GitHub Release. Merging an ordinary feature or bug-fix PR does not increment the version.

## Important safeguards

- Do not manually edit the manifest version in an ordinary PR.
- Do not create a stable tag manually to work around a failed workflow.
- Do not overwrite or force-move an existing stable tag.
- If the manifest and latest stable tag disagree, stop and investigate before preparing another release.
- If a release PR contains files other than the manifest, do not merge it.
- Never put the value of `RELEASE_AUTOMATION_TOKEN` in source control or documentation.

For detailed setup, workflow behavior, test coverage, failure handling, and adaptation instructions, read the [Release automation guide](maintainers/release-automation.md).
