# Plan de simulation : famille 2 (acquis à des positions imposées)

Statut : **rédigé ; en attente du profil cible, de la branche des acquis et des résultats de la famille 1**

- **But :** produire les passations nécessaires pour tester H2.1 à H2.3 de la [famille 2](../scenario/famille-2-acquis-positions-imposees.md).
- **Principe directeur :** le minimum de simulations (C1) ; tout ce qui est commun avec la famille 1 est repris de son [plan de simulation](plan-simulation-famille-1.md).

Documents liés :

- [Plan d'analyse](plan-analyse-famille-2.md)
- [Plan de code](plan-code-famille-2.md)
- [Plan de simulation de la famille 1](plan-simulation-famille-1.md)

## Sommaire

1. [Ce qu'on simule](#1-ce-quon-simule)
2. [Comment le nombre de simulations est limité](#2-comment-le-nombre-de-simulations-est-limité)
3. [Étapes](#3-étapes)
4. [Ce qu'on enregistre](#4-ce-quon-enregistre)
5. [Dépendances](#5-dépendances)
6. [Questions ouvertes](#6-questions-ouvertes)

---

## 1. Ce qu'on simule

- **Même version** du référentiel que la famille 1, configuration remplacée en mémoire.
- **Configuration** : celle de la famille 1, plus les positions imposées.

| Paramètre | Valeur |
|---|---|
| Paramètres fixes de la famille 1 | Longueur 20, écart 6, une question par sujet `false`, passage par toutes les compétences `false`, probabilité 51, `fr-fr`, R4 désactivée |
| Départ et `variationPercent` | Ceux du paramétrage **retenu en famille 1** |
| `questionNumberToPickFromSkillList` | [4, 9, 14, 19] |
| Profil cible | **Paramètre du fichier de plan de simulation** (décidé le 2026-11-30) ; un ou plusieurs profils, fournis par l'utilisateur |

- **Une cellule** = (profil, θ réel) ; θ de −7 à 7, pas de 0,5.
- **29 cellules par profil.**

## 2. Comment le nombre de simulations est limité

- **Pas de simulation de référence** : la référence est la famille 1, paramétrage retenu, déjà simulé.
- **Un seul paramétrage** (celui retenu en famille 1), au lieu des 10 de la famille 1.
- **Une seule liste de positions** : [4, 9, 14, 19].
- **Appariement avec la famille 1** (C4) : même graine pour un même θ et un même numéro de passation. Le coût des questions imposées (H2.2) se mesure par différences passation par passation, plus précises qu'une comparaison de moyennes indépendantes.
- **Simulation en deux temps**, comme la famille 1 : 200 passations par cellule, puis complément à 500 pour les seules cellules indécises.
  - H2.1 (100 % de positions servies) est un constat : une position non servie au temps 1 suffit à conclure ; elle ne justifie pas de complément.
  - Indécise : l'intervalle de confiance de H2.2 contient la marge (0,1), ou celui de H2.3 contient 90 % ou 98 %.
- **Complément de la famille 1 pour l'appariement** : si une cellule de la famille 2 est complétée à 500 alors que la cellule de même θ de la famille 1 (paramétrage retenu) est restée à 200, il faut aussi compléter cette cellule de la famille 1 (passations 200 à 499).
  - Au plus 29 cellules de la famille 1, sur le seul paramétrage retenu ; même script, même plan de simulation que la famille 1, `--kind complement-appariement` et `--fromAnalysisId` (analyse intermédiaire de la famille 2) ; chaque lancement a son UUID.

**Volume** : par profil, entre 5 800 (200 × 29) et 14 500 (500 × 29) passations, plus au plus 8 700 passations de complément de la famille 1 (300 × 29), partagées entre tous les profils.

## 3. Étapes

| Étape | Contenu | Volume | Sortie attendue |
|---|---|---|---|
| E0 | Écrire le fichier de plan de simulation : configuration de la famille 1 retenue, positions, profil(s) | — | `plan-famille-2.json` |
| E1 | **Essai** : un profil, θ ∈ {−7, 0, 7}, 10 passations | 30 | Pas d'erreur ; acquis bien transmis ; 20 réponses par passation |
| E2 | **Contrôle du profil** : acquis avec au moins une question calibrée, difficultés de leurs questions, compétences couvertes | — | Résumé du profil (`profil.json` sur le bucket) |
| E3 | **Temps 1** : toutes les cellules | 29 × 200 par profil | Passations sur le bucket |
| E4 | Analyse intermédiaire : cellules indécises de la famille 2, et cellules de la famille 1 à compléter pour l'appariement | — | Deux listes de cellules sur le bucket |
| E5 | **Temps 2** : complément des cellules indécises, et des cellules correspondantes de la famille 1 | ≤ 29 × 300 par profil, + ≤ 29 × 300 | Passations sur le bucket |
| E6 | Analyse finale ([plan d'analyse](plan-analyse-famille-2.md)) | — | Résultats de la famille 2 |

- **Identifiants** : comme en famille 1, un UUID par lancement de simulation et d'analyse ; le plan cite l'analyse finale de la famille 1 par son UUID (`referenceAnalysisId`).
- **Arrêt après E2 si le profil n'a aucun acquis avec une question calibrée : la règle reviendrait toujours à toutes les questions, la simulation ne montrerait rien.

## 4. Ce qu'on enregistre

- **Même format que la famille 1** ([plan de code de la famille 1](plan-code-famille-1.md), section 4.4), avec `skillId` pour chaque réponse.
- **En plus, par passation** : l'identifiant du profil cible.
- Le fichier de plan (avec les acquis résolus du profil) est déposé sur le bucket avec les passations : l'analyse en a besoin pour savoir quelles positions sont imposées et quels acquis sont dans le profil.

## 5. Dépendances

| Dépendance | Bloque | Statut |
|---|---|---|
| Résultats de la famille 1 (paramétrage retenu) | E0 | En attente |
| Profil(s) cible(s) et leur forme | E0, E2 | En attente (fournis par l'utilisateur) |
| Branche qui transmet les acquis du profil à l'algorithme | E1 | En attente |

## 6. Questions ouvertes

- **Forme du profil** dans le fichier de plan : identifiant de profil cible en base, liste de sujets, ou liste d'acquis ? (Pas encore définie.)
- **Plusieurs profils** : chacun est jugé séparément ; aucune règle de choix entre profils n'est prévue.

---

## Changelog

- **2026-12-02** : « seau » remplacé par « bucket ».
- **2026-12-01** : compléments de la famille 1 lancés avec `--kind complement-appariement` et identifiés par UUID.
- **2026-11-30** : création.
