# Documentation

Welcome to the **Frigate Recording Downloader** documentation.

This `docs/` directory is the **canonical, version-controlled source** for the project's detailed documentation. Keep these Markdown files in the repository and update them alongside code changes so documentation can be reviewed in pull requests and remains tied to the relevant project history.

The [GitHub Wiki](https://github.com/TulkasLord/frigate-recording-downloader/wiki) is the reader-facing published copy of this documentation. Keep the Wiki pages synchronized with the corresponding files in this directory. Do not treat Wiki edits as the source of truth; changes to documentation should be made here first and then reflected in the Wiki.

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

Documentation must describe the behavior of the code in the current branch or release. Clearly distinguish implemented behavior from behavior that has only been manually verified, and from compatibility that remains untested. When a feature or configuration changes, update the relevant documentation in the same pull request, then synchronize the corresponding GitHub Wiki page.

For a released version, use the source tag corresponding to that release when checking version-specific behavior.
