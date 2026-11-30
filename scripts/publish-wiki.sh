#!/usr/bin/env bash
set -euo pipefail

# Publish the reviewed Markdown manual to the repository's separate GitHub Wiki.
# Run from any directory inside a clone of this repository after the wiki has
# been initialized once (create its first page in GitHub's Wiki tab).

REPO_ROOT="$(git rev-parse --show-toplevel)"
WIKI_URL="https://github.com/TulkasLord/frigate-recording-downloader.wiki.git"
WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT

git clone "$WIKI_URL" "$WORK_DIR/wiki"

python3 - "$REPO_ROOT" "$WORK_DIR/wiki" <<'PY'
from pathlib import Path
import re
import sys

repo = Path(sys.argv[1])
wiki = Path(sys.argv[2])
source = repo / "docs" / "en"

pages = {
    "index.md": "Home.md",
    "installation.md": "Installation.md",
    "configuration.md": "Configuration.md",
    "user-guide.md": "User-Guide.md",
    "troubleshooting.md": "Troubleshooting.md",
    "security.md": "Security-and-Privacy.md",
    "architecture.md": "Architecture.md",
    "api-reference.md": "API-Reference.md",
    "development.md": "Development.md",
    "testing.md": "Testing-and-Validation.md",
    "translation-guide.md": "Translation-Guide.md",
}

# GitHub Wiki pages use page names rather than repository-relative .md paths.
link_map = {
    "index.md": "Home",
    "installation.md": "Installation",
    "configuration.md": "Configuration",
    "user-guide.md": "User-Guide",
    "troubleshooting.md": "Troubleshooting",
    "security.md": "Security-and-Privacy",
    "architecture.md": "Architecture",
    "api-reference.md": "API-Reference",
    "development.md": "Development",
    "testing.md": "Testing-and-Validation",
    "translation-guide.md": "Translation-Guide",
    "../VERSIONING.md": "Versioning",
    "../../CONTRIBUTING.md": "Contributing",
}

for source_name, target_name in pages.items():
    text = (source / source_name).read_text(encoding="utf-8")

    def replace_link(match):
        label, destination = match.group(1), match.group(2)
        clean = destination.split("#", 1)[0]
        anchor = "#" + destination.split("#", 1)[1] if "#" in destination else ""
        mapped = link_map.get(clean)
        if mapped:
            return f"[{label}]({mapped}{anchor})"
        return match.group(0)

    text = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", replace_link, text)
    (wiki / target_name).write_text(text.rstrip() + "\n", encoding="utf-8")

# Keep repository-wide maintainer guidance available from the Wiki as well.
for source_path, target_name in [
    (repo / "docs" / "VERSIONING.md", "Versioning.md"),
    (repo / "CONTRIBUTING.md", "Contributing.md"),
]:
    if source_path.exists():
        (wiki / target_name).write_text(source_path.read_text(encoding="utf-8"), encoding="utf-8")

(wiki / "_Sidebar.md").write_text(
    "* [Home](Home)\n"
    "* **For users**\n"
    "  * [Installation](Installation)\n"
    "  * [Configuration and networking](Configuration)\n"
    "  * [User guide](User-Guide)\n"
    "  * [Troubleshooting](Troubleshooting)\n"
    "  * [Security and privacy](Security-and-Privacy)\n"
    "* **For maintainers**\n"
    "  * [Architecture](Architecture)\n"
    "  * [API reference](API-Reference)\n"
    "  * [Development](Development)\n"
    "  * [Testing and validation](Testing-and-Validation)\n"
    "  * [Translations](Translation-Guide)\n"
    "  * [Versioning](Versioning)\n"
    "  * [Contributing](Contributing)\n",
    encoding="utf-8",
)

(wiki / "_Footer.md").write_text(
    "Frigate Recording Downloader · "
    "[Source repository](https://github.com/TulkasLord/frigate-recording-downloader) · "
    "[Report an issue](https://github.com/TulkasLord/frigate-recording-downloader/issues)\n",
    encoding="utf-8",
)
PY

cd "$WORK_DIR/wiki"
git add .
if git diff --cached --quiet; then
  echo "GitHub Wiki is already up to date."
  exit 0
fi

git commit -m "docs: publish Frigate Recording Downloader manual"
git push origin HEAD
echo "GitHub Wiki published successfully."
