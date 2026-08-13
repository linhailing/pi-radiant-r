# Pi Radiant R

A polished dark theme for [Pi](https://pi.dev), paired with an optional R-inspired header extension.

## Included

- **`radiant-r` theme** — cyan-blue accents, balanced dark surfaces, accessible status colors, Markdown colors, diffs, syntax highlighting, and thinking-level indicators.
- **Radiant R header** — an R logo, Pi version, active model, thinking level, and current working directory.
- Responsive layout — side-by-side on wide terminals and stacked on narrow terminals.
- Global configuration with optional trusted-project overrides.

## Install

From npm:

```bash
pi install npm:pi-radiant-r
```

Or directly from GitHub:

```bash
pi install git:github.com/linhailing/pi-radiant-r
```

Restart Pi or run:

```text
/reload
```

Select **`radiant-r`** through `/settings`.

## Header commands

```text
/radiant-r-text My Header
/radiant-r-text --project Project Header
/radiant-r-reload
/radiant-r-config
/radiant-r-default
```

`/radiant-r-text` saves the default globally. Add `--project` to create an override for the current trusted project.

Configuration files:

- Global: `~/.pi/agent/radiant-r.json`
- Project override: `<project>/.pi/radiant-r.json`

A project override takes precedence over global configuration. Supported fields are:

```json
{
  "text": "R",
  "subtitle": "Ready to build",
  "color": "accent",
  "align": "center",
  "border": true,
  "showVersion": true,
  "showModel": true,
  "showThinking": true,
  "showCwd": true,
  "sideBySide": true
}
```

Allowed `color` values: `accent`, `text`, `muted`, `dim`, `success`, and `warning`.

Allowed `align` values: `left`, `center`, and `right`.

## Use only the theme

Run `pi config`, disable `radiant-r-header.ts`, and leave the `radiant-r` theme enabled. Package resources can be enabled or disabled independently.

## Local development

From this repository:

```bash
pi -e .
```

To inspect the npm package before publishing:

```bash
npm pack --dry-run
```

## Publish

Repository: [github.com/linhailing/pi-radiant-r](https://github.com/linhailing/pi-radiant-r)

1. Update `version` in `package.json`.
2. Authenticate with `npm login`.
3. Publish with `npm publish`.

The `pi-package` keyword and `pi.themes` manifest entry make the package discoverable by the Pi package gallery and its theme filter after npm indexing.

## License

MIT
