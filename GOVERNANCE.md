# Project Governance

## Roles

This repository is maintained by its owner, `@TulkasLord`.

- **Contributors** may propose code, documentation, tests, and bug fixes through pull requests.
- **Release Managers** are collaborators designated by the repository owner. They may review and approve ordinary code changes, recommend whether a release is appropriate, propose PATCH / MINOR / MAJOR, and prepare release notes.
- **Repository owner** has the sole authority to authorize a release, make the final merge decision, and publish the GitHub Release.
- **GitHub Actions** performs the mechanical version and tag tasks after the required owner authorization and repository protections are in place.

Being a Release Manager does not grant release-authorization authority. A recommendation is not an authorization, and no vote or manager consensus can publish a release.

## Decision and approval rules

1. Contributions are submitted as pull requests against `main`.
2. Automated checks must pass before a pull request is merged.
3. Release Managers may review and approve ordinary code PRs, including the generated version PR after the owner has authorized its preparation.
4. Changes to governance, GitHub Actions workflows, CODEOWNERS, release scripts, and release policy require approval from a designated Release Manager as Code Owner. The repository owner retains the final decision to merge.
5. Release Managers may recommend a release type and provide release notes. The owner makes the final decision.
6. Only the repository owner may authorize release preparation through the protected `release-authorization` GitHub Environment.
7. The owner-authorized workflow creates a dedicated version PR. It is authored using the owner's fine-grained token so normal pull-request CI can run. A Release Manager may review that PR; the owner makes the merge decision.
8. After the version PR is merged, automation validates its origin and creates the matching version tag on that exact pushed commit.
9. The repository owner creates and publishes the GitHub Release using the already-created tag.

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
- Do not grant routine contributors bypass permission. The repository owner retains administrative control.

The committed `.github/CODEOWNERS` file assigns designated Release Managers as Code Owners for release-critical policy and automation. This provides independent review of changes to those paths. The repository owner retains final merge authority. The generated version PR is authored using the owner's token, allowing a Release Manager to review it separately from the owner's merge decision. Separately, the owner-only `release-authorization` Environment gate controls whether release preparation may proceed.

Create a GitHub Environment named `release-authorization` under **Settings → Environments**:

- Add `@TulkasLord` as the only required reviewer.
- Leave prevention of self-review disabled so the owner can authorize a run they personally dispatch.
- Do not add Release Managers as required reviewers.

The release-preparation workflow pauses at this Environment. A workflow dispatch or Release Manager recommendation alone cannot pass the environment approval gate.

Create a fine-grained personal access token for this repository and save it as the Actions secret `RELEASE_AUTOMATION_TOKEN`. Grant only **Contents: Read and write** and **Pull requests: Read and write** (GitHub also requires Metadata read-only). This token creates the release-version PR under the owner's identity so normal pull-request CI runs. Keep the token private and rotate it if exposed. Never put its value in documentation or source control.

GitHub plan and repository settings can affect which protection options are available. Verify the actual settings in this public repository before relying on them. If a required setting is unavailable, do not treat the corresponding protection as enforced.

## Version authority

The version in `custom_components/frigate_recording_downloader/manifest.json` is the integration version. It must match the stable Git tag after removing its leading `v`. See [Versioning](docs/VERSIONING.md) for SemVer rules and the release process, and the [release automation guide](docs/maintainers/release-automation.md) for the workflow implementation and operational details.

Routine feature and bug-fix PRs must not increment the version. A PR that changes the manifest is accepted by the version-policy check only when it is the owner-created `automation/release-version` proposal.

## Changes to this policy

Changes to this file, `.github/CODEOWNERS`, release workflows, or release-critical scripts require designated Release Manager Code Owner approval. The repository owner retains the final merge decision.
