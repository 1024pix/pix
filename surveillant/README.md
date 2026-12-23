# Pix Surveillant (prototype)

Espace surveillant autonome, en HTML, CSS et JavaScript sans framework. Vite est la seule dépendance : serveur de développement et build.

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
2. Quand la session change (signalement, présence, démarrage d'un test), l'API publie un signal sur Redis, et chaque instance le transmet à ses surveillants connectés.
3. Le signal ne contient aucune donnée : le front recharge `GET /api/sessions/{id}/supervising`. Après une coupure, il n'y a donc rien à rejouer.

Le flux se ferme à l'expiration de l'access token. Le front le rouvre avec un nouveau token.

| Fichier                 | Rôle                                                         |
| ----------------------- | ------------------------------------------------------------ |
| `src/sse.js`            | lecture du flux (`EventSource` n'envoie pas d'en-têtes)      |
| `src/watch-session.js`  | reconnexion, détection de silence, polling de secours (60 s) |
| `src/candidate-list.js` | mise à jour ligne par ligne, sans perdre le focus            |
| `src/api.js`            | appels à l'API, tokens                                       |

## Limites du prototype

- Signaux émis : signalement de question, présence confirmée ou annulée, reprise autorisée, test démarré ou repris. Les autres changements (fin de test, extension) arrivent par le polling.
- Actions absentes : reprendre ou terminer un test, valider un signalement, extension, kit surveillant.
- Pas de CGU, de traductions, de Nebulix, ni de configuration CI et Scalingo.
- En production, nginx devra avoir `proxy_buffering off` sur `/api/`, comme `mon-pix`.
- Le proxy de Vite ne transmet pas les coupures brutales de l'API : en développement, le front peut mettre jusqu'à 60 s à les voir.
