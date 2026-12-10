# Plan de simulation : famille 2 (acquis à des positions imposées)

Statut : **rédigé ; décisions du 2026-12-10 reportées ; plan JSON écrit (`plans/20261210/famille-2.json`)**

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

- **Même version** du référentiel que la famille 1 (**23**), configuration remplacée en mémoire.
- **Configuration** : celle de la famille 1, plus les positions imposées et les acquis du profil.

| Paramètre | Valeur |
|---|---|
| Paramètres fixes de la famille 1 | Longueur 20, écart 6, une question par sujet `false`, passage par toutes les compétences `false`, probabilité 51, `fr-fr`, R4 désactivée |
| Départ et `variationPercent` | **Départs −3, 0 et 3 ; `variationPercent` 0,5** (décidé le 2026-12-11 ; le 2026-12-10 : −3 et 0,5 seulement) |
| `questionNumberToPickFromSkillList` | [4, 9, 14, 19] |
| Profil cible | **Liste d'acquis dans le fichier de plan** (décidé le 2026-12-10) ; un ou plusieurs profils, fournis par l'utilisateur ; transmise au usecase en `skillIds` |

- **Une cellule** = (profil, départ, θ réel) ; θ de la famille 1 : tirés de la banque (`fromBank`, rang 10), de −4 à 8 par pas de 0,5 (décidé le 2026-12-10).
- **75 cellules par profil** (25 θ × 3 départs), chacune avec sa jumelle en famille 1 (même départ, même θ).

## 2. Comment le nombre de simulations est limité

- **Pas de simulation de référence** : la référence est la famille 1, paramétrage actuel (−3, 0,5), déjà simulé (analyse finale `69f66b6f-e250-4dae-8678-8c12baa1fff1`).
- **Trois paramétrages** (départs −3, 0, 3 ; `variationPercent` 0,5), au lieu des 10 de la famille 1.
- **Une seule liste de positions** : [4, 9, 14, 19].
- **Appariement avec la famille 1** (C4) : même graine pour un même θ et un même numéro de passation. Le coût des questions imposées (H2.2) se mesure par différences passation par passation, plus précises qu'une comparaison de moyennes indépendantes.
- **Simulation en deux temps**, comme la famille 1 : 200 passations par cellule, puis complément à 500 pour les seules cellules indécises.
  - H2.1 (100 % de positions servies) est un constat : une position non servie au temps 1 suffit à conclure ; elle ne justifie pas de complément.
  - Indécise : l'intervalle de confiance de H2.2 contient la marge (0,1) ; H2.3 suit la règle du chevauchement de H1.3 et ne rend pas une cellule indécise (2026-12-10).
  - Une cellule déjà en échec sur H2.1 n'est pas complétée, même si H2.2 y est indécise (2026-12-10).
- **Complément de la famille 1 pour l'appariement** (confirmé le 2026-12-10) : si une cellule de la famille 2 est complétée à 500 alors que la cellule de même θ de la famille 1 (paramétrage actuel) est restée à 200, il faut aussi compléter cette cellule de la famille 1 (passations 200 à 499).
  - Au plus 19 cellules : 6 des 25 cellules de référence sont déjà à 500 (θ = −4 ; 5 ; 5,5 ; 6,5 ; 7 ; 8).
  - Même script, plan de la famille 1 ; lancé par la campagne de la famille 2, avec son propre UUID.

**Volume** : par profil, entre 5 000 (200 × 25) et 12 500 (500 × 25) passations, plus au plus 5 700 passations de complément de la famille 1 (300 × 19), partagées entre tous les profils.

## 3. Étapes

