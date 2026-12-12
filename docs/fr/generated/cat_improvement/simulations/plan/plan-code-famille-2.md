# Plan de code : famille 2 (acquis à des positions imposées)

Statut : **rédigé ; mis à jour le 2026-12-10 (décisions de lancement, `skillIds` disponible) ; prêt à coder**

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
| Simulation | Usecase sans acquis | Acquis du profil transmis en `skillIds` (paramètre du usecase, branche de base) |
| Format enregistré | Déjà avec `skillId` | Identifiant du profil par passation |
| Analyse | Indicateurs par cellule | Positions servies et causes ; appariement avec la famille 1 ; non-infériorité |
| Campagne | 6 étapes | Contrôle du profil ; complément de la famille 1 au temps 2 ; référence de la famille 1 |

## 2. Fichier de plan de simulation

- **Profil cible : paramètre du plan** (décidé le 2026-11-30), **sous forme de liste d'acquis copiée dans le plan** (décidé le 2026-12-10, plutôt qu'une référence à un fichier) :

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
    { "id": "<nom court>", "skillIds": ["rec…", "rec…"] }
  ],
  "grid": {
    "initialCapacity": [-3],
    "variationPercent": [0.5],
    "targetProfileId": ["<nom court>"],
    "capacity": { "fromBank": { "rank": 10 }, "step": 0.5 }
  }
}
```

- **Paramétrage actuel** (−3, 0,5 ; décidé le 2026-12-10) et **grille de θ de la famille 1** (`fromBank`, rang 10 ; version 23 : θ de −4 à 8).
- `referenceAnalysisId` (décidé le 2026-12-01, à la place d'un nom de plan) : UUID de l'analyse finale de la famille 1 (`69f66b6f-e250-4dae-8678-8c12baa1fff1`).
  - Ses résultats donnent les UUID des lancements de la famille 1 (`simulationIds`) et le nombre de passations de chaque cellule de référence ;
  - le script vérifie que chaque cellule de la famille 2 (sans `targetProfileId`) existe dans la référence : même θ, même départ, même `variationPercent`, même version.
- `targetProfileId` dans la grille : un profil par cellule ; plusieurs profils = plusieurs valeurs.
- **La graine ne dépend pas du profil** (ni du plan) : une passation de la famille 2 est appariée à celle de la famille 1, quel que soit le profil.

## 3. Simulation

### 3.1 Fonctions pures

| Module | Fonction | Rôle |
|---|---|---|
| `target-profile.js` | `findTargetProfileSkillIds({ targetProfiles, targetProfileId })` | Liste d'acquis de la cellule ; erreur si le profil est inconnu |
| | `summarizeTargetProfile({ targetProfile, challenges })` | Étape E2 : nombre d'acquis avec au moins une question calibrée (log, arrêt du lancement si aucun) |
| `simulate-passation.js` (existant) | `simulatePassation(...)` | Passe `skillIds` au usecase (absent en famille 1) |
| `simulation-plan.js` | `parseSimulationPlan(json)` (existant) | Accepte `targetProfiles`, `referenceAnalysisId`, et `questionNumberToPickFromSkillList` sous forme de liste |
| `passation-record.js` | `toPassationRecord(...)` (existant) | Ajoute `targetProfileId` |

- `buildChallengesConfiguration` (famille 1) : la liste `questionNumberToPickFromSkillList` est conservée telle quelle ; `null` la désactive (accepté par la configuration depuis `f0151efc00`).
- `targetProfileId` est une clé de la grille, pas un réglage de l'algorithme : ajoutée aux clés propres aux cellules (comme `capacity`).

### 3.2 Couche d'effets

- **Profil** : rien à lire en base, la liste d'acquis est dans le plan.
- **Acquis transmis à l'algorithme** : paramètre `skillIds` du usecase `simulateFlashAssessmentScenario` (`2ad60c8e76`).
  - Vérifié le 2026-12-10 : transformé en `{ id }`, passé par la stratégie à `getPossibleNextChallenges({ skills })` ; la règle filtre sur `challenge.skill.id`.
  - Un seul point du script appelle le usecase (`simulate-passation.js`) : c'est là que `skillIds` est passé.
- **Avertissement de repli masqué** (2026-12-10) : la règle écrit un `logger.warn` par position non servie (des milliers de lignes) ; `fallback-warnings.js` le masque pendant les lots et une seule ligne en donne le nombre. Les positions non servies sont mesurées par l'analyse (I1, I5).
- **Aucun dépôt supplémentaire sur le bucket** (décidé le 2026-12-10 : fichiers minimaux) : les acquis du profil sont dans `plan.json`, la banque simulée dans `banque.json` ; l'analyse en tire tout le reste.
- **Complément de la famille 1** (temps 2) : pas de nouveau script ; le script de simulation est relancé avec le plan de la famille 1 et la liste des cellules à compléter, par la campagne.

### 3.3 Campagne

- **Même script** `run-campaign`, une commande `--campaignId` par étape (décidé le 2026-12-10) ; les étapes dépendent de la famille, lue dans le plan (présence de `targetProfiles`).
- **Étapes de la famille 2** : essai → analyse de l'essai (avec le contrôle du profil, E2) → temps 1 → analyse intermédiaire → temps 2 de la famille 2 → complément de la famille 1 (sauté si aucune cellule) → analyse finale.
- **Création** : `--planKey`, `--versionId` ; la campagne lit `referenceAnalysisId` dans le plan et enregistre `reference` : l'analyse de la famille 1 et le plan de ses lancements (`planKeys` de ses résultats, un seul accepté), pour lancer le complément.
- **Complément** : lancement `complement-appariement` avec le plan de la famille 1, passations 200 à 500, `--fromAnalysisId` de l'analyse intermédiaire ; il lit `cellules-famille-1-a-completer.json` ; sauté si le résumé de cette analyse compte 0 jumelle.
- **Essai** : sur le premier profil de la grille seulement (θ le plus bas, le plus proche de 0, le plus haut).

## 4. Analyse

- **Même script** qu'en famille 1, avec un nouveau jeu d'indicateurs, choisi d'après le plan (présence de `targetProfiles`).

| Module | Fonctions pures | Rôle |
|---|---|---|
| `imposed-positions.js` | `describeImposedPositions({ answers, positions, profileSkillIds, bankEntries, competenceGap })` | I1 : pour chaque position imposée atteinte, servie ou non, difficulté de la question |
| | `findUnservedCause({ previousAnswers, profileSkillIds, bankEntries, competenceGap })` | I5 : acquis épuisés, écart ou autre, dans l'ordre des règles de l'algorithme |
| | `countProfileSkillsSeen`, `toImposedPositionFeatures` | I4 ; partie famille 2 des caractéristiques d'une passation |
| `pairing.js` | `toReferenceCellKey(cell)`, `pairPassations({ passations, referencePassations })` | Cellule de la famille 1 (sans profil) ; appariement par numéro de passation, graines vérifiées |
| | `computePairedCost(pair)` | dᵢ = \|eᵢ\| − \|e'ᵢ\| |
| `imposed-positions-statistics.js` | `summarizeImposedPositionsCell(...)` | I1 à I5, verdicts H2.1 à H2.3, indécision (H2.2 seule) |
| | `summarizeTargetProfileCells(cells, referenceRange)` | Pour un profil et un paramétrage (`groupCellsBySetting`, `family-2-outputs.js`) : profil acceptable sur la bande de validité de la famille 1 (`findReferenceValidityRange`, lue dans `resultats.json` de la référence), plage tenue autour de θ = 0, échecs par θ marqués dans ou hors de la bande |
| `required-passations.js` | `estimatePassationsForMean`, `estimatePassationsForProportion`, `isDecidedOnLowerBound`, `isDecidedOnUpperBound`, `combineRequiredPassations` (2026-12-12) | Passations pour conclure, estimées sur les résultats, communes aux familles 1 à 3 (`passationsToDecide` des cellules) ; `findFamily2PassationsToConclude`, `listFamily2UndecidedFailures` dans la page |
| `intervals.js` | `isWithin`, `overlaps`, `straddles` | Règles d'intervalle communes aux familles 1 et 2 (sorties de `cell-statistics.js`) |
| `chart-data.js` (existant) | `buildChartData(...)` | Courbes de la famille 2 |

- **Seuils** ajoutés à `thresholds.js` (`FAMILY_2_THRESHOLDS`) : positions servies 100 % ; marge de non-infériorité 0,1 ; couverture 90–98 % (règle du chevauchement).
- **Lecture des références** : passations des lancements cités par l'analyse finale de la famille 1 (`referenceAnalysisId`), plus les lancements de complément pour l'appariement (`--referenceSimulationIds`) ; filtrées sur les paramétrages du plan ; lues en flux et réduites à (θ, numéro, \|e'\|, graine) pour l'appariement.
- **Analyse intermédiaire** : produit aussi la liste des cellules de la famille 1 à compléter, `cellules-famille-1-a-completer.json` (même format `{ cellKeys }`, plus `targetCount` et le nombre de passations de chaque jumelle) : jumelles des cellules indécises restées sous 500 passations.
- **Garde-fous** : plan de la famille 2 sans `referenceAnalysisId` refusé ; cellule de la famille 2 sans jumelle dans la référence refusée (2026-12-10, revue) ; référence simulée sur une autre version refusée ; passations sans jumelle ou de graine différente signalées dans les contrôles (`pairing`) et dans la page, H2.2 ne portant que sur les paires.
- **Page** (`family-2-results-html.js`) : organisée comme celle de la famille 1 (2026-12-11) : onglets Résumé (ce qui a été fait, décision, comment lire, hypothèses, indicateurs), Synthèse et contrôles, Cellules, Graphiques (six courbes, I1 à I5 et difficulté imposée, chacune avec ses clés de lecture) ; graphiques de taille fixe, sans facette, dessinés à l'ouverture de l'onglet ; une couleur par profil et paramétrage plutôt qu'un filtre (I1 : trait par paramétrage ; I5 : une barre par paramétrage).
- **Paramètres du script d'analyse** : `--simulationIds` (lancements de la famille 2), `--referenceSimulationIds` (compléments de la famille 1), `--referenceTargetCount` (passations visées au temps 2, 500 par défaut), `--stage` ; fournis par la campagne.
- **Comparaison descriptive avec la famille 1** (2026-12-10, revue) : biais, part à ±1 et couverture calculés sur les seules passations appariées des deux familles.
- **Sorties** sur le bucket : `analyses/<analysisId>/resultats.json`, `analyses/<analysisId>/rapport.html`, avec le manifeste ; le manifeste cite `referenceAnalysisId` et tous les UUID lus.

## 5. Tests

- `findTargetProfileSkillIds`, `summarizeTargetProfile` : liste factice (les vraies listes ne sont pas encore fournies).
- Campagne : enchaînement complet de la famille 2 sur faux bucket, avec et sans complément de la famille 1.
- `getServedPositions` : passations construites à la main (toutes servies, aucune, une position sur deux).
- `getUnservedCause` : un cas par cause (compétences du profil dans les 6 dernières réponses ; acquis du profil tous vus ; autre).
- `pairPassations` : appariement complet ; passation sans référence signalée ; graines différentes refusées.
- `computePairedCosts` et non-infériorité : données synthétiques avec un coût connu (0, 0,05, 0,2).
- **Rejeu** : une passation de la famille 2 sans positions imposées (liste vide) est identique à celle de la famille 1 de même graine.

## 6. Ordre de réalisation

| Ordre | Tâche | Attend |
|---|---|---|
| 1 | Plan : `targetProfiles`, `referenceAnalysisId`, `targetProfileId` dans la grille et les passations | **Fait** le 2026-12-10 |
| 2 | `findTargetProfileSkillIds`, `skillIds` passé au usecase ; test de rejeu (liste vide = famille 1) | **Fait** le 2026-12-10 |
| 3 | `summarizeTargetProfile` (E2) : ligne de log, arrêt si un profil n'a aucune question calibrée | **Fait** le 2026-12-10 |
| 4 | Fonctions pures de l'analyse (positions, causes, appariement, non-infériorité) et tests | **Fait** le 2026-12-10 |
| 5 | Analyse : lecture des références, indicateurs, page des résultats | **Fait** le 2026-12-10 |
| 6 | Campagne de la famille 2 (complément de la famille 1 compris) | **Fait** le 2026-12-10 |
| 7 | Essai, campagne complète | Plan JSON écrit le 2026-12-10 (`plans/20261210/famille-2.json`) |

- Les tests utilisent une liste factice ; le plan réel porte `profil-1` (153 acquis).

## 7. Risques

- **Acquis absents de la banque** (liste fournie à la main) : signalés par le contrôle du profil (E2), avant de simuler.
- **Profil sans questions calibrées** : la règle revient toujours à toutes les questions ; détecté à l'étape E2, avant de simuler.
- **Références manquantes** : si les passations de la famille 1 ont été supprimées du bucket, l'appariement est impossible ; les garder jusqu'à la fin de la famille 2.

## 8. Questions ouvertes

- **Forme du profil** : tranchée le 2026-12-10 (liste d'acquis).
- **Autres profils** : éventuels, à fournir par l'utilisateur.

---

## Changelog

- **2026-12-12** : `required-passations.js` ; `passationsToDecide` dans les cellules des familles 1 et 2 ; bandeau et colonne « Passations pour conclure » dans la page de la famille 2.
- **2026-12-11** : plusieurs paramétrages par plan (départs −3, 0, 3) : décisions par profil et paramétrage dans `resultats.json` (`profiles[].setting`), bande de la famille 1 cherchée pour chacun (`groupCellsBySetting`, `referenceResults`) ; page : colonne « Paramétrage », une série par profil et paramétrage.
- **2026-12-11** : `--chainSteps` enchaîne aussi les étapes de la famille 2, complément de la famille 1 compris (voir le plan de code de la famille 1).
- **2026-12-11** : page : graphiques par `charts-client-html.js`, commun aux familles 2 et 3 (agrandissement au clic, infobulle dans l'agrandissement, export PNG et SVG, couleurs du thème clair ou sombre) ; paramètres par `simulation-parameters-html.js` ; titres de légendes et axes avec leur unité.
- **2026-12-11** : profil jugé sur la bande de validité de la famille 1 pour le même paramétrage (décidé le 2026-12-11) : acceptable si toutes ses cellules y réussissent ; les échecs hors de cette bande sont listés, hors verdict.
- **2026-12-11** : page des résultats : paramètres fixes et paramètres qui varient en tête du résumé (comme la famille 1) ; décision détaillée par profil (bande de validité de la famille 1, échecs dans et hors de la bande avec le nom des hypothèses, plage tenue) ; bandeau si l'analyse a été calculée avec d'anciennes règles ; `render-results-page-locally.js` produit la page de la famille 2.
- **2026-12-11** : `render-results-page.js --analysisId <UUID>` régénère aussi la page de la famille 2 et de la famille 3 à partir de `resultats.json`, sans relancer l'analyse.
- **2026-12-11** : page des résultats organisée comme celle de la famille 1 : onglets (résumé de ce qui a été fait, décision, comment lire, hypothèses, indicateurs ; synthèse et contrôles ; cellules ; graphiques avec clés de lecture), graphiques de taille fixe, sans facette (le graphique I5 ne s'affichait pas).
- **2026-12-10** : revue de code de la famille 2 : jumelle absente refusée, famille 1 comparée sur les passations appariées (biais, ±1, couverture), médiane pour I4, nombre de passations visé (`referenceTargetCount`) donné par la campagne.
- **2026-12-10** : étape 6 faite : campagne de la famille 2 (référence enregistrée à la création, complément de la famille 1, analyse finale avec le complément) ; essai sur le premier profil.
- **2026-12-10** : étape 5 faite : analyse de la famille 2 choisie d'après le plan, lecture des passations de la famille 1, cellules de la famille 1 à compléter, résultats et page.
- **2026-12-10** : étape 4 faite : positions imposées et causes, appariement, statistiques par cellule et décision par profil ; tableau de la section 4 mis à jour.
- **2026-12-10** : fichiers minimaux sur le bucket : `banque-resume.json` et `profils.json` retirés (relus par aucun script, recalculables à partir de `plan.json` et `banque.json`) ; `bank-summary.js` devient `simulated-bank.js`.
- **2026-12-10** : étape 3 faite : contrôle du profil au lancement de la simulation, plutôt qu'à l'analyse de l'essai.
- **2026-12-10** : avertissement de repli de la règle masqué pendant les simulations (section 3.2).
- **2026-12-10** : étapes 1 et 2 faites (plan et acquis transmis) ; le plan refuse des positions imposées sans profil dans la grille.
- **2026-12-10** : liste d'acquis fournie (`plans/skillsId.json`, 181 entrées, 153 acquis distincts) et copiée dans le plan `plans/20261210/famille-2.json` sous le profil `profil-1` (scénario F2-S1).
- **2026-12-10** : `skillIds` du usecase (branche de base) ; profil = liste d'acquis ; paramétrage actuel et grille de la famille 1 ; campagne de la famille 2 (section 3.3) ; ordre de réalisation revu, tout codable avant les listes.
- **2026-12-02** : « seau » remplacé par « bucket ».
- **2026-12-01** : liens par UUID : `referenceAnalysisId` (analyse finale de la famille 1) remplace `referencePlanName` ; compléments de la famille 1 passés par `--referenceSimulationIds` ; sorties rangées sous `analyses/<analysisId>/`.
- **2026-11-30** : création.
