# Publishing the GitHub Wiki

The Markdown manual in `docs/en/` is the source of truth and is reviewed with the application code. The GitHub Wiki is its reader-friendly published copy.

## One-time setup

GitHub does not expose a supported REST API for creating Wiki pages. The Wiki repository is initialized when its first page is created.

1. Open the repository's [Wiki tab](https://github.com/TulkasLord/frigate-recording-downloader/wiki).
2. If GitHub shows **Create the first page**, create a temporary page titled **Home** and save it. The publishing script will replace it with the reviewed Home page.
3. Clone or update the main repository and check out the branch containing this script.

## Publish or update the Wiki

From the root of the repository, run:

```bash
bash scripts/publish-wiki.sh
```

The script clones the separate `*.wiki.git` repository, publishes the English user and maintainer pages, creates a navigation sidebar and footer, and pushes the update. It requires Git access to the repository and a configured Git identity.

Run it again after changing the source documentation to refresh the published Wiki. Review the resulting Wiki pages after publication.

## Source and publication policy

- Edit and review documentation in `docs/en/`, `docs/VERSIONING.md`, and `CONTRIBUTING.md` in the main repository.
- Treat English as authoritative. Do not hand-edit the published Wiki as the only copy of a documentation change.
- Publish the Wiki after the documentation changes are merged to `main`.
- Add translations only when they are complete and maintained; see the [translation guide](en/translation-guide.md).