| Étape | Contenu | Volume | Sortie attendue |
|---|---|---|---|
| E0 | Écrire le fichier de plan de simulation : configuration de la famille 1, paramétrage actuel, positions, listes d'acquis | — | `plans/20261210/famille-2.json` (fait le 2026-12-10) |
| E1 | **Essai** : le premier profil de la grille, θ ∈ {−4, 0, 8}, 10 passations | 30 | Pas d'erreur ; acquis bien transmis ; 20 réponses par passation |
| E2 | **Contrôle du profil**, au lancement de chaque simulation : acquis avec au moins une question calibrée | — | Une ligne de log par profil ; arrêt si aucun acquis n'a de question calibrée (rien sur le bucket) |
| E3 | **Temps 1** : toutes les cellules | 25 × 200 par profil | Passations sur le bucket |
| E4 | Analyse intermédiaire : cellules indécises de la famille 2, et cellules de la famille 1 à compléter pour l'appariement | — | Deux listes de cellules sur le bucket |
| E5 | **Temps 2** : complément des cellules indécises, et des cellules correspondantes de la famille 1 | ≤ 25 × 300 par profil, + ≤ 19 × 300 | Passations sur le bucket |
| E6 | Analyse finale ([plan d'analyse](plan-analyse-famille-2.md)) | — | Résultats de la famille 2 |

- **Enchaînement** (décidé le 2026-12-10) : par le script de campagne, une commande `--campaignId` qui choisit l'étape suivante, comme pour la famille 1 ; le complément de la famille 1 est une étape de la campagne.
- **Identifiants** : comme en famille 1, un UUID par lancement de simulation et d'analyse ; le plan cite l'analyse finale de la famille 1 par son UUID (`referenceAnalysisId`).
- **Arrêt après E2 si le profil n'a aucun acquis avec une question calibrée : la règle reviendrait toujours à toutes les questions, la simulation ne montrerait rien.

## 4. Ce qu'on enregistre

- **Même format que la famille 1** ([plan de code de la famille 1](plan-code-famille-1.md), section 4.4), avec `skillId` pour chaque réponse.
- **En plus, par passation** : l'identifiant du profil cible.
- Le fichier de plan (avec les acquis résolus du profil) est déposé sur le bucket avec les passations : l'analyse en a besoin pour savoir quelles positions sont imposées et quels acquis sont dans le profil.

## 5. Dépendances

| Dépendance | Bloque | Statut |
|---|---|---|
| Résultats de la famille 1 | E0 | **Levée** le 2026-12-10 (analyse finale `69f66b6f-…`) |
| Forme du profil | E0 | **Levée** le 2026-12-10 : liste d'acquis |
| Listes d'acquis | E0, E2 | **Levée** le 2026-12-10 : `profil-1`, 153 acquis |
| Branche qui transmet les acquis du profil à l'algorithme | E1 | **Levée** le 2026-12-10 (`skillIds`, `2ad60c8e76`) |

## 6. Questions ouvertes

- **Forme du profil** : tranchée le 2026-12-10 (liste d'acquis).
- **Plusieurs profils** : chacun est jugé séparément ; aucune règle de choix entre profils n'est prévue.

---

## Changelog

- **2026-12-11** : grille de paramétrages (décidé le 2026-12-11) : départs −3, 0 et 3, `variationPercent` 0,5, au lieu du seul paramétrage actuel ; une décision par profil et par départ, sur la bande de la famille 1 du même départ.
- **2026-12-10** : cellule déjà en échec sur H2.1 jamais envoyée au temps 2, même si H2.2 y est indécise (décidé le 2026-12-10, principe C1).
- **2026-12-10** : essai sur le premier profil de la grille ; enchaînement par la campagne codé.
- **2026-12-10** : H2.3 alignée sur la règle de H1.3 du 2026-12-03 : échec seulement si l'IC de la couverture est entièrement hors de [90 % ; 98 %], et H2.3 ne rend pas une cellule indécise (seule H2.2 le peut).
- **2026-12-10** : fichiers minimaux sur le bucket : `banque-resume.json` et `profils.json` retirés (relus par aucun script, recalculables à partir de `plan.json` et `banque.json`) ; `bank-summary.js` devient `simulated-bank.js`.
- **2026-12-10** : liste d'acquis fournie (`plans/skillsId.json`, 181 entrées, 153 acquis distincts) et copiée dans le plan `plans/20261210/famille-2.json` sous le profil `profil-1` (scénario F2-S1).
- **2026-12-10** : paramétrage actuel (−3, 0,5) ; grille de θ de la famille 1 (25 cellules) ; liste d'acquis dans le plan ; complément de la famille 1 (au plus 19 cellules) ; enchaînement par la campagne ; dépendances levées.
- **2026-12-02** : « seau » remplacé par « bucket ».
- **2026-12-01** : compléments de la famille 1 lancés avec `--kind complement-appariement` et identifiés par UUID.
- **2026-11-30** : création.
