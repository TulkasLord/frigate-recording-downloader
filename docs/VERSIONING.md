# Versioning

This project follows [Semantic Versioning 2.0.0 (SemVer)](https://semver.org/).

SemVer gives users and maintainers a predictable way to understand the impact of an update from its version number.

## Version format

A stable release uses three numbers:

```text
MAJOR.MINOR.PATCH
```

For example, `1.4.2` means:

- **1 — MAJOR:** incompatible changes that may require user action or configuration changes.
- **4 — MINOR:** new functionality that remains compatible with the existing public behavior.
- **2 — PATCH:** backward-compatible bug fixes and small corrections.

### When each number changes

| Change | Version example | When to use it |
| --- | --- | --- |
| Patch | `1.2.3` → `1.2.4` | Bug fixes, security fixes, and compatible corrections. |
| Minor | `1.2.3` → `1.3.0` | New backward-compatible features or functionality. |
| Major | `1.2.3` → `2.0.0` | Breaking changes that are not backward-compatible. |

The first stable release is expected to be `1.0.0`.

## What does 0.x mean?

Before version `1.0.0`, the project is in its initial development phase. The public behavior and configuration may change as the integration matures.

For example:

- `0.1.0` — an early development release.
- `0.2.0` — a later development release with additional compatible functionality.
- `0.2.1` — a bug-fix update to that development line.

During the `0.x` phase, minor-version updates may include changes that would normally require a major-version increase after `1.0.0`.

## Development, beta, and release-candidate versions

A version may include a prerelease identifier after a hyphen. These versions are for testing before the corresponding final release:

| Version | Meaning |
| --- | --- |
| `0.2.0-dev.1` | First development build for the upcoming `0.2.0` release. |
| `0.2.0-dev.2` | A later development build. |
| `0.2.0-beta.1` | First beta build for broader testing. |
| `0.2.0-rc.1` | First release candidate; potentially ready to become the final release. |
| `0.2.0` | Final stable release. |

Prerelease versions have lower version precedence than the final version. For example:

```text
0.2.0-dev.1 < 0.2.0-beta.1 < 0.2.0-rc.1 < 0.2.0
```

A new development or beta build should receive a new prerelease number rather than reusing an existing version.

## Automated stable release process

A stable release is prepared only when the repository owner authorizes it.

1. Release Managers review the changes and recommend PATCH, MINOR, or MAJOR, with a proposed release summary.
2. The owner starts **Actions → Prepare release** and selects the approved release type.
3. GitHub pauses the workflow at the protected `release-authorization` Environment. Only the owner is configured as its required reviewer.
4. After owner approval, the workflow reads the latest stable `vMAJOR.MINOR.PATCH` tag and confirms that it matches the current manifest version.
5. The workflow calculates the next SemVer version and opens or updates a PR that changes only `custom_components/frigate_recording_downloader/manifest.json`.
6. CI runs on that PR. The owner reviews the version change and merges it when satisfied.
7. When the manifest-only change reaches `main`, GitHub Actions creates the matching `vMAJOR.MINOR.PATCH` tag on that exact pushed commit. It refuses to overwrite an existing tag or create a non-increasing version.
8. The owner drafts and publishes the GitHub Release using the tag that automation already created.

Merging ordinary feature or bug-fix PRs does not change the version. Preparing a release does not itself publish a GitHub Release. The version in the manifest must match the Git tag without its leading `v`.

## Why this project uses SemVer

SemVer is a widely recognized convention used across software projects. It avoids a custom numbering scheme and makes it easier for users, developers, Home Assistant tooling, and release automation to interpret versions consistently.

For the complete specification, see [Semantic Versioning 2.0.0](https://semver.org/).
