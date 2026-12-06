# Post LinkedIn : LabelSync Pro 2.1.0

Image à joindre : `.github/social-preview.png` (ou `screenshot/terminal.png` si tu préfères montrer l'outil en action).

Lien à mettre en premier commentaire plutôt que dans le post : l'article de blog une fois publié, sinon https://github.com/j-ned/labelsync-pro

---

Pendant un an et demi, un script recréait chaque soir mes 29 labels GitHub sur tous mes dépôts. Et il supprimait tout le reste.

Ça marchait. Jusqu'au jour où j'ai compris ce que « supprimer un label » veut dire sur GitHub : il disparaît aussi de toutes les issues qui le portaient. Sans prévenir, et sans retour possible.

J'ai donc réécrit l'outil. LabelSync Pro est maintenant une GitHub Action et une ligne de commande, et il part d'un principe différent : lire d'abord, décider ensuite, écrire en dernier.

Ce que ça change concrètement :

→ Seuls les labels qui diffèrent sont modifiés. Un dépôt déjà à jour coûte un seul appel à l'API, au lieu de 29.
→ Un label renommé garde ses issues. « bug » devient « 🐛 Fix » sans rien perdre.
→ Plus rien n'est supprimé par défaut. Il faut le demander explicitement.
→ La ligne de commande montre ce qu'elle ferait, et ne touche à rien sans --apply.

La version 2.1.0 est sortie cette semaine. Elle ajoute de quoi partir d'un jeu de labels existant sans tout recopier, et de quoi faire échouer une CI quand quelqu'un modifie des labels à la main.

Zéro dépendance, 71 tests, licence MIT.

Je suis tourneur CN le jour et je code le reste du temps. C'est un petit outil, avec six étoiles et très peu de retours. Si tu gères plusieurs dépôts, essaie-le sur l'un d'eux :

npx labelsync-pro --repo toi/ton-depot

Sans --apply, il ne modifie rien. Dis-moi ce qui te manque.

#GitHub #OpenSource #GitHubActions

---

## Variante courte

J'ai réécrit mon outil de synchronisation de labels GitHub.

L'ancienne version recréait tout chaque soir et supprimait ce qui dépassait. Sur GitHub, supprimer un label le retire de toutes les issues qui le portaient.

La nouvelle calcule d'abord la différence : elle ne modifie que ce qui a changé, renomme un label sans perdre ses issues, et ne supprime plus rien sans qu'on le demande.

GitHub Action et ligne de commande, zéro dépendance, licence MIT.

npx labelsync-pro --repo toi/ton-depot

Sans --apply, il ne modifie rien. Les retours m'intéressent.

#GitHub #OpenSource #GitHubActions
