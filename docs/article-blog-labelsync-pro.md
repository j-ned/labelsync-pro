# Mon script de labels GitHub supprimait trop : pourquoi je l'ai réécrit

**Résumé :** Pendant un an et demi, un workflow recréait chaque soir mes 29 labels sur tous mes dépôts et supprimait tout le reste. Pourquoi ce fonctionnement était fragile, ce que j'ai changé en le réécrivant en GitHub Action et en ligne de commande, et ce que l'outil ne sait toujours pas faire.

**Tags :** GitHub, GitHub Actions, Node.js, CLI, Open source, Automatisation, Tests

---

Quand on crée un dépôt sur GitHub, il arrive avec neuf labels par défaut : `bug`, `enhancement`, `documentation` et quelques autres. Je ne m'en sers pas. J'ai mes propres labels, avec un emoji et une couleur par type de travail : `🐛 Fix`, `✨ Feature`, `📖 Docs`, vingt-neuf en tout. À chaque nouveau dépôt, je les recréais à la main.

En février 2025, j'ai écrit un workflow pour le faire à ma place. Il s'appelle LabelSync Pro. Il a tourné tous les soirs pendant un an et demi, et il faisait son travail. Il avait aussi trois défauts que je n'ai compris qu'en m'en servant. En octobre 2026, je l'ai réécrit entièrement. Cet article explique ce qui n'allait pas, les choix de la nouvelle version, et ce qu'elle me coûte.

[À compléter par toi : une phrase sur le moment précis où tu as décidé de le réécrire. Un label perdu sur une issue ? Un dépôt où il ne fallait pas toucher ?]

## Ce que faisait la première version

La première version tenait dans un fichier de workflow. Tous les soirs à 19 h 15 UTC, elle listait mes dépôts, puis pour chacun elle exécutait deux boucles :

```bash
# 1) Création ou mise à jour de chaque label voulu
jq -c '.[]' labels.json | while IFS= read -r label; do
  gh label create "$name" --repo "$REPO" --color "$color" \
    --description "$desc" --force
done

# 2) Suppression de tout ce qui n'est pas dans la liste
gh label list --repo "$REPO" --limit 200 --json name --jq '.[].name' \
  | while IFS= read -r existing; do
      gh label delete "$existing" --repo "$REPO" --yes
    done
```

C'est simple et ça marche. Mais regarde ce que ça implique.

**Tout est réécrit, tous les soirs.** `gh label create --force` est appelé pour chaque label, que le label ait changé ou non. Avec 29 labels, un dépôt déjà à jour coûte quand même 29 appels à l'API, plus la liste. Multiplié par tous mes dépôts, tous les jours, pour ne rien changer.

**Tout ce qui n'est pas dans la liste est supprimé.** Et supprimer un label sur GitHub le retire de toutes les issues et pull requests qui le portaient. Dependabot crée son label `dependencies` ? Mon workflow le supprimait le soir même, et Dependabot le recréait à sa pull request suivante.

**Renommer, c'était supprimer puis recréer.** Je voulais transformer le `bug` de GitHub en `🐛 Fix`. Pour le script, `bug` n'était pas dans la liste, donc il le supprimait, et `🐛 Fix` n'existait pas, donc il le créait. Les issues étiquetées `bug` se retrouvaient sans label.

Le troisième point est le plus gênant, parce qu'il détruit de l'information sans rien dire.

## Calculer la différence avant d'agir

La nouvelle version part d'un principe différent : lire d'abord, décider ensuite, écrire en dernier. Pour chaque dépôt, elle récupère les labels existants en un appel, les compare à la configuration, et en déduit la liste minimale d'opérations. Si rien ne diffère, elle s'arrête là : un dépôt à jour coûte un seul appel à l'API.

Cette comparaison est une fonction pure. Elle reçoit deux listes et rend un plan, sans jamais toucher au réseau :

```js
const plan = planChanges(labelsVoulus, labelsExistants, { prune: false });
// plan.ops       : les opérations à appliquer, dans l'ordre
// plan.unchanged : le nombre de labels déjà à jour
// plan.extra     : les labels présents mais absents de la config
```

C'est ce découpage qui rend l'outil testable. Le plan se vérifie avec des tableaux en entrée et en sortie, sans simuler GitHub. Et il rend le mode « à blanc » gratuit : il suffit d'afficher le plan sans l'appliquer.

## Renommer sans perdre les issues

Pour le renommage, chaque label peut déclarer ses anciens noms :

```json
{ "name": "🐛 Fix", "color": "dc3545", "aliases": ["bug"] }
```

Si un dépôt a encore `bug`, l'outil le renomme en `🐛 Fix` avec un seul appel de modification. Le label garde son identité côté GitHub, donc toutes les issues qui le portaient le gardent.

Deux cas limites m'ont demandé plus de réflexion que le cas nominal :

- Si le dépôt a déjà `🐛 Fix` **et** `bug`, le nom exact gagne et `bug` est laissé tranquille. Un alias ne doit jamais écraser un label qui existe sous son vrai nom.
- GitHub compare les noms sans tenir compte des majuscules. `Bug` et `bug` sont le même label. L'outil fait pareil, et la configuration est refusée si deux entrées entrent en collision.

## Ne plus rien supprimer par défaut

C'est le changement de comportement le plus important, et il casse la compatibilité avec la première version : les labels absents de la configuration sont maintenant conservés. Pour les supprimer, il faut activer `prune` explicitement.

J'ai hésité. La promesse de départ était « les mêmes labels partout », et garder des labels inconnus la trahit un peu. Mais une suppression de label ne se rattrape pas : une fois le label retiré des issues, rien ne dit lesquelles le portaient. Entre un dépôt pas tout à fait uniforme et une perte silencieuse, j'ai choisi le dépôt pas tout à fait uniforme. Le rapport liste quand même les labels en trop, pour qu'on puisse décider.

