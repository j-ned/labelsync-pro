# Textes de présentation

Textes à coller sur GitHub et Product Hunt. À publier après la release 2.1.0, car ils citent `export`, `extends` et `fail-on-drift`.

## GitHub

Description du dépôt (remplace « script Bash », qui date de la v1) :

> Sync one set of labels across all your GitHub repositories. GitHub Action and CLI with dry run, in-place renames, drift check and ready-made presets.

Topics : `github-actions`, `github-action`, `labels`, `label-sync`, `cli`, `automation`, `github`, `nodejs`. Retirer `bash`.

```bash
gh repo edit j-ned/labelsync-pro --description "Sync one set of labels across all your GitHub repositories. GitHub Action and CLI with dry run, in-place renames, drift check and ready-made presets." --homepage "https://www.npmjs.com/package/labelsync-pro" --add-topic github-actions,github-action,label-sync,cli,nodejs --remove-topic bash
```

Image de preview sociale : `.github/social-preview.png` (1280×640), à téléverser dans Settings → General → Social preview. GitHub ne propose pas d'API pour ce réglage.

## Product Hunt

Tagline (60 caractères max) :

> One label set, synced across all your GitHub repos

Description (260 caractères max) :

> Write your GitHub labels once in a JSON file and apply them to one repo, all of yours, or a whole org. GitHub Action and CLI. Dry run by default, labels renamed in place so issues keep them, drift check for CI. Free, open source, zero dependencies.

Ce qui est faux dans la fiche actuelle :

- « intelligently removes outdated labels » : depuis la v2, les labels hors config sont conservés, sauf avec `prune`.
- « to your newest repos » : c'était le mode par défaut de la v1. La v2 cible le dépôt courant, une liste, tous les dépôts ou une organisation.

Galerie : `.github/social-preview.png`, `screenshot/terminal.png`, `screenshot/label_1.png`.

Commentaire de mise à jour :

> LabelSync Pro has been rewritten since launch. It is now a regular GitHub Action (`uses: j-ned/labelsync-pro@v2`) and a CLI (`npx labelsync-pro`).
>
> What changed:
>
> - Only labels that differ are touched, and nothing is deleted unless you turn on `prune`.
> - Old names go in `aliases`: `bug` is renamed to `🐛 Fix` in place, so issues and pull requests keep their label.
> - `export` writes the config from the labels a repo already has.
> - `extends` lets you start from a preset and only declare what differs.
> - `fail-on-drift` fails a CI job when someone edits labels by hand.
>
> Your v1 `labels.json` still works as is. Feedback welcome.

## Archive : commentaire de lancement d'origine (v1)

Texte du commentaire épinglé sur Product Hunt avant sa réécriture pour la v2, conservé ici parce que Product Hunt ne garde pas d'historique.

> 👋 Hey Product Hunt community!
> I'm excited to share LabelSync Pro - a tool I built to solve a problem many developers face: inconsistent labeling across GitHub repositories.
>
> 🎯 What it does:
>
> - Automatically syncs standardized labels to your newest repos
> - Removes outdated labels and adds missing ones
> - Runs daily or on-demand with zero manual intervention
> - Fully customizable via JSON configuration
>
> 🚀 Why I built this:
> As someone managing multiple projects, I was tired of manually creating the same labels over and over. LabelSync Pro saves time and ensures all my repos look professional and organized.
>
> 🛠️ Perfect for:
>
> - Solo developers with multiple projects
> - Teams wanting consistent repo standards
> - Anyone who loves automation and clean organization
>
> The tool is completely free and open source! I'd love your feedback and suggestions for improvements.
>
> Questions I'd love to answer:
>
> - How do you currently manage labels across your repos?
> - What other GitHub automation tools do you use?
> - Any features you'd like to see added?
>
> Thanks for checking it out! 🙏
