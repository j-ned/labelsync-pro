# LabelSync Pro

[![CI](https://github.com/j-ned/labelsync-pro/actions/workflows/ci.yml/badge.svg)](https://github.com/j-ned/labelsync-pro/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![npm](https://img.shields.io/npm/v/labelsync-pro)](https://www.npmjs.com/package/labelsync-pro)

[English](#english-version) | [Français](#version-française)

![LabelSync Pro previewing the changes on a repository](screenshot/terminal.png)

---

# English version

## Description

LabelSync Pro applies the same set of labels to your GitHub repositories. You write your labels in a JSON file, and the tool applies them to the current repository, to all of your repositories, or to the repositories of an organization.

It comes in two forms:

- a GitHub Action, used in a workflow;
- a command you can run from your terminal.

## Why LabelSync Pro

- **One config for every repository.** Most label tools sync the repository the workflow runs in. LabelSync Pro also goes through all your repositories, or those of an organization, from a single scheduled workflow.
- **Renames instead of delete and create.** Declare the old names in `aliases`: `bug` becomes `🐛 Fix` in place, and every issue and pull request keeps its label.
- **Safe by default.** The CLI only previews until you pass `--apply`, labels missing from the config are kept unless you turn on `prune`, and a repository already up to date costs one API call.
- **Drift check for CI.** `fail-on-drift` / `--check` fails when someone edits labels by hand, without writing anything.
- **Start from what you have.** `export` turns the labels of an existing repository into a config, and `extends` lets you build on a preset or a shared file.
- **Nothing to install or audit.** No runtime dependencies and no build step: what you read in `src/` is what runs.

## Features

- Only labels that differ are changed. A repository that is already up to date costs a single API call.
- Old names of a label go in `aliases`. If a repository still has `bug`, it is renamed to `🐛 Fix` instead of being deleted and created again, so issues keep it.
- Labels that are not in the config are kept unless you turn on `prune`.
- `dry-run` shows the planned changes without applying them.
- `fail-on-drift` (or `--check` in the terminal) fails when a repository no longer matches the config, without changing it.
- A config can `extends` a preset or a shared file and only declare what differs.
- `export` writes the config for you from the labels a repository already has.
- Archived repositories, forks, repositories you can't write to and repositories with the `no-labelsync` topic are skipped.
- A summary is added to the job: one row per repository and the list of changes.
- If one repository fails, the others are still processed.
- No dependencies and no build step: the code runs as is on Node.js 24.

## Quick start

To sync the labels of the repository the workflow runs in.

1. Create `.github/labels.json`:

```json
{
  "$schema": "https://raw.githubusercontent.com/j-ned/labelsync-pro/master/schema/labels.schema.json",
  "labels": [
    { "name": "🐛 Fix", "color": "dc3545", "description": "Something isn't working", "aliases": ["bug"] },
    { "name": "✨ Feature", "color": "198754", "description": "New feature or request", "aliases": ["enhancement"] },
    { "name": "📖 Docs", "color": "17a2b8", "description": "Documentation", "aliases": ["documentation"] }
  ]
}
```

The `$schema` line gives you autocompletion and error checking in VS Code or WebStorm.

2. Add a workflow, for example `.github/workflows/labels.yml`:

```yaml
name: Sync labels
on:
  push:
    branches: [main]
    paths: [.github/labels.json]
  workflow_dispatch:

permissions:
  issues: write

jobs:
  labels:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: j-ned/labelsync-pro@v2
```

The `GITHUB_TOKEN` provided by GitHub is enough for the current repository.

## Example: what a sync does

A repository created with GitHub's default labels:

| Before | Color | Description |
|---|---|---|
| `bug` | `#d73a4a` | Something isn't working |
| `enhancement` | `#a2eeef` | New feature or request |
| `documentation` | `#0075ca` | Improvements or additions to documentation |
| `question` | `#d876e3` | Further information is requested |

The config, in `.github/labels.json`:

```json
{
  "labels": [
    { "name": "🐛 Fix", "color": "dc3545", "description": "Something isn't working", "aliases": ["bug"] },
    { "name": "✨ Feature", "color": "198754", "description": "New feature or request", "aliases": ["enhancement"] },
    { "name": "📖 Docs", "color": "17a2b8", "description": "Documentation", "aliases": ["documentation"] },
    { "name": "🚑 Hotfix", "color": "b22222", "description": "Urgent production fix" }
  ]
}
```

**1. Preview.** Nothing is written without `--apply`. `bug`, `enhancement` and `documentation` are found through their aliases and renamed; only what differs is listed (`bug` and `enhancement` keep their description, so it isn't touched):

```text
$ npx labelsync-pro --repo me/my-app --config .github/labels.json
4 labels, 1 repository (dry run)

🏷️ me/my-app
[dry-run] ~ rename  "bug" to "🐛 Fix", color #dc3545
[dry-run] ~ rename  "enhancement" to "✨ Feature", color #198754
[dry-run] ~ rename  "documentation" to "📖 Docs", color #17a2b8, description
[dry-run] + create  "🚑 Hotfix" #b22222
1 label(s) not in the config kept (prune is off): question

1 repository, 4 change(s) planned, 0 failed
Dry run: nothing was written. Re-run with --apply to apply.
```

**2. Apply.** The same plan, written to GitHub:

```text
$ npx labelsync-pro --repo me/my-app --config .github/labels.json --apply
4 labels, 1 repository

🏷️ me/my-app
~ rename  "bug" to "🐛 Fix", color #dc3545
~ rename  "enhancement" to "✨ Feature", color #198754
~ rename  "documentation" to "📖 Docs", color #17a2b8, description
+ create  "🚑 Hotfix" #b22222
1 label(s) not in the config kept (prune is off): question

1 repository, 4 change(s), 0 failed
```

**3. Check.** A second run finds nothing to do. In CI, `--check` (or `fail-on-drift: true`) exits with code 2 as soon as a label drifts:

```text
$ npx labelsync-pro --repo me/my-app --config .github/labels.json --check
4 labels, 1 repository (dry run)

🏷️ me/my-app
already in sync (4 labels)
1 label(s) not in the config kept (prune is off): question

1 repository, 0 change(s) planned, 0 failed
```

Result on the repository:

| After | Color | Description | |
|---|---|---|---|
| `🐛 Fix` | `#dc3545` | Something isn't working | renamed from `bug`, issues keep it |
| `✨ Feature` | `#198754` | New feature or request | renamed from `enhancement` |
| `📖 Docs` | `#17a2b8` | Documentation | renamed from `documentation` |
| `🚑 Hotfix` | `#b22222` | Urgent production fix | created |
| `question` | `#d876e3` | Further information is requested | kept, `prune` is off |

With `prune: true` (or `--prune`), `question` would be deleted as well.

## Sync all your repositories

Keep one repository that holds your config and runs the sync on a schedule. It needs a token with access to your other repositories:

1. Create a [fine-grained personal access token](https://github.com/settings/personal-access-tokens/new) with **Repository access: All repositories** and the **Metadata: Read** and **Issues: Read and write** permissions.
2. Add it as a repository secret, for example `LABELSYNC_TOKEN`.
3. Add the workflow:

```yaml
name: Sync labels everywhere
on:
  schedule:
    - cron: "0 6 * * *"
  workflow_dispatch:

permissions:
  contents: read

jobs:
  labels:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: j-ned/labelsync-pro@v2
        with:
          token: ${{ secrets.LABELSYNC_TOKEN }}
          scope: all              # or latest for the most recently created repository
          # owner: my-org         # for an organization
          exclude: |
            me/repo-to-skip
```

Run it once with `dry-run: true` and check the job summary before letting it change anything.

## From the terminal

You need Node.js 22 or later, and to be logged in with `gh auth login` (or have a `GITHUB_TOKEN`).

```bash
# Preview: nothing is changed without --apply
npx labelsync-pro --repo me/my-app \
  --config https://raw.githubusercontent.com/j-ned/labelsync-pro/master/presets/emoji-en.json

# Apply to all your repositories
npx labelsync-pro --scope all --config .github/labels.json --apply

# Check a config file
npx labelsync-pro validate .github/labels.json

# Start from the labels a repository already has
npx labelsync-pro export --repo me/my-app > .github/labels.json

# Fail (exit code 2) if a repository no longer matches the config
npx labelsync-pro --check --scope all --config .github/labels.json

# Report as JSON on stdout, for scripts
npx labelsync-pro --json --repo me/my-app > report.json
```

In a terminal with 24-bit colors, each line starts with the color the label will get. `NO_COLOR` and `FORCE_COLOR` are respected.

`--help` lists every option.

## Configuration

```jsonc
{
  "$schema": "https://raw.githubusercontent.com/j-ned/labelsync-pro/master/schema/labels.schema.json",
  "extends": "./base.json",           // optional, a config to start from (path, URL, or a list)
  "labels": [
    {
      "name": "🐛 Fix",               // required, 50 characters max
      "color": "dc3545",              // required, with or without #
      "description": "Bug fix",       // optional, 100 characters max
      "aliases": ["bug", "type: bug"] // optional, old names to rename
    }
  ],
  "exclude": ["me/old-repo"]          // optional, repositories never changed
}
```

- Names are compared without case, like GitHub does.
- The old format (a plain array of labels) still works.
- The config is checked before any API call, and all errors are shown at once.
- `config` also accepts an https URL, so several repositories can share the same file.

### Presets

Two sets of 29 labels are included. They contain aliases that convert the labels GitHub creates by default (`bug`, `enhancement`, `documentation`).

| Preset | `config` value |
|---|---|
| [`presets/emoji-en.json`](presets/emoji-en.json) | `https://raw.githubusercontent.com/j-ned/labelsync-pro/master/presets/emoji-en.json` |
| [`presets/emoji-fr.json`](presets/emoji-fr.json) | `https://raw.githubusercontent.com/j-ned/labelsync-pro/master/presets/emoji-fr.json` |

![Labels of the French preset on GitHub](screenshot/label_1.png)

### Extending a config

`extends` takes a path, an https URL, or a list of them. Your config then only holds what differs from the preset:

```json
{
  "extends": "https://raw.githubusercontent.com/j-ned/labelsync-pro/master/presets/emoji-en.json",
  "labels": [
    { "name": "🔐 Security", "color": "000000", "description": "Security fix" },
    { "name": "bug", "color": "d73a4a", "description": "Something isn't working" }
  ]
}
```

- A label with the same name as an inherited one replaces it. Here `🔐 Security` takes the place of the preset's.
- A name you declare is never renamed by an inherited alias. Here `bug` stays `bug`, although the preset renames it to `🐛 Fix`.
- `exclude` lists are added together. `labels` can be left out if you only extend.
- A relative path is read next to the file that names it. A config downloaded from a URL can only extend other URLs.

## Check for drift

To be warned when someone edits labels by hand, run the action with `fail-on-drift`. Nothing is written, and the step fails if a repository differs from the config:

```yaml
      - uses: j-ned/labelsync-pro@v2
        with:
          fail-on-drift: true
```

## Inputs and outputs

| Input | Default | Description |
|---|---|---|
| `token` | `${{ github.token }}` | Token used for the API. A PAT is needed for `scope: all` or `latest`. |
| `config` | `.github/labels.json` | Path in the repository, or https URL. |
| `scope` | `current` | `current`, `all` (every non-archived repository of `owner`) or `latest` (the most recently created). |
| `repositories` | | List of `owner/name` repositories, separated by commas or new lines. Replaces `scope`. |
| `owner` | token owner | User or organization to go through with `all` or `latest`. |
| `exclude` | | Repositories never changed, added to the config's `exclude`. |
| `skip-topic` | `no-labelsync` | Repositories with this topic are skipped. Leave empty to disable. |
| `include-forks` | `false` | Also sync forks. |
| `prune` | `false` | Delete labels that are not in the config. |
| `dry-run` | `false` | Show the changes without applying them. |
| `fail-on-drift` | `false` | Fail the step if a repository differs from the config. Nothing is written. |
| `concurrency` | `4` | Number of repositories processed in parallel. |

| Output | Description |
|---|---|
| `repositories` | Number of repositories processed. |
| `changes` | Number of changes applied, or planned in dry run. |
| `failed` | Number of repositories that failed. The step fails if this is not 0. |
| `report` | Full report as JSON. |

## About `prune`

Deleting a label removes it from every issue and pull request that had it. That is why `prune` is off by default. Before turning it on, add the labels your tools create to your config, for example `dependencies` for Dependabot, otherwise they will be created and deleted again on every run.

## Upgrading from v1

v1 was a reusable workflow. v2 is a regular action, used in a step after `actions/checkout`.

| v1 | v2 |
|---|---|
| `uses: j-ned/labelsync-pro/.github/workflows/manage-labels.yml@master` | `uses: j-ned/labelsync-pro@v2` |
| `mode` | `scope` |
| `dry_run` | `dry-run` |
| `labels_path` | `config` |
| `exclude_path` and `exclude.json` | `exclude` input, or `exclude` key in the config |
| unknown labels were always deleted | `prune: true` keeps that behavior |
| forks were synced | `include-forks: true` keeps that behavior |

Your existing `labels.json` works without changes.

## Contributing

- **Found a bug?** [Open a bug report](https://github.com/j-ned/labelsync-pro/issues/new?template=bug_report.yml) with the command or workflow you ran and its output.
- **Missing a feature?** [Open a feature request](https://github.com/j-ned/labelsync-pro/issues/new?template=feature_request.yml) and describe the problem it solves before the solution.
- **Want to send a fix?** Read [CONTRIBUTING.md](CONTRIBUTING.md): local setup, tests to run, and what a pull request needs.

Issues and pull requests can be written in English or French.

```bash
npm test            # run the tests
npm run validate    # check the presets
```

## License

[MIT](LICENSE)

---

# Version française

## Description

LabelSync Pro synchronise un même jeu de labels sur vos repositories GitHub. Vous décrivez vos labels dans un fichier JSON, et l'outil les applique au repository courant, à tous vos repositories ou à ceux d'une organisation.

Il existe sous deux formes :

- une GitHub Action, à utiliser dans un workflow ;
- une commande à lancer depuis votre terminal.

## Pourquoi LabelSync Pro

- **Une config pour tous vos repositories.** La plupart des outils de labels synchronisent le repository dans lequel tourne le workflow. LabelSync Pro parcourt aussi tous vos repositories, ou ceux d'une organisation, depuis un seul workflow planifié.
- **Des renommages plutôt que suppression puis création.** Déclarez les anciens noms dans `aliases` : `bug` devient `🐛 Fix` sur place, et chaque issue et pull request garde son label.
- **Prudent par défaut.** La CLI ne fait qu'un aperçu tant que vous ne passez pas `--apply`, les labels absents de la config sont conservés sauf si vous activez `prune`, et un repository déjà à jour ne coûte qu'un appel à l'API.
- **Détection d'écart en CI.** `fail-on-drift` / `--check` échoue quand quelqu'un modifie des labels à la main, sans rien écrire.
- **Partir de l'existant.** `export` transforme les labels d'un repository en config, et `extends` permet de s'appuyer sur un preset ou un fichier partagé.
- **Rien à installer ni à auditer.** Aucune dépendance et pas d'étape de build : ce que vous lisez dans `src/` est ce qui tourne.

## Fonctionnalités

- Seuls les labels qui diffèrent sont modifiés. Un repository déjà à jour ne coûte qu'un appel à l'API.
- Les anciens noms d'un label se déclarent dans `aliases`. Si un repository a encore `bug`, il est renommé en `🐛 Fix` au lieu d'être supprimé puis recréé, et les issues qui l'avaient le gardent.
- Les labels absents de la config sont conservés, sauf si vous activez `prune`.
- Le mode `dry-run` affiche les changements prévus sans rien modifier.
- `fail-on-drift` (ou `--check` dans le terminal) échoue quand un repository ne correspond plus à la config, sans le modifier.
- Une config peut étendre un preset ou un fichier partagé avec `extends` et ne déclarer que ce qui change.
- `export` écrit la config à votre place à partir des labels qu'un repository a déjà.
- Les repositories archivés, les forks, ceux sur lesquels vous n'avez pas les droits d'écriture et ceux qui ont le topic `no-labelsync` sont ignorés.
- Un résumé est ajouté au job : un tableau par repository et la liste des changements.
- Si un repository échoue, les autres sont quand même traités.
- Aucune dépendance et pas d'étape de build : le code tourne directement sur Node.js 24.

## Démarrage rapide

Pour synchroniser les labels du repository dans lequel tourne le workflow.

1. Créez `.github/labels.json` :

```json
{
  "$schema": "https://raw.githubusercontent.com/j-ned/labelsync-pro/master/schema/labels.schema.json",
  "labels": [
    { "name": "🐛 Fix", "color": "dc3545", "description": "Correction de bugs", "aliases": ["bug"] },
    { "name": "✨ Feature", "color": "198754", "description": "Nouvelle fonctionnalité", "aliases": ["enhancement"] },
    { "name": "📖 Docs", "color": "17a2b8", "description": "Documentation", "aliases": ["documentation"] }
  ]
}
```

La ligne `$schema` permet à VS Code ou WebStorm de proposer l'autocomplétion et de signaler les erreurs.

2. Ajoutez un workflow, par exemple `.github/workflows/labels.yml` :

```yaml
name: Sync labels
on:
  push:
    branches: [main]
    paths: [.github/labels.json]
  workflow_dispatch:

permissions:
  issues: write

jobs:
  labels:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: j-ned/labelsync-pro@v2
```

Le `GITHUB_TOKEN` fourni par GitHub suffit pour le repository courant.

## Exemple : ce que fait une synchronisation

Un repository créé avec les labels par défaut de GitHub :

| Avant | Couleur | Description |
|---|---|---|
| `bug` | `#d73a4a` | Something isn't working |
| `enhancement` | `#a2eeef` | New feature or request |
| `documentation` | `#0075ca` | Improvements or additions to documentation |
| `question` | `#d876e3` | Further information is requested |

La config, dans `.github/labels.json` :

```json
{
  "labels": [
    { "name": "🐛 Fix", "color": "dc3545", "description": "Something isn't working", "aliases": ["bug"] },
    { "name": "✨ Feature", "color": "198754", "description": "New feature or request", "aliases": ["enhancement"] },
    { "name": "📖 Docs", "color": "17a2b8", "description": "Documentation", "aliases": ["documentation"] },
    { "name": "🚑 Hotfix", "color": "b22222", "description": "Urgent production fix" }
  ]
}
```

**1. Aperçu.** Rien n'est écrit sans `--apply`. `bug`, `enhancement` et `documentation` sont retrouvés grâce à leurs alias et renommés ; seul ce qui diffère est listé (`bug` et `enhancement` gardent leur description, elle n'est donc pas modifiée) :

```text
$ npx labelsync-pro --repo me/my-app --config .github/labels.json
4 labels, 1 repository (dry run)

🏷️ me/my-app
[dry-run] ~ rename  "bug" to "🐛 Fix", color #dc3545
[dry-run] ~ rename  "enhancement" to "✨ Feature", color #198754
[dry-run] ~ rename  "documentation" to "📖 Docs", color #17a2b8, description
[dry-run] + create  "🚑 Hotfix" #b22222
1 label(s) not in the config kept (prune is off): question

1 repository, 4 change(s) planned, 0 failed
Dry run: nothing was written. Re-run with --apply to apply.
```

**2. Application.** Le même plan, écrit sur GitHub :

```text
$ npx labelsync-pro --repo me/my-app --config .github/labels.json --apply
4 labels, 1 repository

🏷️ me/my-app
~ rename  "bug" to "🐛 Fix", color #dc3545
~ rename  "enhancement" to "✨ Feature", color #198754
~ rename  "documentation" to "📖 Docs", color #17a2b8, description
+ create  "🚑 Hotfix" #b22222
1 label(s) not in the config kept (prune is off): question

1 repository, 4 change(s), 0 failed
```

**3. Vérification.** Un deuxième passage ne trouve plus rien à faire. En CI, `--check` (ou `fail-on-drift: true`) sort avec le code 2 dès qu'un label s'écarte de la config :

```text
$ npx labelsync-pro --repo me/my-app --config .github/labels.json --check
4 labels, 1 repository (dry run)

🏷️ me/my-app
already in sync (4 labels)
1 label(s) not in the config kept (prune is off): question

1 repository, 0 change(s) planned, 0 failed
```

Résultat sur le repository :

| Après | Couleur | Description | |
|---|---|---|---|
| `🐛 Fix` | `#dc3545` | Something isn't working | renommé depuis `bug`, les issues le gardent |
| `✨ Feature` | `#198754` | New feature or request | renommé depuis `enhancement` |
| `📖 Docs` | `#17a2b8` | Documentation | renommé depuis `documentation` |
| `🚑 Hotfix` | `#b22222` | Urgent production fix | créé |
| `question` | `#d876e3` | Further information is requested | conservé, `prune` est désactivé |

Avec `prune: true` (ou `--prune`), `question` serait aussi supprimé.

## Synchroniser tous vos repositories

Gardez un repository qui contient votre config et lance la synchronisation à heure fixe. Il a besoin d'un token qui a accès à vos autres repositories :

1. Créez un [fine-grained personal access token](https://github.com/settings/personal-access-tokens/new) avec **Repository access : All repositories** et les permissions **Metadata : Read** et **Issues : Read and write**.
2. Ajoutez-le comme secret du repository, par exemple `LABELSYNC_TOKEN`.
3. Ajoutez le workflow :

```yaml
name: Sync labels everywhere
on:
  schedule:
    - cron: "0 6 * * *"
  workflow_dispatch:

permissions:
  contents: read

jobs:
  labels:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: j-ned/labelsync-pro@v2
        with:
          token: ${{ secrets.LABELSYNC_TOKEN }}
          scope: all              # ou latest pour le dernier repository créé
          # owner: mon-org        # pour une organisation
          exclude: |
            moi/repo-a-ignorer
```

Lancez-le une première fois avec `dry-run: true` et lisez le résumé du job avant de le laisser modifier quoi que ce soit.

## Depuis le terminal

Il faut Node.js 22 ou plus, et être connecté avec `gh auth login` (ou avoir un `GITHUB_TOKEN`).

```bash
# Aperçu : rien n'est modifié sans --apply
npx labelsync-pro --repo moi/mon-app \
  --config https://raw.githubusercontent.com/j-ned/labelsync-pro/master/presets/emoji-fr.json

# Appliquer sur tous vos repositories
npx labelsync-pro --scope all --config .github/labels.json --apply

# Vérifier un fichier de config
npx labelsync-pro validate .github/labels.json

# Partir des labels qu'un repository a déjà
npx labelsync-pro export --repo moi/mon-app > .github/labels.json

# Échouer (code de sortie 2) si un repository ne correspond plus à la config
npx labelsync-pro --check --scope all --config .github/labels.json

# Rapport en JSON sur la sortie standard, pour vos scripts
npx labelsync-pro --json --repo moi/mon-app > rapport.json
```

Exemple de sortie :

```text
🏷️ moi/mon-app
[dry-run] ~ rename  "bug" to "🐛 Fix", color #dc3545, description
[dry-run] ~ rename  "enhancement" to "✨ Feature", color #198754, description
[dry-run] + create  "🚑 Hotfix" #b22222
...
1 repository, 29 change(s) planned, 0 failed
```

Dans un terminal en couleurs 24 bits, chaque ligne commence par la couleur que le label aura. `NO_COLOR` et `FORCE_COLOR` sont respectés.

`--help` liste toutes les options.

## Configuration

```jsonc
{
  "$schema": "https://raw.githubusercontent.com/j-ned/labelsync-pro/master/schema/labels.schema.json",
  "extends": "./base.json",           // facultatif, config de départ (chemin, URL ou liste)
  "labels": [
    {
      "name": "🐛 Fix",               // obligatoire, 50 caractères max
      "color": "dc3545",              // obligatoire, avec ou sans #
      "description": "Correctif",     // facultatif, 100 caractères max
      "aliases": ["bug", "type: bug"] // facultatif, anciens noms à renommer
    }
  ],
  "exclude": ["moi/vieux-repo"]       // facultatif, repositories à ne jamais modifier
}
```

- Les noms sont comparés sans tenir compte des majuscules, comme le fait GitHub.
- L'ancien format (un simple tableau de labels) est toujours accepté.
- La config est vérifiée avant le moindre appel à l'API, et toutes les erreurs sont affichées en une fois.
- `config` accepte aussi une URL https, ce qui permet de partager un même fichier entre plusieurs repositories.

### Presets

Deux jeux de 29 labels sont fournis. Ils contiennent des alias qui convertissent les labels créés par défaut par GitHub (`bug`, `enhancement`, `documentation`).

| Preset | Valeur de `config` |
|---|---|
| [`presets/emoji-fr.json`](presets/emoji-fr.json) | `https://raw.githubusercontent.com/j-ned/labelsync-pro/master/presets/emoji-fr.json` |
| [`presets/emoji-en.json`](presets/emoji-en.json) | `https://raw.githubusercontent.com/j-ned/labelsync-pro/master/presets/emoji-en.json` |

![Labels du preset français sur GitHub](screenshot/label_2.png)

### Étendre une config

`extends` accepte un chemin, une URL https ou une liste. Votre config ne contient alors que ce qui diffère du preset :

```json
{
  "extends": "https://raw.githubusercontent.com/j-ned/labelsync-pro/master/presets/emoji-fr.json",
  "labels": [
    { "name": "🔐 Security", "color": "000000", "description": "Correctif de sécurité" },
    { "name": "bug", "color": "d73a4a", "description": "Quelque chose ne fonctionne pas" }
  ]
}
```

- Un label qui porte le même nom qu'un label hérité le remplace. Ici `🔐 Security` prend la place de celui du preset.
- Un nom que vous déclarez n'est jamais renommé par un alias hérité. Ici `bug` reste `bug`, alors que le preset le renomme en `🐛 Fix`.
- Les listes `exclude` s'additionnent. `labels` peut être omis si vous ne faites qu'étendre.
- Un chemin relatif est lu à côté du fichier qui le cite. Une config téléchargée depuis une URL ne peut étendre que d'autres URL.

## Détecter les écarts

Pour être prévenu quand quelqu'un modifie des labels à la main, lancez l'action avec `fail-on-drift`. Rien n'est écrit, et l'étape échoue si un repository diffère de la config :

```yaml
      - uses: j-ned/labelsync-pro@v2
        with:
          fail-on-drift: true
```

## Entrées et sorties

| Entrée | Défaut | Description |
|---|---|---|
| `token` | `${{ github.token }}` | Token utilisé pour l'API. Il faut un PAT pour `scope: all` ou `latest`. |
| `config` | `.github/labels.json` | Chemin dans le repository ou URL https. |
| `scope` | `current` | `current`, `all` (tous les repositories non archivés de `owner`) ou `latest` (le dernier créé). |
| `repositories` | | Liste de repositories `owner/name`, séparés par des virgules ou des retours à la ligne. Remplace `scope`. |
| `owner` | propriétaire du token | Utilisateur ou organisation à parcourir avec `all` ou `latest`. |
| `exclude` | | Repositories à ne jamais modifier, en plus du `exclude` de la config. |
| `skip-topic` | `no-labelsync` | Les repositories qui ont ce topic sont ignorés. Laisser vide pour désactiver. |
| `include-forks` | `false` | Synchroniser aussi les forks. |
| `prune` | `false` | Supprimer les labels absents de la config. |
| `dry-run` | `false` | Afficher les changements sans les appliquer. |
| `fail-on-drift` | `false` | Faire échouer l'étape si un repository diffère de la config. Rien n'est écrit. |
| `concurrency` | `4` | Nombre de repositories traités en parallèle. |

| Sortie | Description |
|---|---|
| `repositories` | Nombre de repositories traités. |
| `changes` | Nombre de changements appliqués, ou prévus en dry run. |
| `failed` | Nombre de repositories en échec. L'étape échoue si ce n'est pas 0. |
| `report` | Rapport complet au format JSON. |

## Attention à `prune`

Supprimer un label le retire de toutes les issues et pull requests qui l'avaient. C'est pour ça que `prune` est désactivé par défaut. Avant de l'activer, ajoutez à votre config les labels créés par vos outils, par exemple `dependencies` pour Dependabot, sinon ils seront recréés puis supprimés à chaque passage.

## Passer de la v1 à la v2

La v1 était un workflow réutilisable. La v2 est une action classique, à placer dans un step après `actions/checkout`.

| v1 | v2 |
|---|---|
| `uses: j-ned/labelsync-pro/.github/workflows/manage-labels.yml@master` | `uses: j-ned/labelsync-pro@v2` |
| `mode` | `scope` |
| `dry_run` | `dry-run` |
| `labels_path` | `config` |
| `exclude_path` et `exclude.json` | entrée `exclude`, ou clé `exclude` dans la config |
| les labels inconnus étaient toujours supprimés | `prune: true` pour garder ce comportement |
| les forks étaient synchronisés | `include-forks: true` pour garder ce comportement |

Votre ancien `labels.json` fonctionne sans modification.

## Contribuer

- **Un bug ?** [Ouvrez un rapport de bug](https://github.com/j-ned/labelsync-pro/issues/new?template=bug_report.yml) avec la commande ou le workflow lancé et sa sortie.
- **Une fonctionnalité manque ?** [Ouvrez une demande](https://github.com/j-ned/labelsync-pro/issues/new?template=feature_request.yml) en décrivant le problème à résoudre avant la solution.
- **Vous voulez proposer un correctif ?** Lisez [CONTRIBUTING.md](CONTRIBUTING.md) : installation locale, tests à lancer, et ce qu'une pull request doit contenir.

Les issues et pull requests peuvent être rédigées en français ou en anglais.

```bash
npm test            # lance les tests
npm run validate    # vérifie les presets
```

## Licence

[MIT](LICENSE)
