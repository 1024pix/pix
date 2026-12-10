# Plan de simulation : famille 3 (arrêt anticipé, R4)

Statut : **rédigé ; décisions validées le 2026-12-01, complétées le 2026-12-11 ; codé ; lancement après la campagne de la famille 2**

- **But :** produire les passations nécessaires pour tester H3.1 à H3.3 de la [famille 3](../scenario/famille-3-arret-anticipe.md).
- **Principe directeur :** le minimum de simulations (C1). R4 s'applique **a posteriori** sur des passations déjà simulées (C2, C13) : la grille de 48 configurations ne coûte aucune simulation.

Documents liés :

- [Plan d'analyse](plan-analyse-famille-3.md)
- [Plan de code](plan-code-famille-3.md)
- [Plan de simulation de la famille 2](plan-simulation-famille-2.md)

## Sommaire

1. [Ce qu'on simule](#1-ce-quon-simule)
2. [Comment le nombre de simulations est limité](#2-comment-le-nombre-de-simulations-est-limité)
3. [Étapes](#3-étapes)
4. [Ce qu'on enregistre](#4-ce-quon-enregistre)
5. [Dépendances](#5-dépendances)

---

## 1. Ce qu'on simule

- **Rien pour la grille de θ** : les passations de la famille 2 (−4 à 8, pas de 0,5) sont réutilisées telles quelles.
- **Seulement les points au seuil**, absents de la grille :

| Paramètre | Valeur |
|---|---|
| Configuration | Celle de la famille 2 : départs −3, 0 et 3, `variationPercent` 0,5, positions [4, 9, 14, 19], `profil-1`, **R4 désactivée** |
| θ réels | θ_seuil − 1, θ_seuil, θ_seuil + 1 (δ = 1) |
| Série de réglage | Passations 0 à 1 999 (2 000 par point) |
| Série de validation | Passations 2 000 à 3 999 (2 000 **neuves** par point) |
| Volume réglable | `earlyStop.rounds` du plan (`tuningTo`, `validationTo`) ; 2 000 et 4 000 par défaut ; plan `plans/20261212-5000/famille-3.json` : 5 000 et 10 000 |

- **θ_seuil** : capacité où la réussite moyenne (modèle 2PL) aux **10 % de questions les plus faciles** de la version vaut **15 %** ; la facilité se lit sur la difficulté calibrée (`difficulty` de `certification-frameworks-challenges`), jamais sur le niveau des acquis.
  - Calculé au lancement de la série de réglage, sur la banque simulée (même version que la famille 2), et enregistré dans son manifeste ; les trois points au seuil en découlent (décidé le 2026-12-11).
- **R4 reste désactivée dans la simulation** : elle est appliquée a posteriori, avec les 48 configurations.
- **Volume** : 12 000 passations par profil et par départ (3 points × 2 000 × 2 séries), soit 36 000 avec les trois départs ; environ trois fois la durée d'un seul départ.

## 2. Comment le nombre de simulations est limité

- **Grille de R4 a posteriori** : 48 configurations évaluées sur les mêmes passations, sans simulation ; comparaisons appariées (C4).
- **Grille de θ réutilisée** : celle de la famille 2, pour les courbes d'arrêt.
- **Seulement 3 points simulés**, là où se jugent les critères (θ_seuil ± δ) et au seuil lui-même.
- **Validation sur des passations neuves** : nécessaire pour H3.3 ; numéros de passation jamais utilisés, donc tirages indépendants de la série de réglage.
- **Une seule configuration par départ** jugée sur la série de validation : celle retenue au réglage pour ce départ ; un départ sans configuration retenue n'est pas validé.

## 3. Étapes

| Étape | Contenu | Volume | Sortie attendue |
|---|---|---|---|
| E1 | Écrire le plan de simulation : celui de la famille 2, avec une grille de θ « autour de θ_seuil » (résolue au lancement) | — | `plans/<AAAAMMJJ>/famille-3.json` |
| E1 bis | **Essai** : 3 points × 10 passations (θ_seuil dans l'encadré de fin), sans analyse | 30 | Pas d'erreur ; θ_seuil plausible |
| E2 | **Série de réglage** : 3 points × 2 000 passations | 6 000 par profil | Lancement(s) avec UUID |
| E3 | **Analyse de réglage** : pour chaque départ, 48 configurations sur la grille de la famille 2 et la série de réglage ; choix d'une configuration | — | Analyse avec UUID ; configuration retenue par départ |
| E4 | **Série de validation** : 3 points × 2 000 passations neuves | 6 000 par profil | Lancement(s) avec UUID |
| E5 | **Analyse de validation** : configuration retenue de chaque départ seulement | — | Analyse avec UUID ; H3.3 par départ |

- **Arrêt après E3** si aucune configuration ne passe H3.1 et H3.2 : pas de validation ; R4 n'est pas recommandée en l'état.
- **Enchaînement** (2026-12-11) : par le script de campagne, une commande `--campaignId` par étape.
- **Identifiants** : comme en familles 1 et 2, un UUID par lancement de simulation et d'analyse ; E5 cite l'analyse E3 (configuration retenue) ; le plan cite l'analyse finale de la famille 2 (`referenceAnalysisId`).

## 4. Ce qu'on enregistre

- **Même format que les familles 1 et 2** : `estimatedCapacity`, `errorRate` et `answerStatus` après chaque réponse suffisent à appliquer R4 a posteriori.

## 5. Dépendances

| Dépendance | Bloque | Statut |
|---|---|---|
| Passations, profil et analyse finale de la famille 2 | E1 à E3 | En attente (campagne de la famille 2) |
| Banque de la version | E2 (θ_seuil) | Lue par la série de réglage à son lancement, copiée dans son `banque.json` |

---

## Changelog

- **2026-12-12** : volume des séries réglable dans le plan (`earlyStop.rounds`) ; plan à 5 000 + 5 000 passations par point (45 000 par série avec les trois départs) après le réglage du 2026-12-12, indécis faute de passations pour le départ −3.
- **2026-12-11** : analyse et choix **par départ** (décidé le 2026-12-11) : la famille 2 tourne sur les départs −3, 0 et 3 ; pour chacun, les 48 configurations sont jugées sur ses seules passations, une configuration est retenue, puis validée sur ses passations neuves.
- **2026-12-11** : relecture après le code : statut « codée », noms des fonctions réelles, `--tuningAnalysisId`, étape E0 retirée, fidélité vérifiée par un test, page sans filtre (configuration retenue en évidence).
- **2026-12-11** : essai ajouté avant la série de réglage (campagne).
- **2026-12-11** : décisions de lancement : base = passations de la famille 2 (paramétrage actuel, `profil-1`, grille −4 à 8) ; enchaînement par la campagne ; θ_seuil calculé à partir de `banque.json` (au lancement de la série de réglage pour placer les points au seuil, puis recalculé et vérifié par l'analyse de réglage) ; un seul profil, la question « une configuration par profil » ne se pose plus.
- **2026-12-01** : **correction** : θ_seuil sur les 10 % de questions les plus faciles (difficulté calibrée), sans le niveau des acquis.
- **2026-12-01** : création.
