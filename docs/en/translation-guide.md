# Translation guide

The project is structured to support additional documentation languages without fragmenting technical truth or creating pages that silently become outdated.

## Source language

**English is the authoritative documentation language.**

The English pages define the current supported behavior, configuration, security model, and developer workflow. Translations should be based on the current English source, not on older translated pages.

## Folder convention

Store documentation translations in a two-letter language folder:

```text
docs/
├── README.md
├── en/
│   ├── index.md
│   ├── installation.md
│   ├── configuration.md
│   └── ...
├── es/
│   ├── index.md
│   ├── installation.md
│   └── ...
└── fr/
    ├── index.md
    └── ...
```

Use the appropriate language code (for example, `es` for Spanish and `fr` for French). Add a language to the documentation index only when its pages are sufficiently complete to be useful.

## Translation principles

- Preserve the meaning, warnings, and limitations of the English source.
- Do not translate code, file paths, API routes, configuration keys, JSON fields, command names, or literal values.
- Keep product names such as Home Assistant and Frigate unchanged.
- Use consistent translations for recurring technical terms.
- Preserve Markdown heading structure and working relative links.
- Keep tables, code blocks, examples, and warning callouts equivalent to the English page.
- Do not add claims about compatibility, production readiness, or tested behavior that are absent from the English source.
- Do not publish placeholder pages or label an incomplete machine translation as a complete translation.

## Translation status

A language should be listed as available only when the essential user-facing pages have been translated and reviewed:

1. Overview and project status.
2. Installation.
3. Configuration and networking.
4. User guide.
5. Troubleshooting.
6. Security and privacy.

Developer pages may be translated afterward. Until a translation is reviewed, link to the English source and make its status clear.

## Keeping translations current

When an English page changes:

1. Update the English page first.
2. Identify which translated pages are affected.
3. Update those translations in the same pull request when practical, or open a follow-up issue.
4. Review technical values, links, warnings, and examples against the English source.
5. Update the translation status in `docs/README.md`.

A translation must never remain presented as current if it no longer matches important security or configuration behavior in English.

## Home Assistant UI translations

Documentation translation is separate from Home Assistant UI translation. The integration's config-flow strings live in `strings.json` and `translations/`. When changing user-visible config-flow labels or messages, keep the source strings and supported translation files synchronized according to Home Assistant's integration conventions.
