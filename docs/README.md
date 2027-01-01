# Documentation

Welcome to the **Frigate Recording Downloader** documentation.

The `docs/` directory is the canonical, version-controlled source for project documentation. Update the relevant Markdown files in the same pull request as a behavior, configuration, workflow, or policy change. The GitHub Wiki and project website are publication surfaces; this repository remains the source of truth.

## Documentation map

### User documentation

The English user manual is maintained under [`docs/en/`](en/index.md):

- [Project overview and status](en/index.md)
- [Installation](en/installation.md)
- [Configuration and networking](en/configuration.md)
- [User guide](en/user-guide.md)
- [Troubleshooting](en/troubleshooting.md)
- [Security and privacy](en/security.md)

### Developer and maintainer documentation

- [Developer setup and workflow](en/development.md)
- [Testing and validation](en/testing.md)
- [Architecture](en/architecture.md)
- [Backend API reference](en/api-reference.md)
- [Translation guide](en/translation-guide.md)
- [Maintainer documentation index](maintainers/README.md)
- [Release automation guide](maintainers/release-automation.md)
- [Versioning policy and release procedure](VERSIONING.md)
- [Project governance](../GOVERNANCE.md)
- [Contribution guide](../CONTRIBUTING.md)

## Which document should I read?

| If you need to... | Start here |
| --- | --- |
| Install or configure the integration | [User documentation](en/index.md) |
| Understand the codebase | [Architecture](en/architecture.md) |
| Run tests or validate a change | [Testing and validation](en/testing.md) |
| Submit a code or documentation change | [Contributing](../CONTRIBUTING.md) |
| Understand who reviews and authorizes releases | [Governance](../GOVERNANCE.md) |
| Prepare or publish a release | [Versioning](VERSIONING.md) |
| Understand every release workflow, test, setting, and adaptation point | [Release automation guide](maintainers/release-automation.md) |

## Languages

English is the authoritative source for product behavior, configuration, security, and technical details. Spanish and other translations may be added under language-specific folders only when a complete, maintained translation is available.

Translations should follow the [translation guide](en/translation-guide.md). Do not create empty or machine-generated placeholder pages and present them as maintained translations.

## Documentation policy

Documentation must describe behavior in the current branch or release. Clearly distinguish implemented behavior, behavior verified manually, and compatibility that remains untested.

When a feature, configuration option, test, workflow, or release control changes, update the relevant documentation in the same PR. Then synchronize any published Wiki or website copy that is maintained separately.

For version-specific behavior, use the source tag corresponding to that release.
