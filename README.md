# design-system (`@kmd-labs/design-system`)

Unified design system (canonical Light Theme default with opt-in Midnight dark theme), Angular UI primitives, and zero-friction app scaffolder CLI for **KMD (`kmd-labs`)** interactive visualizations.

---

## 1. Scaffold a New KMD Angular Visualization App

Run directly from GitHub with `npx` (it will interactively prompt you for the project name and display title):

```bash
npx github:kmd-labs/design-system
```

Or pass your project name and optional flags directly:

```bash
npx github:kmd-labs/design-system <your-app-name> [--description "..."] [--private|--public] [--globe] [--docker] [--agent claude|antigravity|opencode|none] [--yes] [--no-github]
```

Running the bare command (or passing `--yes` without feature flags) scaffolds a **barebones** visualization app with a **private** GitHub repository by default. In interactive mode, the CLI also asks for an optional description, repository visibility, and whether to include the optional extras below:

| Flag | Default | Description |
| :--- | :--- | :--- |
| `--description`, `-d` | `""` | Optional short description used in HTML SEO meta tags and the generated `src/assets/og-image.png` card. |
| `--private` | `true` | Creates the GitHub repository as **private** and skips GitHub Pages enablement. `.github/workflows/deploy.yml` is still included and will automatically start deploying once the repo is made public. |
| `--public` | `false` | Creates the GitHub repository as **public** and enables GitHub Pages (`GitHub Actions`) immediately. |
| `--globe` | `false` | Adds `three` / `@types/three` and scaffolds a fullscreen `GlobeComponent` (`OrbitControls` with 1:1 cursor tracking and live theme reactivity) inside `.stage`. |
| `--docker` | `false` | Adds a multi-stage production `Dockerfile` (Nginx SPA), `nginx.conf`, `.dockerignore`, and `.devcontainer/` configuration pre-installing GitHub CLI (`gh`) and an AI coding agent with its plugins (see [AI coding agents](#ai-coding-agents)). |
| `--agent` | `claude` | AI coding agent pre-installed in `.devcontainer/` with `--docker`: `claude`, `antigravity`, `opencode` or `none`. Asked interactively when `--docker` is chosen. `--no-claude` still works as a shorthand for `--agent none`. |
| `--yes`, `-y` | `false` | Skips interactive prompts and accepts defaults. |
| `--no-github` | `false` | Skips automatic GitHub repository creation and Pages setup. |

### AI coding agents

With `--docker`, the Dev Container installs one AI coding agent plus the same plugins for each, through that agent's own plugin system (so the plugins' hooks and commands come along, not just their skills). Agent definitions live in [`cli/templates/agents.mjs`](./cli/templates/agents.mjs).

| Agent | `--agent` | Installed with |
| :--- | :--- | :--- |
| Claude Code (default) | `claude` | `ponytail`, `modern-web-guidance`, and `code-review` from `claude-plugins-official` |
| Antigravity CLI (`agy`) | `antigravity` | `ponytail`, `modern-web-guidance` |
| OpenCode | `opencode` | `ponytail` (plugin); `modern-web-guidance` copied into `~/.config/opencode/skills/` because it ships no OpenCode plugin |

To switch an existing app, change `build.args.AI_AGENT` in `.devcontainer/devcontainer.json` and rebuild the container (the Dockerfile covers every agent); the agent's sign-in volume is listed under `mounts`. A plugin update reaches an existing container only after the agent's volume is removed, because the volume keeps the plugins installed when it was first created.

To install the plugins outside the Dev Container, by hand:

```bash
# Claude Code (send each /plugin command as a separate prompt)
/plugin marketplace add DietrichGebert/ponytail
/plugin install ponytail@ponytail
/plugin marketplace add GoogleChrome/modern-web-guidance
/plugin install modern-web-guidance@googlechrome

# Antigravity CLI
agy plugin install https://github.com/DietrichGebert/ponytail
agy plugin install https://github.com/GoogleChrome/modern-web-guidance

# OpenCode
opencode plugin add @dietrichgebert/ponytail
```

Third-party plugins:
- [`DietrichGebert/ponytail`](https://github.com/DietrichGebert/ponytail) — MIT License
- [`GoogleChrome/modern-web-guidance`](https://github.com/GoogleChrome/modern-web-guidance) — Apache-2.0 License

The Dev Container is named after the app. Use the same name for the production image and container, so they are easy to find and prune:

```bash
docker build -t <app-name> .
docker run --name <app-name> -p 8080:80 <app-name>
```

> **Docker note:** Scaffolded apps consume `src/design-system` as a Git submodule, so `git clone --recurse-submodules <repo-url>` (or `git submodule update --init --recursive`) is required before running `docker build`.

### What the CLI Scaffolder Generates:
- **Angular 21 Standalone Application** pre-wired with the KMD single Light Theme (`_variables.scss` + `_base.scss`).
- **Git Submodule (`src/design-system`)** linked to `https://github.com/kmd-labs/design-system.git` with TypeScript path alias `@kmd/design-system/*` and SCSS `includePaths`.
- **Shared brand assets:** the official KMD logotype plus the accent-orange circle favicon (`assets/favicon.svg` / `.ico`).
- **Canonical KMD HUD Layout:**
  - **Top-Left:** `KMD | <App Name>` logotype pill + compact language selector (`EN` / `PL` / `ES`) initialized from `localStorage` and `navigator.languages`.
  - **Top-Right:** Visualization view/mode switcher dropdown.
  - **Bottom Dock:** Interactive timeline slider (`app-timeline-slider`), play/pause controls, and searchable Glossary popup trigger (`PopupService`).
- **Agent Guidelines:** Includes `AGENTS.md` and `CLAUDE.md` (imports `@AGENTS.md`) at the repository root. In Claude Code, the main session runs on Opus (`.claude/settings.json`) and delegates implementation to a Sonnet `worker` subagent (`.claude/agents/worker.md`).
- **Automated Submodule Sync Action (`.github/workflows/sync-design-system.yml`):** Automatically pulls the latest `kmd-labs/design-system` commits on push webhook (`repository_dispatch`) and every 6 hours (`0 */6 * * *`), triggering a fresh build and deployment.

---

## 2. Consuming as a Git Submodule in Existing Apps

```bash
git submodule add -b main https://github.com/kmd-labs/design-system.git src/design-system
```

In `angular.json`:
```json
"stylePreprocessorOptions": {
  "includePaths": ["src", "src/design-system"]
}
```

In `tsconfig.json`:
```json
"paths": {
  "@kmd/design-system": ["./src/design-system/index.ts"],
  "@kmd/design-system/*": ["./src/design-system/*"]
}
```