Dans le même esprit, la ligne de commande ne modifie rien sans `--apply` :

```text
$ npx labelsync-pro --repo moi/mon-app --config presets/emoji-fr.json
29 labels, 1 repository (dry run)

🏷️ moi/mon-app
[dry-run] ~ rename  "bug" to "🐛 Fix", color #dc3545, description
[dry-run] + create  "🚑 Hotfix" #b22222
...
1 repository, 29 change(s) planned, 0 failed
Dry run: nothing was written. Re-run with --apply to apply.
```

Et les dépôts archivés, les forks, ceux où je n'ai pas les droits d'écriture et ceux qui portent le topic `no-labelsync` sont ignorés.

## Zéro dépendance, et ce que ça interdit

L'outil n'a aucune dépendance. Pas de `node_modules`, pas d'étape de build : GitHub exécute directement les fichiers du dépôt avec Node.js. Le client de l'API fait moins de 200 lignes et gère lui-même la pagination et les limites de débit. Les arguments de la ligne de commande passent par `parseArgs`, fourni par Node. Les tests utilisent le lanceur intégré, `node --test`.

Pour une Action, ça compte. Une Action tourne dans les dépôts des autres avec un jeton qui peut écrire. Chaque dépendance est du code que je n'ai pas lu et qui tournerait avec ce jeton. Ne rien dépendre de personne, c'est aussi ne rien avoir à mettre à jour.

Le prix se voit tout de suite : la configuration est en JSON, pas en YAML. Lire du YAML demande une bibliothèque. Beaucoup de gens préfèrent YAML pour ce genre de fichier, et ils ont raison sur le confort. J'ai compensé avec un schéma JSON, qui donne l'autocomplétion et les erreurs dans l'éditeur.

## La 2.1.0 : partir d'un preset, détecter les écarts

La version publiée ce mois-ci ajoute trois choses, toutes nées de l'usage.

**`extends`.** Avant, pour utiliser mon jeu de 29 labels avec un seul label différent, il fallait copier les 29. Maintenant une configuration peut en étendre une autre et ne déclarer que ce qui change :

```json
{
  "extends": "https://raw.githubusercontent.com/j-ned/labelsync-pro/master/presets/emoji-fr.json",
  "labels": [
    { "name": "bug", "color": "d73a4a", "description": "Quelque chose ne fonctionne pas" }
  ]
}
```

Ici, le preset renomme normalement `bug` en `🐛 Fix`. Comme je déclare `bug` moi-même, l'alias hérité est retiré et mon `bug` reste `bug`. Une règle de sécurité au passage : une configuration téléchargée depuis une URL ne peut étendre que d'autres URL, jamais un fichier de la machine.

**`export`.** Écrire la configuration à la main est le premier frein. `labelsync export --repo moi/mon-app` l'écrit à partir des labels qu'un dépôt a déjà.

**La détection d'écart.** Avec `fail-on-drift` dans un workflow, ou `--check` en ligne de commande, l'outil n'écrit rien et échoue si un dépôt ne correspond plus à la configuration. C'est utile quand on veut être prévenu qu'un label a été modifié à la main, sans le corriger d'office.

Je précise comment cette version a été écrite, comme je le fais sur ce blog. Claude m'a proposé quatre fonctionnalités, je les ai toutes prises, et c'est lui qui en a écrit le code et les tests. Les tests ont été écrits avant le code et vus échouer d'abord. Il y en a 71, dont des tests qui lancent réellement la ligne de commande contre un faux serveur GitHub local.

[À compléter par toi : qui a écrit la v2 d'octobre, et dans quelles proportions.]

## Ce que ça me coûte

Rien n'est gratuit, alors voici la liste.

- **Un jeton personnel pour tous les dépôts.** Le jeton fourni par GitHub à un workflow ne voit que le dépôt courant. Pour synchroniser tous mes dépôts, il faut un jeton d'accès personnel, avec le droit d'écrire les issues partout. C'est un secret de plus à surveiller.
- **Le tag `v2` se déplace à la main.** Les utilisateurs écrivent `uses: j-ned/labelsync-pro@v2`. À chaque version, je dois déplacer ce tag moi-même, sinon personne ne reçoit la mise à jour.
- **Pas de YAML**, pour la raison donnée plus haut.
- **Une réécriture qui casse.** Passer de la première version à la deuxième demande de modifier son workflow. Le fichier de labels, lui, fonctionne tel quel, et le README contient un tableau de correspondance.
- **Un outil pour peu de monde.** Le dépôt a six étoiles. Je l'utilise tous les jours, mais je n'ai presque aucun retour d'utilisateurs, donc presque aucun cas que je n'aurais pas imaginé moi-même.

## L'essayer

Pour voir ce que l'outil ferait sur un de tes dépôts, sans rien modifier :

```bash
npx labelsync-pro --repo toi/ton-depot \
  --config https://raw.githubusercontent.com/j-ned/labelsync-pro/master/presets/emoji-fr.json
```

Il faut Node.js 22 ou plus, et être connecté avec `gh auth login`.

Le code est sur [GitHub](https://github.com/j-ned/labelsync-pro), sous licence MIT, et le paquet sur [npm](https://www.npmjs.com/package/labelsync-pro). Il y a aussi une [fiche Product Hunt](https://www.producthunt.com/products/labelsync-pro), où un avis m'aiderait.

Si tu gères tes labels autrement, ou si un cas te manque, dis-le en commentaire : c'est exactement le retour qui me manque.
