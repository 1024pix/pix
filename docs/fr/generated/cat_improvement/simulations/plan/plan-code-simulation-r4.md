# Plan côté code : socle de simulation et validation de R4

Ce document décrit le code à écrire pour exécuter le [plan de validation de R4](./plan-validation-r4-diag.md), et le **socle commun** réutilisé par le [plan de code des questions imposées](./plan-code-questions-imposees.md).

- **Socle commun** : tirages, simulation d'une passation avec le vrai algorithme, plan d'expérience, statistiques binomiales, scripts. Écrit une fois, utilisé par les deux plans.
- **Spécifique à R4** : grille de configurations, évaluation a posteriori, sélection, tests et rapport de R4.
- Les simulations de certification décrites dans [scenarios-simulation-diag.md](../scenario/scenarios-simulation-diag.md) passent par la route du simulateur, via le même socle.

Branche : `poc-diag-simulation-r4` (partie de `pix-25233-poc-diag-next-gen`).

## À trancher avant de coder

| # | Question | Options | Impact |
|---|---|---|---|
| 1 | **Emplacement** du code | `api/src/certification/evaluation/scripts/cat-simulation/` (convention du dépôt, contrôlé par le lint et `depcruise`), ou un dossier à part, hors code de production | Arborescence de la [section 3](#3-architecture), imports, CI |
| 2 | **Langage** | JavaScript avec JSDoc, comme le contexte `evaluation`, ou TypeScript | Tous les modules et les scripts |
| 3 | **σ** : quelle version de certification et quelle période pour `assessment-results.capacity` ? Ne garder que le dernier résultat de chaque certification ? | Version et période à fixer ; dernier résultat seulement (proposé) | δ, donc θ₊, θ₋ et toute la validation |
| 4 | **Format du rapport** : markdown et SVG suffisent-ils, ou faut-il aussi un export CSV pour un outil de traitement de données ? | Markdown et SVG (proposé) ; plus CSV | Scripts `report` |

La question de l'extension de la route du simulateur (P3) est dans le [plan de code des questions imposées](./plan-code-questions-imposees.md).

## Sommaire

1. [Principes](#1-principes)
2. [Ce qu'on réutilise du code existant](#2-ce-quon-réutilise-du-code-existant)
3. [Architecture](#3-architecture)
4. [Modifications du code de production](#4-modifications-du-code-de-production)
5. [Socle commun : modules](#5-socle-commun--modules)
6. [Modules propres à R4](#6-modules-propres-à-r4)
7. [Scripts](#7-scripts)
8. [Formats de fichiers](#8-formats-de-fichiers)
9. [Analyse statistique](#9-analyse-statistique)
10. [Rapport de R4](#10-rapport-de-r4)
11. [Tests](#11-tests)
12. [Découpage en commits](#12-découpage-en-commits)
13. [Volumes et temps de calcul](#13-volumes-et-temps-de-calcul)

---

## 1. Principes

- **Noyau pur, coque fine.** Toute la logique (plan d'expérience, tirages, simulation, évaluation de R4, statistiques, rendu) est faite de fonctions pures. Les effets de bord (base de données, fichiers, appels HTTP, horloge, aléatoire non initialisé) sont confinés aux scripts.
- **Le vrai code de l'algorithme.** Les simulations utilisent `FlashAssessmentAlgorithm`, `flash.js`, les règles de sélection et `early-stop.js` tels quels, pas une réimplémentation.
- **Reproductible.** Toute passation est entièrement déterminée par : l'instantané de la banque, la configuration, le θ réel et une graine. Chaque fichier de sortie porte le SHA git, la graine de série et l'empreinte des entrées.
- **Hors ligne après l'export.** Une fois la banque exportée, simulation, analyse et rapport tournent sans base de données.
- **Séparation réglage / validation.** Les séries de graines « R » (réglage) et « V » (validation, commune aux deux plans) sont disjointes. L'évaluation de R4 sur la série V n'est possible qu'avec un fichier de sélection figé.
- **Ne simuler que ce qui ne se déduit pas.** Principes M1 à M6 du [plan de validation de R4](./plan-validation-r4-diag.md) §3.4.
- **Socle indépendant des règles testées.** Le socle ne sait rien de R4 ni des questions imposées : il simule une passation pour une configuration donnée et enregistre l'historique. Chaque plan ajoute ses modules d'analyse.

---

## 2. Ce qu'on réutilise du code existant

| Élément | Fichier | Usage |
|---|---|---|
| `FlashAssessmentAlgorithm` | `certification/evaluation/domain/models/FlashAssessmentAlgorithm.js` | Sélection des questions |
| `flash.js` | `certification/evaluation/domain/services/algorithm-methods/flash.js` | Capacité et `errorRate` |
| `AssessmentSimulator` et `AssessmentSimulatorSingleMeasureStrategy` | `certification/evaluation/domain/models/` | Boucle de simulation. Le choix de question (`pickChallenge`) et le tirage de réponse (`pickAnswerStatus`) sont **déjà injectables** : on y branche les tirages graines et appariés |
| `shouldStopEarly` et les autres fonctions de R4 | `certification/evaluation/domain/services/algorithm-methods/early-stop.js` | Évaluation a posteriori |
| `FlashAssessmentAlgorithmConfiguration` | `certification/shared/domain/models/` | Validation des 4 variantes et des configurations de R4 |
| `calibratedChallengeRepository.findActiveFlashCompatible` | `certification/evaluation/infrastructure/repositories/` | Export de la banque |
| `skillRepository` | `shared/infrastructure/repositories/skill-repository.js` | Niveau des acquis (`skillDto.level`), nécessaire pour θ_seuil |
| `assessment-results.capacity` et `versionId` | base de données | σ des capacités de certification v3 |
| Route `POST /api/scenario-simulator` | `certification/evaluation/application/` | Simulations de certification et contrôle de cohérence |
| `Script` et `ScriptRunner` | `shared/application/scripts/` | Convention des scripts du dépôt |

**Ce qui manque :** `pick-challenge-service` (`random.binaryTreeRandom`) et `pickAnswerStatusForCapacity` utilisent `Math.random` : impossible d'apparier les tirages ou de rejouer une passation. Le socle fournit des équivalents graines.

---

## 3. Architecture

```
api/src/certification/evaluation/scripts/cat-simulation/
├── core/                                ← socle commun, fonctions pures
│   ├── seeded-random.js                 générateur graine, dérivation de graines
│   ├── challenge-picker.js              équivalent graine de binaryTreeRandom
│   ├── answer-model.js                  tirages appariés (un nombre uniforme par épreuve)
│   ├── capacity-threshold.js            θ_seuil (15 % au niveau 1), δ
│   ├── experiment-plan.js               variantes × θ × séries × conditions → jobs
│   ├── scenario-simulator-payloads.js   jobs → corps JSON de la route
│   ├── simulate-assessment.js           une passation avec le vrai algorithme → historique
│   ├── history.js                       troncature, embranchement (M6)
│   ├── binomial-statistics.js           bêta incomplète, Clopper-Pearson, puissance, intersection-union
│   └── report/svg-primitives.js         axes, palette, petits multiples (mode clair et sombre)
├── r4/                                  ← propre au plan de R4
│   ├── r4-grid.js                       96 configurations (+ repli), dédoublonnage
│   ├── early-stop-evaluation.js         findStopStep, évaluation a posteriori
│   ├── stop-aggregation.js              comptes FA / AR, distributions
│   ├── selection.js                     éligibilité, « la plus sûre », repli, monotonie, Pareto
│   └── r4-report.js                     rapport markdown et graphiques de R4
├── imposed-questions/                   ← plan des questions imposées (voir son plan de code)
├── export-simulation-inputs.script.js
├── generate-simulation-plan.script.js
├── run-simulation.script.js
├── call-scenario-simulator.script.js
├── analyze-r4.script.js
└── report-r4.script.js

api/tests/certification/evaluation/unit/scripts/cat-simulation/…         ← un fichier de test par module
api/tests/certification/evaluation/integration/scripts/cat-simulation/…  ← chaîne complète sur une petite banque
```

**Flux des données :**

```mermaid
flowchart LR
  DB[(Base Pix et LCMS)] -->|export| IN[inputs.json<br/>banque, acquis, niveaux, σ]
  IN -->|generate-plan| JOBS[jobs.ndjson]
  JOBS -->|payloads| PAY[payloads/*.json] -->|call-scenario-simulator| API[/POST /api/scenario-simulator/] --> HR[histories-route/*.ndjson]
  JOBS -->|run| H[histories/*.ndjson]
  H -->|analyze-r4| RES[r4-results.json<br/>selection.json<br/>r4-validation.json]
  HR -->|analyze-r4, contrôle de cohérence| RES
  RES -->|report-r4| REP[rapport-r4.md + *.svg]
  H -->|analyze-imposed-questions| IQ[plan des questions imposées]
  RES -->|selection.json| IQ
```

---

## 4. Modifications du code de production

| # | Modification | Fichier | Pourquoi |
|---|---|---|---|
| P2 | `questionNumberToPickFromSkillList` accepte `null` (`.allow(null)`), ou le builder ne le met plus à `null` | `FlashAssessmentAlgorithmConfiguration.js` ou `build-version.js` | Le builder de test produit une configuration invalide, et `FlashAssessmentAlgorithmConfiguration_test.js` passe pour une mauvaise raison (l'erreur attendue peut venir de ce `null`) |

- P1 (transmettre les acquis au simulateur) et P3 (étendre la route) sont dans le plan de code des questions imposées : R4 seule n'en a pas besoin.
- On ne modifie **pas** `pick-challenge-service` ni `pickAnswerStatusForCapacity` : les versions graines vivent dans le socle et sont injectées dans la stratégie.

---

## 5. Socle commun : modules

### 5.1 `seeded-random.js`

- `createSeededRandom(seed) → () => number` : générateur mulberry32, qui renvoie un nombre dans [0, 1[.
  - C'est la seule fonction à état interne. Elle est créée et consommée dans une passation, jamais partagée.
- `deriveSeed(seriesSeed, ...keys) → number` : hachage stable (FNV-1a) de la série et des clés (θ, numéro du candidat, rôle, **numéro de question**).
  - La graine du choix de question dépend du **numéro de question** : deux conditions qui ont posé les mêmes questions jusqu'à t tirent le même nombre à t + 1. C'est ce qui rend l'embranchement (M6) exact.
  - Elle ne dépend **pas** de la variante, de la condition, ni de la date de simulation : le candidat n° i d'un point θ est le même partout (tirages appariés), même si une condition est simulée plus tard.

### 5.2 `challenge-picker.js`

- `createSeededChallengePicker({ probabilityToPickChallenge, randomForStep })` : même algorithme que `random.binaryTreeRandom` (premier élément avec une probabilité p, sinon on recommence sur le reste), avec un générateur par question injecté.
- Test : sur 100 000 tirages, la distribution des indices est la même que celle de `binaryTreeRandom` (test du khi-deux).

### 5.3 `answer-model.js` (tirages appariés)

- `drawChallengeUniforms({ challengeIds, random }) → Map<challengeId, u>` : un nombre uniforme par épreuve de la banque, tiré une seule fois par candidat.
- `createPairedAnswerPicker({ trueCapacity, challengeUniforms }) → ({ nextChallenge }) => 'ok' | 'ko'` : le candidat réussit si u < P_2PL(θ, a, b).

### 5.4 `capacity-threshold.js`

- `selectLevelOneChallenges({ challenges, skillLevelsById }) → CalibratedChallenge[]`.
- `meanSuccessProbability({ capacity, challenges }) → number` : moyenne par épreuve de P_2PL.
- `findCapacityThreshold({ challenges, targetSuccessRate = 0.15, lowerBound = -9, upperBound = 9, tolerance = 1e-6 }) → number` : dichotomie.
- `computeIndifferenceHalfWidth({ capacityStandardDeviation, factor = 0.3 }) → number` : δ.

### 5.5 `experiment-plan.js`

- `buildVersionVariants()` : produit cartésien départ {−6, −3} × `variationPercent` {0, 0,5}, avec `maximumAssessmentLength` = 20 et les paramètres communs. Chaque variante est validée en construisant une `FlashAssessmentAlgorithmConfiguration`.
- `buildTuningCapacityPoints({ capacityThreshold, delta })` : les 13 points de réglage, en marquant θ₊ et θ₋.
- `buildSimulationJobs({ series, variants, capacityPoints, conditions, runsPerPoint })` → liste de jobs `{ jobId, series, variantId, condition, trueCapacity, candidateCount, seriesSeed }`.
  - Il n'y a **pas de job par plan ni par phase** : les plans sont des lectures différentes des mêmes historiques.
  - Une condition est une description de configuration (`{ id, questionNumberToPickFromSkillList, profileSkillIds }`) ; le socle ne l'interprète pas. Pour R4 : `sans-regle` seulement.
  - Aucune longueur autre que 20 n'est générée (M2), et aucune configuration de R4 (M1).
- `r4Jobs({ variants, capacityThreshold, delta })` : série R (13 points) et série V « sans règle » à θ±, soit 46 000 passations.

### 5.6 `scenario-simulator-payloads.js`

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
- **La route ne sait pas faire** : graines, tirages appariés, questions imposées, `limitToOneQuestionPerTube` ou `challengesBetweenSameCompetence` différents de ceux de la version.
  - Elle sert donc aux **simulations de certification** et à un **contrôle de cohérence** de R4 (même distribution de capacités finales que le script).

### 5.7 `simulate-assessment.js`

- `simulateAssessment({ challenges, configuration, skills, pickChallenge, pickAnswerStatus, flashAlgorithmService })` → historique :

```js
[{ step, challengeId, difficulty, discriminant, skillId, competenceId, answerStatus, capacity, rawCapacity, errorRate }]
```

- Il assemble `FlashAssessmentAlgorithm`, `AssessmentSimulatorSingleMeasureStrategy` et `AssessmentSimulator`. C'est l'équivalent de `_simulation` du use case, sans accès à la base.
- R4 est **désactivée** pendant la simulation (`earlyStopConsecutiveFailures: null`) : elle est appliquée a posteriori.
- `skills` est transmis tel quel (vide pour R4) ; il n'a d'effet qu'avec P1 et les questions imposées.
- Le plan des questions imposées ajoute des champs à l'historique (position imposée, question servie par le profil) par un décorateur, sans modifier ce module.
- `simulateCandidate({ job, candidateIndex, bank, variant })` : dérive les graines, tire les nombres uniformes, construit les deux pickers et appelle `simulateAssessment`.

### 5.8 `history.js`

- `truncateHistory({ history, length }) → history` : garde les `length` premières questions. Pour R4, la troncature est exacte (M2). Test : une passation simulée avec `maximumAssessmentLength` = 16 est identique à la troncature à 16 de la même passation simulée à 20.
- `simulateWithBranching({ baseHistory, variant, ... })` *(optimisation, M6)* : pour `variationPercent` = 0,5, rejoue `baseHistory` (simulée à 0) et ne reprend le calcul qu'à partir de la première question où le capage aurait modifié la capacité, jusqu'à la fin du test. Test : résultat identique à une simulation directe à 0,5, sur un échantillon de candidats. À n'implémenter que si le temps de calcul mesuré l'exige.

### 5.9 `binomial-statistics.js`

Voir [section 9](#9-analyse-statistique).

---

## 6. Modules propres à R4

### 6.1 `r4-grid.js` et `early-stop-evaluation.js`

- `buildR4Grid()` : 96 configurations (k {3, 4, 5} × n_min {4, 6, 8, 10} × confiance {0,80 ; 0,90 ; 0,95 ; 0,99} × contrôle), plus les 24 du repli (confiance 0,995), **toujours évaluées** puisque cela ne coûte rien. Chaque configuration porte un marqueur `isFallback` que la sélection respecte.
- `deduplicateConfigurations(grid)` : regroupe les configurations équivalentes (n_min = 4 et n_min = 6 avec des contrôles à 6, 8, 10, 12, 14, 16, 18), soit 84 classes.
- `findStopStep({ history, r4Configuration, capacityThreshold })` : premier pas t < longueur du test où `shouldStopEarly` renvoie `true`, ou `null`. Il réutilise `early-stop.js` directement.
- `evaluateHistories({ histories, grid })` → pour chaque (passation, configuration) : pas d'arrêt, et la série d'échecs qui l'a déclenché (utilisée par le plan des questions imposées pour savoir si elle contient une question imposée).

### 6.2 `stop-aggregation.js`

- `countStops({ evaluations, filter })` → `{ stopped, total }` par (série, variante, condition, configuration, θ).
- `stopStepDistribution`, `savedQuestions`.

### 6.3 `selection.js`

- `isEligible({ countsByVariant, maxObservedFalseStopRate = 0.005, minObservedStopRate = 0.85 })` : sur **toutes** les variantes.
- `selectSafestConfiguration({ eligibleConfigurations })` : plus petit FA(θ₊) maximal sur les variantes ; à égalité, plus grand AR(θ₋) minimal.
- `checkMonotonicity({ falseStopRatesByCapacity })` → points à ajouter à la validation si FA augmente au-dessus de θ₊ (intervalles à 95 % qui ne se recouvrent pas).
- `paretoFront(points)` : points non dominés (FA le plus bas, AR le plus haut).
- `buildSelectionDecision(...)` → `selection.json` : configuration retenue, ou `fallbackRequired`, ou `notValidatable` avec le front de Pareto.

### 6.4 `r4-report.js`

Voir [section 10](#10-rapport-de-r4).

---

## 7. Scripts

Tous suivent la convention `Script` / `ScriptRunner`, avec `permanent: false`. Chacun lit des fichiers, appelle le noyau, écrit des fichiers.

| Script | Socle / R4 | Entrées | Sorties | Effets de bord |
|---|---|---|---|---|
| `export-simulation-inputs` | Socle | `--versionId`, `--locale fr-fr`, `--certificationVersionIdForSigma` | `inputs.json` | Lecture de la base et du LCMS |
| `generate-simulation-plan` | Socle | `inputs.json`, `--plan r4` ou `--plan imposed-questions`, `--series R` ou `V` | `jobs.ndjson`, `payloads/*.json` | Fichiers |
| `run-simulation` | Socle | `inputs.json`, `jobs.ndjson`, `--workers` | `histories/<jobId>.ndjson` | Fichiers, `worker_threads` |
| `call-scenario-simulator` | Socle | `payloads/*.json`, `--apiUrl`, jeton dans `PIX_ADMIN_TOKEN` | `histories-route/<payload>.ndjson` | Appels HTTP (super-admin) |
| `analyze-r4` | R4 | `histories/`, `--series`, `--selection`, `--length` (20 par défaut, 16 pour la sensibilité) | `r4-results.json`, `selection.json` (réglage), `r4-validation.json` (validation) | Fichiers |
| `report-r4` | R4 | `r4-results.json`, `selection.json`, `r4-validation.json` | `rapport-r4.md`, `*.svg` | Fichiers |

**Garde-fous :**

- `analyze-r4 --series V` refuse de tourner sans `selection.json`, et vérifie que `selection.json` a été produit à partir de la série R seule (empreinte des historiques lus).
- Les analyses qui n'évaluent pas R4 (capacité estimée, plan des questions imposées) ne sont pas concernées par ce verrou.
- `run-simulation` refuse d'écraser un historique existant, mais accepte d'ajouter des jobs à un dossier existant : c'est ce qui permet de simuler les conditions « avec règle » plus tard.
- Chaque sortie contient `{ gitSha, inputsHash, seriesSeed, createdAt }`. L'horloge n'est lue que dans le script.

**Emplacement des données** : `api/tmp/cat-simulation/<runId>/`, hors git (`**/tmp` est ignoré). Les rapports finaux sont copiés dans `docs/fr/generated/cat_improvement/simulations/resultats/`.

---

## 8. Formats de fichiers

| Fichier | Format | Contenu |
|---|---|---|
| `inputs.json` | JSON | `version` (id, `challengesConfiguration`), `challenges[]` (id, a, b, skillId, competenceId, tubeId, accessibilité), `skillLevelsById`, `capacityStandardDeviation`, `capacityThreshold`, `delta`, métadonnées |
| `jobs.ndjson` | une ligne par job | voir §5.5 |
| `payloads/*.json` | JSON | corps de la route, un fichier par job |
| `histories/<jobId>.ndjson` | une ligne par passation | `{ jobId, condition, candidateIndex, history: [...] }` |
| `r4-results.json` | JSON | comptes et taux par (série, variante, configuration, θ), distributions |
| `selection.json` | JSON | décision de la sélection, configuration retenue, front de Pareto, points de monotonie ajoutés, empreinte des historiques R lus |
| `r4-validation.json` | JSON | chaque test : comptes, bornes, seuil, réussite ; conclusion globale |

---

## 9. Analyse statistique

`binomial-statistics.js` (socle commun) : fonctions pures, sans dépendance externe.

| Fonction | Rôle | Méthode |
|---|---|---|
| `regularizedIncompleteBeta(x, a, b)` | Brique commune (aussi utilisée par la loi de Student du plan des questions imposées) | Fraction continue de Lentz |
| `clopperPearsonUpperBound({ events, trials, confidence = 0.95 })` | Borne haute unilatérale des arrêts à tort | Quantile de la loi bêta (dichotomie sur la bêta incomplète) |
| `clopperPearsonLowerBound(...)` | Borne basse unilatérale des arrêts | Idem |
| `maxAllowedEvents({ trials, limit })` | Seuil de décision affiché dans le rapport | Exemple : 12 sur 2 000 pour 1 % |
| `minRequiredEvents({ trials, limit })` | Idem pour l'efficacité | Exemple : 1 630 sur 2 000 pour 80 % |
| `binomialTestPower({ trials, trueRate, limit })` | Puissance, pour dimensionner | Somme exacte de la loi binomiale |
| `intersectionUnionDecision(tests)` | Conclusion globale | Valide si et seulement si tous les tests passent (Berger 1982) |

**Valeurs de référence à tester** (calculées pour ce plan) :

- borne haute pour 0 sur 300 ≈ 0,99 % ;
- 12 arrêts sur 2 000 : borne haute < 1 %, et 13 arrêts : ≥ 1 % ;
- 1 630 arrêts sur 2 000 : borne basse > 80 %, et 1 629 : ≤ 80 % ;
- puissance pour 2 000 passations et un vrai taux de 0,3 % : 99,1 %.

---

## 10. Rapport de R4

`report-r4` produit un **rapport markdown** et des **SVG** (fonctions pures, données → chaîne ; primitives du socle, mêmes conventions de couleurs que `cat_improvement/ideas/trajectoires-capacite.svg` sur la branche `RetD-cat` : palette validée, mode clair et sombre).

**Structure de `rapport-r4.md` :**

1. Entrées : version, langue, θ_seuil, σ, δ, θ₊, θ₋, SHA git, empreinte des entrées, graines.
2. Faisabilité : erreur de mesure au moment des arrêts, comparée à 0,19σ.
3. Réglage :
   - tableau des 10 configurations les plus sûres parmi les éligibles, par variante ;
   - décision de sélection (retenue, repli ou non validable) ;
   - vérification de la monotonie ;
   - sensibilité à la longueur 16 (troncature).
4. Validation : un tableau des 8 tests ou plus (variante, test, comptes, borne, seuil, résultat), puis la conclusion.
5. Effet de `variationPercent` : part des passations où le capage est intervenu (attendu : aucune autour du seuil).
6. Limites rappelées (modèle exact, calibration parfaite, pas d'incidents, pas de questions imposées).

**Graphiques :**

| Graphique | Contenu |
|---|---|
| Courbes d'arrêt | AR(θ) pour la configuration retenue, petits multiples par variante, zone d'indifférence grisée, θ₋ et θ₊ marqués |
| Compromis | FA(θ₊) contre AR(θ₋), un point par configuration et par variante, front de Pareto et cibles (1 %, 80 %) |
| Sensibilité | Carte de chaleur de FA(θ₊), k × confiance, à n_min fixé |
| Pas d'arrêt | Distribution du pas d'arrêt à θ₋ |

Chaque graphique est accompagné du tableau de ses valeurs dans le rapport.

---

## 11. Tests

| Niveau | Quoi |
|---|---|
| Unitaires, socle | Valeurs de référence de `binomial-statistics.js` (§9) ; dichotomie de θ_seuil sur une banque synthétique au résultat connu ; déterminisme de `seeded-random` et indépendance vis-à-vis de la condition ; distribution de `challenge-picker` ; tirages appariés (même candidat, même réponse) ; troncature (16 simulé = 20 tronqué) ; embranchement (identique à une simulation directe) |
| Unitaires, R4 | `findStopStep` cohérent avec `shouldStopEarly` ; dédoublonnage de la grille (84 classes) ; sélection, repli, monotonie et Pareto sur des cas construits ; rendu SVG et markdown (instantanés) |
| Intégration | Chaîne `generate → run → analyze-r4 → report-r4` sur une petite banque fictive (20 épreuves) et 2 variantes : sorties déterministes, garde-fous (validation sans sélection, écrasement, ajout de jobs à un dossier existant) |
| Cohérence avec la route | Sur la configuration retenue, distribution des capacités finales du script contre celle de la route : test de Kolmogorov-Smirnov, à titre de contrôle et non de critère |
| Production (P2) | Test du builder ; `FlashAssessmentAlgorithmConfiguration_test.js` corrigé pour échouer pour la bonne raison |

---

## 12. Découpage en commits

Un commit = une fonctionnalité et ses tests, dans cet ordre :

1. P2 : `questionNumberToPickFromSkillList` accepte `null`, tests de configuration corrigés.
2. Socle : `binomial-statistics.js`.
3. Socle : `seeded-random.js` et `challenge-picker.js`.
4. Socle : `answer-model.js`.
5. Socle : `capacity-threshold.js`.
6. Socle : `experiment-plan.js` et `scenario-simulator-payloads.js`.
7. Socle : `simulate-assessment.js`.
8. Socle : `history.js` (troncature ; embranchement plus tard si nécessaire).
9. Socle : scripts `export-simulation-inputs` et `generate-simulation-plan`.
10. Socle : scripts `run-simulation` et `call-scenario-simulator`.
11. R4 : `r4-grid.js` et `early-stop-evaluation.js`.
12. R4 : `stop-aggregation.js` et `selection.js`.
13. R4 : `r4-report.js` et primitives SVG du socle.
14. R4 : scripts `analyze-r4` et `report-r4`, avec le test d'intégration.

Les commits 1 à 10 forment le socle : le plan de code des questions imposées commence après le commit 10, en parallèle des commits 11 à 14.

---

## 13. Volumes et temps de calcul

| Série | Contenu | Passations |
|---|---|---|
| R (réglage, faisabilité, sensibilité à la longueur) | 4 variantes × (2 × 1 000 + 11 × 500), sans règle | 30 000 |
| V, condition « sans règle » à θ± | 4 variantes × 2 × 2 000 | 16 000 |
| **Total pour R4** | | **46 000** passations de 20 questions |

Le plan des questions imposées en simule 96 000 de plus (série V), soit 142 000 en tout.

- Une réimplémentation de `flash.js` simule environ 1 000 passations par seconde (étude capage/variance, branche `RetD-cat`).
- Le vrai code recalcule toute l'histoire à chaque question (`getCapacityAndErrorRate`, puis `getPossibleNextChallenges`) : il faut s'attendre à 5 à 20 fois plus lent.
- D'où `--workers` (`worker_threads`), un job par worker. Il faut mesurer le temps sur la faisabilité avant de lancer le reste.
- L'évaluation a posteriori des 120 configurations ne coûte presque rien : on parcourt des historiques déjà calculés.
- Si le temps mesuré reste trop long, l'embranchement (M6) évite de recalculer les passations à `variationPercent` = 0,5 autour du seuil, où le capage n'intervient jamais.

---

## Changelog

- **2026-11-27** : document déplacé dans `simulations/plan/`, avec les autres plans ; liens vers le document de scénarios mis à jour (`../scenario/`).
- **2026-11-27** : lien vers le document de scénarios mis à jour (`scenarios-simulation-diag.md`).
- **2026-11-27** : découpage en deux plans de code. Celui-ci garde le **socle commun** et **R4** ; les questions imposées passent dans [plan-code-questions-imposees.md](./plan-code-questions-imposees.md).
  - Arborescence `cat-simulation/` avec `core/`, `r4/` et `imposed-questions/` ; scripts communs renommés (`export-simulation-inputs`, `generate-simulation-plan`, `run-simulation`) et scripts propres à R4 (`analyze-r4`, `report-r4`).
  - P1, P3, profils synthétiques, positions imposées, TOST et analyse des paires « avec / sans » déplacés dans le plan des questions imposées.
  - Le socle ne connaît plus les règles testées : les champs propres aux questions imposées sont ajoutés par un décorateur.
  - Le verrou de la série V ne concerne plus que l'évaluation de R4 ; `run-simulation` peut ajouter des jobs à un dossier existant.
  - Volume propre à R4 : 46 000 passations. Tableau des volumes corrigé (il contenait une ligne d'en-tête en double).
- **2026-11-27** : `buildImposedPositions` avec arrondi inférieur ; `truncateHistory` autorisé avec la règle des acquis.
- **2026-11-27** : minimisation des simulations (M1 à M6) : graines par question, jobs sans notion de phase, séries R et V, troncature, embranchement optionnel, repli toujours évalué. Volume : 142 000 passations au lieu d'environ 180 000.
- **2026-11-27** : `maximumAssessmentLength` fixé à 20 : 4 variantes au lieu de 8.
- **2026-11-27** : liens d'introduction mis à jour vers le document de scénarios.
- **2026-11-27** : les questions ouvertes sont remontées en tête du document, dans « À trancher avant de coder ».
- **2026-11-27** : création du document (principes, réutilisation du simulateur, architecture, modifications de production, modules, scripts, formats, statistiques, rapport, tests, commits, volumes).
