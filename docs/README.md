# Documentation

Welcome to the **Frigate Recording Downloader** documentation.

This documentation is maintained in the repository so that changes can be reviewed alongside code and releases.

## Languages

- **[English](en/index.md)** — authoritative documentation.
- Spanish and other translations may be added under language-specific folders (for example, `es/` and `fr/`) when a complete, maintained translation is available.

English is the source of truth for product behavior, configuration, security, and technical details. Translations should follow the [translation guide](en/translation-guide.md). Do not create empty or machine-generated placeholder pages and present them as maintained translations.

## Documentation for users

- [Overview and project status](en/index.md)
- [Installation](en/installation.md)
- [Configuration and networking](en/configuration.md)
- [Using the downloader](en/user-guide.md)
- [Troubleshooting](en/troubleshooting.md)
- [Security and privacy](en/security.md)

## Documentation for maintainers

- [Architecture](en/architecture.md)
- [Backend API reference](en/api-reference.md)
- [Development guide](en/development.md)
- [Testing and validation](en/testing.md)
- [Translation guide](en/translation-guide.md)
- [Contributing](../CONTRIBUTING.md)
- [Versioning and releases](VERSIONING.md)

## Documentation policy

Documentation must describe the behavior of the code in the current branch or release. Clearly distinguish implemented behavior from behavior that has only been manually verified, and from compatibility that remains untested. When a feature or configuration changes, update the relevant documentation in the same pull request.

For a released version, use the source tag corresponding to that release when checking version-specific behavior.
