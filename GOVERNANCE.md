# Project Governance

## Roles

This repository is maintained by its owner, `@TulkasLord`.

- **Contributors** may propose code, documentation, tests, and bug fixes through pull requests.
- **Release Managers** are collaborators designated by the repository owner. They may review and approve ordinary code changes, recommend whether a release is appropriate, propose PATCH / MINOR / MAJOR, and prepare release notes.
- **Repository owner** has the sole authority to approve and authorize a release.
- **GitHub Actions** performs the mechanical version and tag tasks after the required owner authorization and repository protections are in place.

Being a Release Manager does not grant release-authorization authority. A recommendation is not an approval, and no vote or manager consensus can publish a release.

## Decision and approval rules

1. Contributions are submitted as pull requests against `main`.
2. Automated checks must pass before a pull request is merged.
3. Release Managers may review and approve ordinary code PRs.
4. The repository owner must review and approve changes to governance, GitHub Actions workflows, CODEOWNERS, release scripts, and the integration manifest version.
5. Release Managers may recommend a release type and provide release notes. The owner makes the final decision.
6. Only the repository owner may authorize the release-preparation workflow through the protected `release-authorization` GitHub Environment.
7. A release version is proposed in a dedicated pull request. Merging that pull request is a separate review/merge decision; after it is merged, automation creates the matching version tag on that merge commit.
8. The repository owner creates and publishes the GitHub Release using the already-created tag.

There is no voting requirement, quorum, or consensus file. If reviewers disagree, the repository owner makes the final project decision.

## Required GitHub repository settings

These settings are part of the security boundary. A workflow file cannot enforce its own protection if an untrusted change can edit or replace that workflow.

On the `main` branch, configure a branch protection rule (or equivalent ruleset) with:

- Require a pull request before merging.
- Require at least one approval.
- Require review from Code Owners.
- Dismiss stale approvals when new commits are pushed.
- Require the repository's applicable CI checks to pass.
- Do not allow force pushes or branch deletion.
- Do not grant routine contributors bypass permission.

The committed `.github/CODEOWNERS` file assigns the owner as code owner only for release-critical files and policy. This allows Release Managers to review and approve ordinary code PRs while reserving the release controls for the owner.

Create a GitHub Environment named `release-authorization` under **Settings → Environments**:

- Add `@TulkasLord` as the required reviewer.
- Leave prevention of self-review disabled so the owner can authorize a run they personally dispatch.
- Do not add Release Managers as required reviewers.

The release-preparation workflow pauses at this environment. A workflow dispatch or Release Manager recommendation alone cannot pass the environment approval gate.

Create a fine-grained personal access token for this repository and save it as the Actions secret `RELEASE_AUTOMATION_TOKEN`. Grant only **Contents: Read and write** and **Pull requests: Read and write**. This token is used only to create/update the release-version PR. It is needed because PRs created with the default `GITHUB_TOKEN` do not trigger the normal pull-request CI workflows. Keep this token private and rotate it if exposed.

GitHub plan and repository settings can affect which protection options are available. Verify the actual settings in this public repository before relying on them. If a required setting is unavailable, do not treat the corresponding protection as enforced.

## Version authority

The version in `custom_components/frigate_recording_downloader/manifest.json` is the integration version. It must match the stable Git tag after removing its leading `v`. See [Versioning](docs/VERSIONING.md) for SemVer rules and the release process.

Routine feature and bug-fix PRs must not increment the version. Version changes belong in the dedicated release-version PR created by the release workflow.

## Changes to this policy

Changes to this file, `.github/CODEOWNERS`, release workflows, or release-critical scripts require the repository owner's code-owner review.
