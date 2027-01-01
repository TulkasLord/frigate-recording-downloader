# Maintainer documentation

This section documents the repository's engineering workflow and the controls used to maintain and release the project.

## Start here

- [Release automation: design, setup, tests, and adaptation guide](release-automation.md) — the full explanation of the GitHub Actions release process, why it is designed this way, what each check verifies, how to operate it, and how another repository can adapt it.
- [Versioning policy](../VERSIONING.md) — the project's SemVer rules and short release procedure.
- [Project governance](../../GOVERNANCE.md) — who can review, authorize, and merge changes.
- [Contributor guide](../../CONTRIBUTING.md) — local development, validation, and pull-request expectations.
- [Testing and validation](../en/testing.md) — what the application's tests cover and what they do not prove.

## Documentation ownership

The repository is the source of truth. Update these files through pull requests when workflows, scripts, repository settings, or release policy change. Do not document a setting as enabled until it has been checked in GitHub.

The release automation guide is deliberately more detailed than the versioning policy: the policy tells maintainers what to do; the guide explains how the automation works and how to reproduce the pattern elsewhere.
