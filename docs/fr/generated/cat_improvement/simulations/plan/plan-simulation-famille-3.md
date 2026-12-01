# Plan de simulation : famille 3 (arrêt anticipé, R4)

Statut : **rédigé ; décisions validées le 2026-12-01 ; en attente de la famille 2**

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

- **Rien pour la grille de θ** : les passations de la famille 2 (−7 à 7, pas de 0,5) sont réutilisées telles quelles.
- **Seulement les points au seuil**, absents de la grille :

| Paramètre | Valeur |
|---|---|
| Configuration | Celle de la famille 2 : paramétrage retenu en famille 1, positions [4, 9, 14, 19], profil cible, **R4 désactivée** |
| θ réels | θ_seuil − 1, θ_seuil, θ_seuil + 1 (δ = 1) |
| Série de réglage | Passations 0 à 1 999 (2 000 par point) |
| Série de validation | Passations 2 000 à 3 999 (2 000 **neuves** par point) |

- **θ_seuil** : capacité où la réussite moyenne (modèle 2PL) aux **10 % de questions les plus faciles** de la version vaut **15 %** ; la facilité se lit sur la difficulté calibrée (`difficulty` de `certification-frameworks-challenges`), jamais sur le niveau des acquis ; calculé à partir de la banque (`banque.json` de la famille 2) avant de simuler.
- **R4 reste désactivée dans la simulation** : elle est appliquée a posteriori, avec les 48 configurations.
- **Volume** : 12 000 passations par profil (3 points × 2 000 × 2 séries).

## 2. Comment le nombre de simulations est limité

- **Grille de R4 a posteriori** : 48 configurations évaluées sur les mêmes passations, sans simulation ; comparaisons appariées (C4).
- **Grille de θ réutilisée** : celle de la famille 2, pour les courbes d'arrêt.
- **Seulement 3 points simulés**, là où se jugent les critères (θ_seuil ± δ) et au seuil lui-même.
- **Validation sur des passations neuves** : nécessaire pour H3.3 ; numéros de passation jamais utilisés, donc tirages indépendants de la série de réglage.
- **Une seule configuration** jugée sur la série de validation : celle retenue au réglage.

## 3. Étapes

| Étape | Contenu | Volume | Sortie attendue |
|---|---|---|---|
| E0 | Calculer θ_seuil à partir de la banque de la famille 2 | — | θ_seuil, points θ_seuil ± 1 |
| E1 | Écrire le plan de simulation : celui de la famille 2, avec les 3 points au seuil comme grille de θ | — | `plan-famille-3.json` |
| E2 | **Série de réglage** : 3 points × 2 000 passations | 6 000 par profil | Lancement(s) avec UUID |
| E3 | **Analyse de réglage** : 48 configurations sur la grille de la famille 2 et la série de réglage ; choix de la configuration | — | Analyse avec UUID ; configuration retenue |
| E4 | **Série de validation** : 3 points × 2 000 passations neuves | 6 000 par profil | Lancement(s) avec UUID |
| E5 | **Analyse de validation** : configuration retenue seulement | — | Analyse avec UUID ; H3.3 |

- **Arrêt après E3** si aucune configuration ne passe H3.1 et H3.2 : pas de validation ; R4 n'est pas recommandée en l'état.
- **Identifiants** : comme en familles 1 et 2, un UUID par lancement de simulation et d'analyse ; E5 cite l'analyse E3 (configuration retenue) ; le plan cite l'analyse finale de la famille 2 (`referenceAnalysisId`).

## 4. Ce qu'on enregistre

- **Même format que les familles 1 et 2** : `estimatedCapacity`, `errorRate` et `answerStatus` après chaque réponse suffisent à appliquer R4 a posteriori.

## 5. Dépendances

| Dépendance | Bloque | Statut |
|---|---|---|
| Passations, profil et analyse finale de la famille 2 | E0 à E3 | En attente |
| Banque de la version (`banque.json`) | E0 | Déposée par la simulation de la famille 2 |

---

## Changelog

- **2026-12-01** : **correction** : θ_seuil sur les 10 % de questions les plus faciles (difficulté calibrée), sans le niveau des acquis.
- **2026-12-01** : création.
