# Pix Surveillant (prototype React)

Espace surveillant autonome, avec React. Dépendances : `react` et `react-dom`, plus Vite et `@vitejs/plugin-react` pour le serveur de développement et le build.

Les modules sans DOM (`api`, `candidate`, `sse`, `watch-session`…), leurs tests et `style.css` sont ceux de la version sans framework (PR #19566).

## Lancer

```bash
# dans api/
npm run dev

# dans surveillant/
npm ci
npm start # http://localhost:4206
npm test
```

## Fonctionnement

1. Le front ouvre `GET /api/sessions/{id}/supervising/events`, un flux _Server-Sent Events_.
2. Quand la session change (signalement, extension, présence, début ou fin d'un test), l'API publie un signal sur Redis, et chaque instance le transmet à ses surveillants connectés.
3. Le signal ne contient aucune donnée : le front recharge `GET /api/sessions/{id}/supervising`. Après une coupure, il n'y a donc rien à rejouer.

Le flux se ferme à l'expiration de l'access token. Le front le rouvre avec un nouveau token.

| Fichier                         | Rôle                                                         |
| ------------------------------- | ------------------------------------------------------------ |
| `src/sse.js`                    | lecture du flux (`EventSource` n'envoie pas d'en-têtes)      |
| `src/watch-session.js`          | reconnexion, détection de silence, polling de secours (60 s) |
| `src/use-supervised-session.js` | état de la session, chargé et tenu à jour                    |
| `src/dialog-views.js`           | textes et actions du dialogue, sans dépendance au framework  |
| `src/components/`               | composants React                                             |
| `src/api.js`                    | appels à l'API, tokens                                       |

## Déployer sur Scalingo

Même principe que les autres fronts : build Node, puis nginx (`servers.conf.erb`) qui sert `dist/` et relaie `/api/`.

- **Nom de l'application** : `pix-surveillant-<environnement>`. nginx en déduit l'API : `pix-surveillant-integration` appelle `pix-api-integration`.
- **Domaine** : le premier segment doit être `surveillant` (`surveillant-pr<numéro>` en review app), sans autre tiret. L'API en déduit l'application appelante.
- **Variables** : `PROJECT_DIR=surveillant` et `NPM_CONFIG_PRODUCTION=false`. Pour le reste (maintenance, canary, en-têtes), celles de `certif`.
- **`proxy_buffering off`** sur `/api/` : précaution, comme dans `mon-pix`, pour que nginx ne retienne jamais un événement.

## Limites du prototype

- Un test arrêté par l'API parce que sa durée est dépassée n'émet pas de signal : il passe à « Terminé » au polling suivant.
- Absents : kit surveillant, lien vers la documentation, certification choisie par le candidat, temps majoré.
- Pas de CGU, de traductions, de Nebulix, ni de CI.
- Le proxy de Vite ne transmet pas les coupures brutales de l'API : en développement, le front peut mettre jusqu'à 60 s à les voir.
