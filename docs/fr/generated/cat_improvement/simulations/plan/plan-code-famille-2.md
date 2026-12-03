# Plan de code : famille 2 (acquis à des positions imposées)

Statut : **rédigé ; dépend de la branche qui transmet les acquis du profil**

- **But :** ce qu'il faut ajouter au code de la famille 1 pour la famille 2.
- **Principe :** **même script** de simulation et **même script** d'analyse que la famille 1 ; seuls le fichier de plan et quelques modules changent. Tout ce qui n'est pas précisé ici suit le [plan de code de la famille 1](plan-code-famille-1.md) (review app, bucket S3, rien sur le disque, Node, `jstat`, page HTML).

Documents liés :

- [Plan de simulation](plan-simulation-famille-2.md)
- [Plan d'analyse](plan-analyse-famille-2.md)
- [Plan de code de la famille 1](plan-code-famille-1.md)

## Sommaire

1. [Ce qui change](#1-ce-qui-change)
2. [Fichier de plan de simulation](#2-fichier-de-plan-de-simulation)
3. [Simulation](#3-simulation)
4. [Analyse](#4-analyse)
5. [Tests](#5-tests)
6. [Ordre de réalisation](#6-ordre-de-réalisation)
7. [Risques](#7-risques)
8. [Questions ouvertes](#8-questions-ouvertes)

---

## 1. Ce qui change

| Partie | Famille 1 | Ajout pour la famille 2 |
|---|---|---|
| Fichier de plan | Grille, surcharges de configuration | Profil(s) cible(s) ; positions imposées dans les surcharges |
| Simulation | Usecase sans acquis | Acquis du profil transmis à l'algorithme (autre branche) |
| Format enregistré | Déjà avec `skillId` | Identifiant du profil par passation |
| Analyse | Indicateurs par cellule | Positions servies et causes ; appariement avec la famille 1 ; non-infériorité |

## 2. Fichier de plan de simulation

- **Profil cible : paramètre du plan** (décidé le 2026-11-30). Forme **pas encore définie** ; le plan prévoit une clé `targetProfiles` et une seule fonction pour la résoudre :

```json
{
  "name": "famille-2",
  "referenceAnalysisId": "<UUID de l'analyse finale de la famille 1>",
  "locale": "fr-fr",
  "accessibilityAdjustmentNeeded": false,
  "challengesConfiguration": {
    "maximumAssessmentLength": 20,
    "challengesBetweenSameCompetence": 6,
    "limitToOneQuestionPerTube": false,
    "enablePassageByAllCompetences": false,
    "defaultProbabilityToPickChallenge": 51,
    "earlyStopConsecutiveFailures": null,
    "earlyStopMinimumLength": null,
    "earlyStopCapacityThreshold": null,
    "earlyStopConfidence": null,
    "questionNumberToPickFromSkillList": [4, 9, 14, 19]
  },
  "targetProfiles": [
    { "id": "<identifiant>", "definition": "<forme à définir>" }
  ],
  "grid": {
    "initialCapacity": ["<retenu en famille 1>"],
    "variationPercent": ["<retenu en famille 1>"],
    "targetProfileId": ["<identifiant>"],
    "capacity": { "from": -7, "to": 7, "step": 0.5 }
  }
}
```

- `referenceAnalysisId` (décidé le 2026-12-01, à la place d'un nom de plan) : UUID de l'analyse finale de la famille 1.
  - Son manifeste donne le paramétrage retenu (vérifié contre `initialCapacity` et `variationPercent` de la grille) et les UUID des lancements de la famille 1 à utiliser comme référence.
- `targetProfileId` dans la grille : un profil par cellule ; plusieurs profils = plusieurs valeurs.
- **La graine ne dépend pas du profil** (ni du plan) : une passation de la famille 2 est appariée à celle de la famille 1, quel que soit le profil.

## 3. Simulation

### 3.1 Fonctions pures

| Module | Fonction | Rôle |
|---|---|---|
| `target-profile.js` | `resolveTargetProfileSkills({ definition, bankSkills })` | Acquis du profil, à partir de sa définition ; seule fonction à adapter quand la forme sera fixée |
| | `summarizeTargetProfile({ skills, challenges })` | Étape E2 : acquis avec questions calibrées, difficultés, compétences couvertes |
| `simulation-plan.js` | `parseSimulationPlan(json)` (existant) | Accepte `targetProfiles`, `referenceAnalysisId`, et `questionNumberToPickFromSkillList` sous forme de liste |
| `passation-record.js` | `toPassationRecord(...)` (existant) | Ajoute `targetProfileId` |

- `buildChallengesConfiguration` (famille 1) : la liste `questionNumberToPickFromSkillList` est conservée telle quelle (seul `null` supprime la clé).

### 3.2 Couche d'effets

- **Profil** : si la forme retenue est un identifiant en base, lecture des tables des profils cibles (`target-profile_tubes`, puis `learningcontent.tubes`, C10 bis) ; sinon, rien à lire.
- **Acquis transmis à l'algorithme** : par la fonctionnalité de **l'autre branche** (décidé le 2026-11-30).
  - Un seul point du script appelle le usecase : c'est là que les acquis sont passés, sous la forme attendue par cette branche.
  - À vérifier à son arrivée : nom du paramètre, forme (acquis, identifiants), transmission jusqu'à `getPossibleNextChallenges({ skills })`.
- **Dépôts supplémentaires sur le bucket** : `profil.json` (résumé E2) et le plan avec les acquis résolus de chaque profil, sous `simulations/<simulationId>/`.
- **Complément de la famille 1** (temps 2) : aucun code nouveau ; le script de simulation est relancé avec le plan de la famille 1 et la liste des cellules à compléter.

## 4. Analyse

- **Même script** qu'en famille 1, avec un nouveau jeu d'indicateurs, choisi d'après le plan (présence de `targetProfiles`).

| Module | Fonctions pures | Rôle |
|---|---|---|
| `imposed-positions.js` | `getServedPositions({ answers, positions, profileSkillIds })` | I1 : pour chaque position imposée, servie ou non |
| | `getUnservedCause({ answers, position, profileSkills, bank, gap })` | I5 : écart, acquis épuisés ou autre |
| | `countProfileSkillsSeen({ answers, profileSkillIds })` | I4 |
| `pairing.js` | `pairPassations({ familyTwoPassations, referencePassations })` | Associe chaque passation à sa référence (même θ, même numéro) ; vérifie que les graines sont égales |
| | `computePairedCosts(pairs)` | dᵢ = \|eᵢ\| − \|e'ᵢ\| |
| `statistics.js` (existant) | `computeMeanConfidenceInterval(costs, confidence)` | IC de d̄ ; la borne haute sert au test de non-infériorité |
| `decisions.js` (existant) | `buildCellVerdicts(...)`, `isUndecidedCell(...)` | Ajout de H2.1 (constat), H2.2 (non-infériorité), H2.3 |
| `chart-data.js` (existant) | `buildChartData(...)` | Courbes de la famille 2 |

- **Seuils** ajoutés à `thresholds.js` : positions servies 100 % ; marge de non-infériorité 0,1 ; couverture 90–98 %.
- **Lecture des références** : passations des lancements cités par l'analyse finale de la famille 1 (`referenceAnalysisId`), plus les lancements de complément pour l'appariement (`--referenceSimulationIds`) ; filtrées sur le paramétrage retenu ; lues en flux et réduites à (θ, numéro, \|e'\|, graine) pour l'appariement.
- **Analyse intermédiaire** : produit aussi la liste des cellules de la famille 1 à compléter.
- **Paramètres du script d'analyse** : `--simulationIds` (lancements de la famille 2), `--referenceSimulationIds` (compléments de la famille 1), `--stage`.
- **Sorties** sur le bucket : `analyses/<analysisId>/resultats.json`, `analyses/<analysisId>/rapport.html`, avec le manifeste ; le manifeste cite `referenceAnalysisId` et tous les UUID lus.

## 5. Tests

- `resolveTargetProfileSkills` : à écrire quand la forme du profil sera fixée.
- `getServedPositions` : passations construites à la main (toutes servies, aucune, une position sur deux).
- `getUnservedCause` : un cas par cause (compétences du profil dans les 6 dernières réponses ; acquis du profil tous vus ; autre).
- `pairPassations` : appariement complet ; passation sans référence signalée ; graines différentes refusées.
- `computePairedCosts` et non-infériorité : données synthétiques avec un coût connu (0, 0,05, 0,2).
- **Rejeu** : une passation de la famille 2 sans positions imposées (liste vide) est identique à celle de la famille 1 de même graine.

## 6. Ordre de réalisation

| Ordre | Tâche | Attend |
|---|---|---|
| 1 | Fonctions pures de l'analyse (positions, causes, appariement, non-infériorité) et tests | — |
| 2 | Plan : `targetProfiles`, `referenceAnalysisId` ; `targetProfileId` dans les passations | — |
| 3 | `resolveTargetProfileSkills`, `summarizeTargetProfile` | Forme du profil |
| 4 | Transmission des acquis au usecase | Autre branche |
| 5 | Essai (E1), contrôle du profil (E2) | Résultats de la famille 1, profil |
| 6 | Temps 1, analyse intermédiaire, temps 2 (avec compléments de la famille 1), analyse finale | — |

- Les étapes 1 et 2 peuvent se faire dès que le code de la famille 1 existe.

## 7. Risques

- **Forme des acquis dans l'autre branche** : si elle diffère de ce qu'attend `resolveTargetProfileSkills`, seul le point d'appel du usecase est à adapter.
- **Profil sans questions calibrées** : la règle revient toujours à toutes les questions ; détecté à l'étape E2, avant de simuler.
- **Références manquantes** : si les passations de la famille 1 ont été supprimées du bucket, l'appariement est impossible ; les garder jusqu'à la fin de la famille 2.

## 8. Questions ouvertes

- **Forme du profil** (identifiant en base, sujets, acquis) : pas encore définie.

---

## Changelog

- **2026-12-02** : « seau » remplacé par « bucket ».
- **2026-12-01** : liens par UUID : `referenceAnalysisId` (analyse finale de la famille 1) remplace `referencePlanName` ; compléments de la famille 1 passés par `--referenceSimulationIds` ; sorties rangées sous `analyses/<analysisId>/`.
- **2026-11-30** : création.
