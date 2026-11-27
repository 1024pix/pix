# Plan côté code : simulations, analyse statistique et rapport de R4

Ce document décrit le code à écrire pour exécuter le [plan de validation du diagnostic](./plan-validation-r4-diag.md) et les simulations de certification décrites dans [scenarios-simulation-r4-diag.md](./scenario/scenarios-simulation-r4-diag.md).

Branche : `poc-diag-simulation-r4` (partie de `pix-25233-poc-diag-next-gen`).

## À trancher avant de coder

| # | Question | Options | Impact |
|---|---|---|---|
| 1 | **Emplacement** du code | `api/src/certification/evaluation/scripts/r4-simulation/` (convention du dépôt, contrôlé par le lint et `depcruise`), ou un dossier à part, hors code de production | Arborescence de la [section 3](#3-architecture), imports, CI |
| 2 | **Langage** | JavaScript avec JSDoc, comme le contexte `evaluation`, ou TypeScript | Tous les modules du noyau et les scripts |
| 3 | **σ** : quelle version de certification et quelle période pour `assessment-results.capacity` ? Ne garder que le dernier résultat de chaque certification ? | Version et période à fixer ; dernier résultat seulement (proposé) | δ, donc θ₊, θ₋ et toute la validation |
| 4 | **Route du simulateur** : étendre la route (P3) maintenant, ou plus tard ? | Maintenant : les équipes du diagnostic en profitent ; plus tard : le POC n'en a pas besoin | Commits supplémentaires, revue du code de production |
| 5 | **Format du rapport** : markdown et SVG suffisent-ils, ou faut-il aussi un export CSV pour un outil de traitement de données ? | Markdown et SVG (proposé) ; plus CSV | Script `report` |

## Sommaire

1. [Principes](#1-principes)
2. [Ce qu'on réutilise du code existant](#2-ce-quon-réutilise-du-code-existant)
3. [Architecture](#3-architecture)
4. [Modifications du code de production](#4-modifications-du-code-de-production)
5. [Noyau pur : modules](#5-noyau-pur--modules)
6. [Coque : scripts](#6-coque--scripts)
7. [Formats de fichiers](#7-formats-de-fichiers)
8. [Analyse statistique](#8-analyse-statistique)
9. [Rapport](#9-rapport)
10. [Tests](#10-tests)
11. [Découpage en commits](#11-découpage-en-commits)
12. [Volumes et temps de calcul](#12-volumes-et-temps-de-calcul)

---

## 1. Principes

- **Noyau pur, coque fine.** Toute la logique (plan d'expérience, tirages, simulation, évaluation de R4, statistiques, rendu) est faite de fonctions pures. Les effets de bord (base de données, fichiers, appels HTTP, horloge, aléatoire non initialisé) sont confinés aux scripts.
- **Le vrai code de l'algorithme.** Les simulations utilisent `FlashAssessmentAlgorithm`, `flash.js`, les règles de sélection et `early-stop.js` tels quels, pas une réimplémentation.
- **Reproductible.** Toute passation est entièrement déterminée par : l'instantané de la banque, la configuration, le θ réel et une graine. Chaque fichier de sortie porte le SHA git, la graine de série et l'empreinte des entrées.
- **Hors ligne après l'export.** Une fois la banque exportée, simulation, analyse et rapport tournent sans base de données.
- **Séparation réglage / validation.** Les séries de graines « R » (réglage) et « V » (validation, commune aux phases 1, 2 et 3) sont disjointes. La série V peut être simulée en même temps que R, mais elle ne peut être analysée qu'avec un fichier de sélection figé.
- **Ne simuler que ce qui ne se déduit pas.** Voir les principes M1 à M6 du [plan de validation](./plan-validation-r4-diag.md) §3.4 : R4 a posteriori, troncature des passations de 20 questions, faisabilité tirée du réglage, série V commune, condition « sans règle » partagée, embranchement pour `variationPercent`.

---

## 2. Ce qu'on réutilise du code existant

| Élément | Fichier | Usage |
|---|---|---|
| `FlashAssessmentAlgorithm` | `certification/evaluation/domain/models/FlashAssessmentAlgorithm.js` | Sélection des questions, R4, règle des acquis |
| `flash.js` | `certification/evaluation/domain/services/algorithm-methods/flash.js` | Capacité et `errorRate` |
| `AssessmentSimulator` et `AssessmentSimulatorSingleMeasureStrategy` | `certification/evaluation/domain/models/` | Boucle de simulation. Le choix de question (`pickChallenge`) et le tirage de réponse (`pickAnswerStatus`) sont **déjà injectables** : on y branche les tirages graines et appariés |
| `shouldStopEarly` et les autres fonctions de R4 | `certification/evaluation/domain/services/algorithm-methods/early-stop.js` | Évaluation a posteriori |
| `FlashAssessmentAlgorithmConfiguration` | `certification/shared/domain/models/` | Validation des 4 variantes et des configurations de R4 |
| `calibratedChallengeRepository.findActiveFlashCompatible` | `certification/evaluation/infrastructure/repositories/` | Export de la banque |
| `skillRepository` | `shared/infrastructure/repositories/skill-repository.js` | Niveau des acquis (`skillDto.level`), nécessaire pour θ_seuil |
| `assessment-results.capacity` et `versionId` | base de données | σ des capacités de certification v3 |
| Route `POST /api/scenario-simulator` | `certification/evaluation/application/` | Simulations de certification et contrôle de cohérence |
| `Script` et `ScriptRunner` | `shared/application/scripts/` | Convention des scripts du dépôt |

**Ce qui manque :**

- la stratégie de simulation ne transmet pas `skills` à `getPossibleNextChallenges` : la règle des acquis plante ;
- `pick-challenge-service` (`random.binaryTreeRandom`) et `pickAnswerStatusForCapacity` utilisent `Math.random` : impossible d'apparier les tirages ou de rejouer une passation.

---

## 3. Architecture

```
api/src/certification/evaluation/scripts/r4-simulation/
├── core/                                ← fonctions pures, testées unitairement
│   ├── seeded-random.js                 générateur graine, dérivation de graines
│   ├── challenge-picker.js              équivalent graine de binaryTreeRandom
│   ├── answer-model.js                  tirages appariés (un nombre uniforme par épreuve)
│   ├── capacity-threshold.js            θ_seuil (15 % au niveau 1), δ
│   ├── synthetic-profiles.js            PS-facile, PS-difficile, PS-étroit
│   ├── experiment-plan.js               variantes × θ × séries → liste de jobs
│   ├── scenario-simulator-payloads.js   jobs → corps JSON de la route
│   ├── simulate-assessment.js           une passation avec le vrai algorithme → historique
│   ├── r4-grid.js                       96 configurations (+ repli), dédoublonnage
│   ├── early-stop-evaluation.js         findStopStep, évaluation a posteriori
│   ├── aggregation.js                   comptes FA / AR, distributions, biais
│   ├── statistics.js                    Clopper-Pearson, puissance, TOST, bêta incomplète
│   ├── selection.js                     éligibilité, « la plus sûre », repli, monotonie
│   └── report/
│       ├── markdown-report.js           rapport complet en markdown
│       └── svg-charts.js                courbes d'arrêt, Pareto, carte de chaleur, biais
├── export-r4-simulation-inputs.script.js
├── generate-r4-simulation-plan.script.js
├── run-r4-simulation.script.js
├── call-scenario-simulator.script.js
├── analyze-r4-simulation.script.js
└── report-r4-simulation.script.js

api/tests/certification/evaluation/unit/scripts/r4-simulation/core/…        ← un fichier de test par module
api/tests/certification/evaluation/integration/scripts/r4-simulation/…      ← chaîne complète sur une petite banque
```

**Flux des données :**

```mermaid
flowchart LR
  DB[(Base Pix et LCMS)] -->|export| IN[inputs.json<br/>banque, acquis, niveaux, σ]
  IN -->|generate-plan| JOBS[jobs.ndjson]
  JOBS -->|payloads| PAY[payloads/*.json] -->|call-scenario-simulator| API[/POST /api/scenario-simulator/] --> HR[histories-route/*.ndjson]
  JOBS -->|run| H[histories/*.ndjson]
  H -->|analyze| RES[results.json<br/>selection.json]
  HR -->|analyze, contrôle de cohérence| RES
  RES -->|report| REP[rapport.md + *.svg]
```

---

## 4. Modifications du code de production

À garder minimales, chacune dans un commit avec ses tests.

| # | Modification | Fichier | Pourquoi |
|---|---|---|---|
| P1 | La stratégie accepte `skills` et le transmet à `getPossibleNextChallenges` | `AssessmentSimulatorSingleMeasureStrategy.js` | Sans cela, la règle des acquis plante en simulation (y compris via la route) |
| P2 | `questionNumberToPickFromSkillList` accepte `null` (`.allow(null)`), ou le builder ne le met plus à `null` | `FlashAssessmentAlgorithmConfiguration.js` ou `build-version.js` | Le builder de test produit une configuration invalide |
| P3 | *(optionnel)* La route accepte `skillIds` et `questionNumberToPickFromSkillList` | `scenario-simulator-route.js`, controller, usecase | Utile aux équipes du diagnostic, pas nécessaire au POC |

On ne modifie **pas** `pick-challenge-service` ni `pickAnswerStatusForCapacity` : les versions graines vivent dans le noyau du POC et sont injectées dans la stratégie.

---

## 5. Noyau pur : modules

### 5.1 `seeded-random.js`

- `createSeededRandom(seed) → () => number` : générateur mulberry32, qui renvoie un nombre dans [0, 1[.
  - C'est la seule fonction à état interne. Elle est créée et consommée dans une passation, jamais partagée.
- `deriveSeed(seriesSeed, ...keys) → number` : hachage stable (FNV-1a) de la série et des clés (θ, numéro du candidat, rôle, **numéro de question**). Il garantit des flux indépendants pour le choix des questions et les réponses.
  - La graine du choix de question dépend du **numéro de question**, pas seulement du candidat : deux conditions qui ont posé les mêmes questions jusqu'à t tirent le même nombre à t + 1. C'est ce qui rend l'embranchement (M6) exact.
  - Elle ne dépend **pas** de la variante ni du profil : le candidat n° i d'un point θ est le même partout (tirages appariés).

### 5.2 `challenge-picker.js`

- `createSeededChallengePicker({ probabilityToPickChallenge, random })` : même algorithme que `random.binaryTreeRandom` (premier élément avec une probabilité p, sinon on recommence sur le reste), avec un générateur injecté.
- Test : sur 100 000 tirages, la distribution des indices est la même que celle de `binaryTreeRandom` (test du khi-deux).

### 5.3 `answer-model.js` (tirages appariés)

- `drawChallengeUniforms({ challengeIds, random }) → Map<challengeId, u>` : un nombre uniforme par épreuve de la banque, tiré une seule fois par candidat.
- `createPairedAnswerPicker({ trueCapacity, challengeUniforms }) → ({ nextChallenge }) => 'ok' | 'ko'` : le candidat réussit si u < P_2PL(θ, a, b).
- Le même candidat (mêmes `challengeUniforms`) répond donc pareil à une épreuve donnée, quelles que soient la variante ou la règle. C'est ce qui rend la phase 2 (avec ou sans règle des acquis) appariée.

### 5.4 `capacity-threshold.js`

- `selectLevelOneChallenges({ challenges, skillLevelsById }) → CalibratedChallenge[]`.
- `meanSuccessProbability({ capacity, challenges }) → number` : moyenne par épreuve de P_2PL.
- `findCapacityThreshold({ challenges, targetSuccessRate = 0.15, lowerBound = -9, upperBound = 9, tolerance = 1e-6 }) → number` : dichotomie.
- `computeIndifferenceHalfWidth({ capacityStandardDeviation, factor = 0.3 }) → number` : δ.

### 5.5 `synthetic-profiles.js`

- `buildEasyProfile`, `buildHardProfile`, `buildNarrowProfile({ challenges, skillLevelsById })` → liste d'acquis, selon les définitions du plan de validation (§5.2).
- `describeProfileCoverage({ profileSkills, challenges, capacityThreshold })` : acquis couverts, histogramme des difficultés, nombre de questions sous θ_seuil + 1, compétences couvertes.

### 5.6 `experiment-plan.js`

- `buildVersionVariants()` : produit cartésien départ {−6, −3} × `variationPercent` {0, 0,5}, avec `maximumAssessmentLength` = 20 et les paramètres communs. Chaque variante est validée en construisant une `FlashAssessmentAlgorithmConfiguration`.
- `buildCapacityPoints({ capacityThreshold, delta })` : points de réglage (θ_seuil + {−3δ … +3δ}, plus des points éloignés), en marquant θ₊ et θ₋.
- `buildSimulationJobs({ series, variants, capacityPoints, conditions, runsPerPoint })` → liste de jobs `{ jobId, series, variantId, condition, trueCapacity, candidateCount, seriesSeed }`. Il n'y a **pas de job par phase** : les phases sont des lectures différentes des mêmes historiques.
  - Série R : condition `sans-regle` uniquement, 13 points θ.
  - Série V : conditions `sans-regle`, `PS-facile`, `PS-difficile`, `PS-etroit` ; points θ₋ et θ₊ à 2 000, et 6 autres points à 500.
  - La condition `sans-regle` est générée **une fois par variante**, pas une fois par profil (M5).
  - Aucune longueur autre que 20 n'est générée (M2), et aucune configuration de R4 (M1).
- `phaseReadings` : table qui dit quelle phase lit quelles conditions et quels points (phase 1 : `sans-regle` à θ±, phase 2 : paires `sans-regle` / profil, phase 3 : profils à θ±).

### 5.7 `scenario-simulator-payloads.js`

- `toScenarioSimulatorPayload({ job, versionId, locale })` → corps de `POST /api/scenario-simulator` :

```json
{
  "versionId": 123,
  "locale": "fr-fr",
  "capacity": -4.83,
  "numberOfIterations": 500,
  "initialCapacity": -6,
  "variationPercent": 0,
  "stopAtChallenge": 20,
  "accessibilityAdjustmentNeeded": false
}
```

- Contraintes de la route à vérifier dans la fonction (erreur explicite sinon) : `capacity` dans [−8, 8], `initialCapacity` entier dans [−8, 8], `stopAtChallenge` ≤ 32 et ≤ `maximumAssessmentLength` de la version.
- **La route ne sait pas faire** : graines, tirages appariés, règle des acquis (tant que P3 n'est pas fait), `limitToOneQuestionPerTube` ou `challengesBetweenSameCompetence` différents de ceux de la version.
  - Elle sert donc aux **simulations de certification** et à un **contrôle de cohérence** de la phase 1 (même distribution de capacités finales que le script). Les phases du diagnostic passent par le script.

### 5.8 `simulate-assessment.js`

- `simulateAssessment({ challenges, configuration, skills, pickChallenge, pickAnswerStatus, flashAlgorithmService })` → historique :

```js
[{ step, challengeId, difficulty, discriminant, skillId, competenceId, isImposed, answerStatus, capacity, errorRate }]
```

- Il assemble `FlashAssessmentAlgorithm`, `AssessmentSimulatorSingleMeasureStrategy` (avec `skills`, voir P1) et `AssessmentSimulator`. C'est l'équivalent de `_simulation` du use case, sans accès à la base.
- R4 est **désactivée** pendant la simulation (`earlyStopConsecutiveFailures: null`) : elle est appliquée a posteriori.
- `isImposed` = la position fait partie de `questionNumberToPickFromSkillList` **et** l'épreuve choisie appartient au profil (sinon, la règle est revenue à toutes les questions, ce qui est compté à part).
- `simulateCandidate({ job, candidateIndex, bank, variant })` : dérive les graines, tire les nombres uniformes, construit les deux pickers et appelle `simulateAssessment`.
- `buildImposedPositions({ maximumAssessmentLength }) → number[]` : [⌊L/4⌋ − 1, ⌊2L/4⌋ − 1, ⌊3L/4⌋ − 1, L − 1] (arrondi inférieur), soit [4, 9, 14, 19] pour 20 et [3, 8, 12, 17] pour 18.
- `truncateHistory({ history, length }) → history` : garde les `length` premières questions. Sert à l'analyse de sensibilité à la longueur 16 (M2), dans toutes les conditions. Pour un historique simulé avec la règle des acquis, elle renvoie aussi `effectiveImposedPositions` (positions de 20 qui tiennent dans la longueur, par exemple [4, 9, 14] pour 16), différentes de `buildImposedPositions({ maximumAssessmentLength: length })`. L'analyse et le rapport affichent ces positions effectives et marquent ces résultats comme descriptifs (écart assumé, décision du 2026-11-27). Test : une passation simulée avec `maximumAssessmentLength` = 16 est identique à la troncature à 16 de la même passation simulée à 20.
- `simulateWithBranching({ baseHistory, variant, ... })` *(optimisation, M6)* : pour `variationPercent` = 0,5, rejoue `baseHistory` (simulée à 0) et ne reprend le calcul qu'à partir de la première question où le capage aurait modifié la capacité. Test : résultat identique à une simulation directe à 0,5, sur un échantillon de candidats. À n'implémenter que si le temps de calcul mesuré l'exige.

### 5.9 `r4-grid.js` et `early-stop-evaluation.js`

- `buildR4Grid()` : 96 configurations (k {3, 4, 5} × n_min {4, 6, 8, 10} × confiance {0,80 ; 0,90 ; 0,95 ; 0,99} × contrôle), plus les 24 du repli (confiance 0,995), **toujours évaluées** puisque cela ne coûte rien. Chaque configuration porte un marqueur `isFallback` que la sélection respecte.
- `deduplicateConfigurations(grid)` : regroupe les configurations équivalentes (n_min = 4 et n_min = 6 avec des contrôles à 6, 8, 10, 12, 14, 16, 18), soit 84 classes.
- `findStopStep({ history, r4Configuration, capacityThreshold })` : premier pas t < longueur du test où `shouldStopEarly` renvoie `true`, ou `null`. Il réutilise `early-stop.js` directement.
- `evaluateHistories({ histories, grid })` → pour chaque (passation, configuration) : pas d'arrêt, et si la série d'échecs contient des questions imposées.

### 5.10 `aggregation.js`

- `countStops({ evaluations, filter })` → `{ stopped, total }` par (phase, variante, profil, configuration, θ).
- `stopStepDistribution`, `savedQuestions`, `imposedFailureShare`.
- `pairedCapacityErrorDifferences({ withRule, withoutRule, trueCapacity })` → D = |θ̂_avec − θ| − |θ̂_sans − θ| par candidat (phase 2).

### 5.11 `statistics.js`

Voir [section 8](#8-analyse-statistique).

### 5.12 `selection.js`

- `isEligible({ countsByVariant, maxObservedFalseStopRate = 0.005, minObservedStopRate = 0.85 })` : sur **toutes** les variantes.
- `selectSafestConfiguration({ eligibleConfigurations })` : plus petit FA(θ₊) maximal sur les variantes ; à égalité, plus grand AR(θ₋) minimal.
- `checkMonotonicity({ falseStopRatesByCapacity })` → points à ajouter à la validation si FA augmente au-dessus de θ₊ (intervalles à 95 % qui ne se recouvrent pas).
- `buildSelectionDecision(...)` → `selection.json` : configuration retenue, ou `fallbackRequired`, ou `notValidatable` avec le front de Pareto.

---

## 6. Coque : scripts

Tous suivent la convention `Script` / `ScriptRunner`, avec `permanent: false`. Chacun lit des fichiers, appelle le noyau, écrit des fichiers.

| Script | Entrées | Sorties | Effets de bord |
|---|---|---|---|
| `export-r4-simulation-inputs` | `--versionId`, `--locale fr-fr`, `--certificationVersionIdForSigma` | `inputs.json` | Lecture de la base et du LCMS |
| `generate-r4-simulation-plan` | `inputs.json`, `--phase`, `--series`, `--selection` (phase 3) | `jobs.ndjson`, `payloads/*.json` | Fichiers |
| `run-r4-simulation` | `inputs.json`, `jobs.ndjson`, `--workers` | `histories/<jobId>.ndjson` | Fichiers, `worker_threads` |
| `call-scenario-simulator` | `payloads/*.json`, `--apiUrl`, jeton dans `PIX_ADMIN_TOKEN` | `histories-route/<payload>.ndjson` | Appels HTTP (super-admin) |
| `analyze-r4-simulation` | `histories/`, `--phase`, `--series`, `--selection`, `--length` (20 par défaut, 16 pour la sensibilité) | `results.json`, `selection.json` (réglage), `validation.json` (validation) | Fichiers |
| `report-r4-simulation` | `results.json`, `selection.json`, `validation.json` | `rapport.md`, `*.svg` | Fichiers |

**Garde-fous dans les scripts :**

- `analyze --series V` refuse de tourner sans `selection.json`, et vérifie que l'empreinte de `selection.json` est antérieure à la génération des jobs « V » (la validation ne peut pas influencer la sélection).
- `run` refuse d'écraser un dossier `histories/` existant.
- Chaque sortie contient `{ gitSha, inputsHash, seriesSeed, createdAt }`. L'horloge n'est lue que dans le script.

**Emplacement des données** : `api/tmp/r4-simulation/<runId>/`, hors git. Le rapport final est copié dans `docs/fr/generated/cat_improvement/simulations/resultats/`.

---

## 7. Formats de fichiers

| Fichier | Format | Contenu |
|---|---|---|
| `inputs.json` | JSON | `version` (id, `challengesConfiguration`), `challenges[]` (id, a, b, skillId, competenceId, tubeId, accessibilité), `skillLevelsById`, `capacityStandardDeviation`, `capacityThreshold`, `delta`, métadonnées |
| `jobs.ndjson` | une ligne par job | voir §5.6 |
| `payloads/*.json` | JSON | corps de la route, un fichier par job |
| `histories/<jobId>.ndjson` | une ligne par passation | `{ jobId, candidateIndex, withRule, history: [...] }` |
| `results.json` | JSON | comptes et taux par (phase, variante, profil, configuration, θ), distributions, D |
| `selection.json` | JSON | décision de la sélection, configuration retenue, front de Pareto, points de monotonie ajoutés |
| `validation.json` | JSON | chaque test : comptes, bornes, seuil, réussite ; conclusion globale |

---

## 8. Analyse statistique

Toutes les fonctions sont pures, sans dépendance externe.

| Fonction | Rôle | Méthode |
|---|---|---|
| `regularizedIncompleteBeta(x, a, b)` | Brique commune | Fraction continue de Lentz |
| `clopperPearsonUpperBound({ events, trials, confidence = 0.95 })` | Borne haute unilatérale des arrêts à tort | Quantile de la loi bêta (dichotomie sur la bêta incomplète) |
| `clopperPearsonLowerBound(...)` | Borne basse unilatérale des arrêts | Idem |
| `maxAllowedEvents({ trials, limit })` | Seuil de décision affiché dans le rapport | Exemple : 12 sur 2 000 pour 1 % |
| `minRequiredEvents({ trials, limit })` | Idem pour l'efficacité | Exemple : 1 630 sur 2 000 pour 80 % |
| `binomialTestPower({ trials, trueRate, limit })` | Puissance, pour dimensionner | Somme exacte de la loi binomiale |
| `studentQuantile(p, degreesOfFreedom)` | TOST | Dichotomie sur la fonction de répartition (bêta incomplète) |
| `pairedEquivalenceTest({ differences, margin = 0.1, alpha = 0.05 })` | TOST de la phase 2 | Intervalle de confiance à 90 % de la moyenne de D, inclus dans [−marge, +marge] |
| `intersectionUnionDecision(tests)` | Conclusion globale | Valide si et seulement si tous les tests passent (Berger 1982) |
| `paretoFront(points)` | Rapport | Points non dominés (FA le plus bas, AR le plus haut) |

**Valeurs de référence à tester** (calculées pour ce plan) :

- borne haute pour 0 sur 300 ≈ 0,99 % ;
- 12 arrêts sur 2 000 : borne haute < 1 %, et 13 arrêts : ≥ 1 % ;
- 1 630 arrêts sur 2 000 : borne basse > 80 %, et 1 629 : ≤ 80 % ;
- puissance pour 2 000 passations et un vrai taux de 0,3 % : 99 %.

---

## 9. Rapport

`report-r4-simulation` produit un **rapport markdown** et des **SVG** (fonctions pures, données → chaîne, mêmes conventions de couleurs que [trajectoires-capacite.svg](../ideas/trajectoires-capacite.svg) : palette validée, mode clair et sombre).

**Structure de `rapport.md` :**

1. Entrées : version, langue, θ_seuil, σ, δ, θ₊, θ₋, SHA git, empreinte des entrées, graines.
2. Faisabilité : erreur de mesure au moment des arrêts, comparée à 0,19σ.
3. Phase 1, réglage :
   - tableau des 10 configurations les plus sûres parmi les éligibles, par variante ;
   - décision de sélection (retenue, repli ou non validable) ;
   - vérification de la monotonie.
4. Phase 1, validation : un tableau des 8 tests ou plus (variante, test, comptes, borne, seuil, résultat), puis la conclusion.
5. Phase 2 : TOST par profil × variante × θ, et biais signé.
6. Phase 3 : 24 tests, part des arrêts dus aux questions imposées.
7. Limites rappelées (modèle exact, calibration parfaite, pas d'incidents).

**Graphiques :**

| Graphique | Contenu |
|---|---|
| Courbes d'arrêt | AR(θ) pour la configuration retenue, petits multiples par variante, zone d'indifférence grisée, θ₋ et θ₊ marqués |
| Compromis | FA(θ₊) contre AR(θ₋), un point par configuration et par variante, front de Pareto et cibles (1 %, 80 %) |
| Sensibilité | Carte de chaleur de FA(θ₊), k × confiance, à n_min fixé |
| Pas d'arrêt | Distribution du pas d'arrêt à θ₋ |
| Phase 2 | Moyenne de D et son intervalle à 90 % par θ, bande ±0,1 |

Chaque graphique est accompagné du tableau de ses valeurs dans le rapport.

---

## 10. Tests

| Niveau | Quoi |
|---|---|
| Unitaires, un fichier par module du noyau | Valeurs de référence de `statistics.js` (§8) ; dichotomie de θ_seuil sur une banque synthétique au résultat connu ; déterminisme de `seeded-random` ; distribution de `challenge-picker` ; tirages appariés (même candidat, même réponse) ; `findStopStep` cohérent avec `shouldStopEarly` ; dédoublonnage de la grille (84 classes) ; sélection, repli et monotonie sur des cas construits ; rendu SVG et markdown (instantanés) |
| Intégration | Chaîne `generate → run → analyze → report` sur une petite banque fictive (20 épreuves) et 2 variantes : sorties déterministes, garde-fous (validation sans sélection, écrasement) |
| Cohérence avec la route | Sur la configuration retenue, distribution des capacités finales du script contre celle de la route : test de Kolmogorov-Smirnov, à titre de contrôle et non de critère |
| Production (P1, P2) | Tests unitaires de la stratégie avec `skills` ; test du builder |

---

## 11. Découpage en commits

Un commit = une fonctionnalité et ses tests, dans cet ordre :

1. P1 : la stratégie de simulation transmet les acquis.
2. P2 : `questionNumberToPickFromSkillList` accepte `null`.
3. `statistics.js`.
4. `seeded-random.js` et `challenge-picker.js`.
5. `answer-model.js`.
6. `capacity-threshold.js`.
7. `synthetic-profiles.js`.
8. `experiment-plan.js` et `scenario-simulator-payloads.js`.
9. `simulate-assessment.js`.
10. `r4-grid.js` et `early-stop-evaluation.js`.
11. `aggregation.js` et `selection.js`.
12. `report/` (markdown et SVG).
13. Scripts `export` et `generate-plan`.
14. Scripts `run` et `call-scenario-simulator`.
15. Scripts `analyze` et `report`, avec le test d'intégration.

---

## 12. Volumes et temps de calcul

| Étape | Passations |
|---|---|
| Série | Contenu | Passations |
|---|---|---|
| R (réglage, faisabilité, sensibilité à la longueur) | 4 variantes × (2 × 1 000 + 11 × 500), sans règle | 30 000 |
| V (validation des phases 1, 2 et 3) | 4 variantes × 4 conditions × (2 × 2 000 + 6 × 500) | 112 000 |
| **Total** | | **142 000** passations de 20 questions |

Ce qui ne coûte plus aucune simulation : la faisabilité (200 premiers candidats de R), les 120 configurations de R4 dont le repli, la longueur 16, la phase 3 et la condition « sans règle » des profils.

- Une réimplémentation de `flash.js` simule environ 1 000 passations par seconde (étude capage/variance).
- Le vrai code recalcule toute l'histoire à chaque question (`getCapacityAndErrorRate`, puis `getPossibleNextChallenges`) : il faut s'attendre à 5 à 20 fois plus lent.
- D'où `--workers` (`worker_threads`), un job par worker. Il faut mesurer le temps sur la faisabilité avant de lancer le reste.
- L'évaluation a posteriori des 120 configurations ne coûte presque rien : on parcourt des historiques déjà calculés.
- Si le temps mesuré reste trop long, l'embranchement (M6) évite de recalculer le début des passations à `variationPercent` = 0,5, soit la moitié des conditions.

---

## Changelog

- **2026-11-27** : `buildImposedPositions` avec arrondi inférieur ; `truncateHistory` autorisé avec la règle des acquis, en renvoyant les positions effectives ([4, 9, 14] pour 16), affichées comme résultats descriptifs.
- **2026-11-27** : ajout de `buildImposedPositions` (formule en L/4, [4, 9, 14, 19] pour 20) ; `truncateHistory` limité à la condition « sans règle », car les positions imposées dépendent de la longueur.
- **2026-11-27** : minimisation des simulations, alignée sur le plan de validation (§3.4, M1 à M6).
  - Graines par question, et non par candidat seulement ; jobs sans notion de phase ; séries R et V seulement (plus de V3).
  - `truncateHistory` (longueur 16 sans simulation), `simulateWithBranching` (optionnel), repli toujours évalué avec un marqueur `isFallback`.
  - Volume : 142 000 passations au lieu d'environ 180 000.
- **2026-11-27** : `maximumAssessmentLength` fixé à 20 : 4 variantes au lieu de 8, contrôles jusqu'à la question 18, rapport à 8 tests (phase 1) et 24 tests (phase 3), volume total ramené à environ 180 000 passations.
- **2026-11-27** : lien d'introduction mis à jour vers `scenarios-simulation-r4-diag.md`, nouveau nom du document de scénarios.
- **2026-11-27** : les questions ouvertes sont remontées en tête du document, dans « À trancher avant de coder », sous forme de tableau (options et impact) ; la section 13 est supprimée.

- **2026-11-27** : création du document.
  - Il couvre les principes, la réutilisation du simulateur existant, l'architecture (noyau pur et scripts), les 3 modifications du code de production, les modules du noyau, les scripts et leurs garde-fous, les formats de fichiers et l'analyse statistique (Clopper-Pearson, TOST, intersection-union).
  - Il détaille aussi le rapport et ses graphiques, les tests, le découpage en 15 commits, les volumes de calcul et les questions ouvertes.
