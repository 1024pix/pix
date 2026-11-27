# Plan côté code : validation des questions imposées du profil cible

Ce document décrit le code à écrire pour exécuter le [plan de validation des questions imposées](./plan-validation-questions-imposees.md).

- Il **réutilise le socle commun** décrit dans le [plan de code de R4](./plan-code-simulation-r4.md) : tirages graines et appariés, simulation d'une passation, plan d'expérience, statistiques binomiales, scripts `export`, `generate` et `run`.
- Il ajoute ce qui est propre aux questions imposées : transmission des acquis au simulateur, positions imposées, profils synthétiques, comparaison appariée « avec / sans », test d'équivalence et rapport.
- La partie B (interaction avec R4) réutilise aussi les modules de R4 (`early-stop-evaluation.js`) et la configuration retenue (`selection.json`).

Branche : `poc-diag-simulation-r4` (partie de `pix-25233-poc-diag-next-gen`).

## À trancher avant de coder

| # | Question | Options | Impact |
|---|---|---|---|
| 1 | **Route du simulateur** : l'étendre (P3) maintenant, ou plus tard ? | Maintenant : les équipes du diagnostic en profitent ; plus tard : la validation n'en a pas besoin | Commits supplémentaires, revue du code de production |
| 2 | **Profils synthétiques** : figés dans `inputs.json` à l'export, ou recalculés à chaque analyse ? | Figés à l'export (proposé) : reproductibles, même si la banque change | Script `export-simulation-inputs` |

Les autres décisions (emplacement, langage, σ, format du rapport) sont communes et figurent dans le [plan de code de R4](./plan-code-simulation-r4.md).

## Sommaire

1. [Dépendances au socle commun](#1-dépendances-au-socle-commun)
2. [Modifications du code de production](#2-modifications-du-code-de-production)
3. [Modules](#3-modules)
4. [Scripts](#4-scripts)
5. [Formats de fichiers](#5-formats-de-fichiers)
6. [Analyse statistique](#6-analyse-statistique)
7. [Rapport](#7-rapport)
8. [Tests](#8-tests)
9. [Découpage en commits](#9-découpage-en-commits)
10. [Volumes et temps de calcul](#10-volumes-et-temps-de-calcul)

---

## 1. Dépendances au socle commun

| Socle | Usage ici |
|---|---|
| `seeded-random.js`, `challenge-picker.js`, `answer-model.js` | Mêmes graines que le plan de R4 : les passations « avec règle » sont appariées avec les passations « sans règle » déjà simulées pour R4 |
| `capacity-threshold.js` | θ_seuil, δ, θ₊, θ₋ |
| `experiment-plan.js` | Nouvelles conditions (`PS-facile`, `PS-difficile`, `PS-etroit`) et points θ de la partie A |
| `simulate-assessment.js` | Passations avec `skills` (après P1) et `questionNumberToPickFromSkillList` |
| `history.js` | Troncature avec écart assumé (§3.1) ; embranchement M6 |
| `binomial-statistics.js` | Bêta incomplète (pour la loi de Student), Clopper-Pearson et intersection-union de la partie B |
| `r4/early-stop-evaluation.js`, `selection.json` | Partie B : évaluation a posteriori de la configuration de R4 retenue |
| Scripts `export-simulation-inputs`, `generate-simulation-plan`, `run-simulation` | Réutilisés avec `--plan imposed-questions` |

Le socle (commits 1 à 10 du plan de code de R4) doit être livré avant ce plan.

---

## 2. Modifications du code de production

| # | Modification | Fichier | Pourquoi |
|---|---|---|---|
| P1 | La stratégie accepte `skills` et le transmet à `getPossibleNextChallenges` | `AssessmentSimulatorSingleMeasureStrategy.js` | Sans cela, la règle des acquis plante en simulation (`skills.map` sur `undefined`), y compris via la route |
| P3 | *(optionnel)* La route accepte `skillIds` et `questionNumberToPickFromSkillList` | `scenario-simulator-route.js`, controller, usecase | Utile aux équipes du diagnostic, pas nécessaire à la validation |

---

## 3. Modules

```
api/src/certification/evaluation/scripts/cat-simulation/imposed-questions/
├── imposed-positions.js          positions imposées, champs d'historique
├── synthetic-profiles.js         PS-facile, PS-difficile, PS-étroit, couverture
├── imposed-questions-jobs.js     conditions et points θ de ce plan
├── paired-differences.js         D par candidat, biais signé, D en cours de test
├── equivalence-statistics.js     loi de Student, TOST apparié
├── interaction-analysis.js       partie B : R4 retenue sur les conditions « avec règle »
└── imposed-questions-report.js   rapport markdown et graphiques
```

### 3.1 `imposed-positions.js`

- `buildImposedPositions({ maximumAssessmentLength }) → number[]` : [⌊L/4⌋ − 1, ⌊2L/4⌋ − 1, ⌊3L/4⌋ − 1, L − 1] (arrondi inférieur), soit [4, 9, 14, 19] pour 20 et [3, 8, 12, 17] pour 18.
- `decorateHistoryWithImposedQuestions({ history, imposedPositions, profileSkillIds }) → history` : ajoute à chaque question :
  - `isImposedPosition` : la position fait partie de `imposedPositions` ;
  - `isServedByProfile` : position imposée **et** épreuve d'un acquis du profil ;
  - `fellBackToAllChallenges` : position imposée mais épreuve hors du profil (la règle n'a rien trouvé, voir l'interaction avec la règle d'écart).
- `effectiveImposedPositions({ imposedPositions, length })` : positions qui tiennent dans une passation tronquée, par exemple [4, 9, 14] pour 16 (écart assumé, décision du 2026-11-27). Utilisé avec `truncateHistory` du socle ; l'analyse et le rapport affichent ces positions et marquent les résultats comme descriptifs.

### 3.2 `synthetic-profiles.js`

- `buildEasyProfile`, `buildHardProfile`, `buildNarrowProfile({ challenges, skillLevelsById })` → liste d'acquis, selon le [plan de validation](./plan-validation-questions-imposees.md) §3 (PS-étroit : 1 ou 2 compétences).
- `describeProfileCoverage({ profileSkillIds, challenges, capacityThreshold })` : acquis couverts, histogramme des difficultés, nombre de questions sous θ_seuil + 1, compétences couvertes.

### 3.3 `imposed-questions-jobs.js`

- `imposedQuestionsJobs({ variants, profiles, capacityThreshold, delta })` → jobs de la série V :
  - condition `sans-regle` aux 6 points intermédiaires (θ_seuil ; −4 ; −2 ; 0 ; 2 ; 4), à 500 : 12 000 passations ;
  - conditions `PS-facile`, `PS-difficile`, `PS-etroit` à θ₋ et θ₊ (2 000) et aux 6 points (500) : 84 000 passations.
- La condition `sans-regle` à θ± n'est **pas** générée ici : elle est simulée par le plan de R4 et réutilisée.
- Mêmes graines de série que le plan de R4 : le candidat n° i d'un point θ est le même dans toutes les conditions.

### 3.4 `paired-differences.js`

- `pairHistories({ withRule, withoutRule })` : associe les passations par (variante, θ, numéro de candidat) ; erreur explicite si une paire manque.
- `capacityErrorDifference({ withRuleHistory, withoutRuleHistory, trueCapacity, step = 20 })` → D = |θ̂_avec − θ| − |θ̂_sans − θ| à la question `step`.
- `signedBias(...)` : moyenne de (θ̂_avec − θ̂_sans).
- `servedByProfileShare(histories)` et `fallbackCount(histories)` : part des positions imposées réellement servies par le profil, et nombre de retours à toutes les questions.

### 3.5 `equivalence-statistics.js`

| Fonction | Rôle | Méthode |
|---|---|---|
| `studentCumulative(t, degreesOfFreedom)` | Fonction de répartition de la loi de Student | Bêta incomplète du socle |
| `studentQuantile(p, degreesOfFreedom)` | Quantile | Dichotomie sur la fonction de répartition |
| `pairedEquivalenceTest({ differences, margin = 0.1, alpha = 0.05 })` | TOST de la partie A | Intervalle de confiance à 90 % de la moyenne de D, inclus dans [−marge, +marge] |

Valeurs de référence à tester : quantile 0,95 de Student à 499 degrés de liberté ≈ 1,648 ; à 10 degrés ≈ 1,812 ; TOST sur des différences construites (moyenne 0, écart-type connu) qui passe et qui échoue.

### 3.6 `interaction-analysis.js` (partie B)

- Lit `selection.json` (configuration de R4 retenue) ; refuse de tourner sans.
- Applique `findStopStep` (module de R4) aux conditions « avec règle » à θ₋ et θ₊.
- Calcule, par profil et par variante : FA(θ₊), AR(θ₋), les bornes de Clopper-Pearson et la décision d'intersection-union sur les 24 tests.
- `imposedFailureShare` : part des arrêts dont la série de k échecs contient une question imposée (`isImposedPosition`) ; part des arrêts à la question 19.

### 3.7 `imposed-questions-report.js`

Voir [section 7](#7-rapport).

---

## 4. Scripts

| Script | Entrées | Sorties |
|---|---|---|
| `generate-simulation-plan --plan imposed-questions --series V` (socle) | `inputs.json` | `jobs.ndjson` des conditions de ce plan |
| `run-simulation` (socle) | `inputs.json`, `jobs.ndjson` | `histories/<jobId>.ndjson`, ajoutés au dossier des simulations de R4 |
| `analyze-imposed-questions --part A` | `histories/`, `inputs.json` | `imposed-questions-a.json` |
| `analyze-imposed-questions --part B` | `histories/`, `selection.json` | `imposed-questions-b.json` |
| `report-imposed-questions` | `imposed-questions-a.json`, `imposed-questions-b.json` | `rapport-questions-imposees.md`, `*.svg` |

**Garde-fous :**

- `--part A` ne lit que les capacités estimées : il n'est **pas** soumis au verrou de la série V et peut tourner avant la sélection de R4.
- `--part B` refuse de tourner sans `selection.json` et sans un fichier `imposed-questions-a.json` réussi (ordre d'exécution du plan de validation).
- `export-simulation-inputs` fige les profils synthétiques dans `inputs.json` (si la décision 2 est retenue).

---

## 5. Formats de fichiers

| Fichier | Contenu |
|---|---|
| `inputs.json` (ajouts) | `syntheticProfiles` : `{ id, skillIds, coverage }` pour chaque profil |
| `histories/<jobId>.ndjson` (ajouts) | Champs `isImposedPosition`, `isServedByProfile`, `fellBackToAllChallenges` sur chaque question des conditions « avec règle » |
| `imposed-questions-a.json` | Par (profil, variante, θ) : moyenne de D, intervalle à 90 %, décision TOST, biais signé, part des positions servies, retours à toutes les questions, D aux questions 5, 10, 15 ; conclusion globale |
| `imposed-questions-b.json` | Par (profil, variante) : FA, AR, bornes, décisions ; part des arrêts dus aux questions imposées ; conclusion globale |

---

## 6. Analyse statistique

| Partie | Test | Nombre | Décision |
|---|---|---|---|
| A | TOST apparié sur D, marge ±0,1, intervalle à 90 % | 84 (3 profils × 4 variantes × 7 θ) | Tous passent (intersection-union) |
| B | Clopper-Pearson unilatéral à 95 % : FA ≤ 1 % à θ₊, AR ≥ 80 % à θ₋ | 24 (2 × 3 profils × 4 variantes) | Tous passent (intersection-union) |

Les fonctions binomiales viennent du socle ; seules la loi de Student et le TOST sont propres à ce plan.

---

## 7. Rapport

`report-imposed-questions` produit un rapport markdown et des SVG, avec les primitives graphiques du socle.

**Structure de `rapport-questions-imposees.md` :**

1. Entrées : positions imposées, profils et leur couverture, configuration de R4 retenue (partie B).
2. Partie A : tableau des 84 tests TOST ; biais signé ; part des positions servies par le profil ; retours à toutes les questions ; conclusion.
3. Partie B : tableau des 24 tests ; part des arrêts dus aux questions imposées ; arrêts à la question 19 ; conclusion.
4. Sensibilité à la longueur 16, avec les positions effectives [4, 9, 14], marquée comme descriptive.
5. Limites rappelées.

**Graphiques :**

| Graphique | Contenu |
|---|---|
| Effet sur l'estimation | Moyenne de D et son intervalle à 90 % par θ, bande ±0,1, petits multiples par profil |
| Trajectoires appariées | Capacité estimée moyenne question par question, avec et sans questions imposées, positions imposées marquées |
| Positions servies | Part des positions imposées servies par le profil, par profil et par position |
| Courbes d'arrêt (partie B) | AR(θ) avec et sans questions imposées, par profil |

Chaque graphique est accompagné du tableau de ses valeurs.

---

## 8. Tests

| Niveau | Quoi |
|---|---|
| Unitaires | `buildImposedPositions` (20, 18, 16) ; décoration de l'historique (position imposée, servie, retour) sur un cas construit avec un profil d'une seule compétence (attendu : questions 4 et 14 servies, 9 et 19 en retour) ; profils synthétiques sur une banque fictive ; appariement des passations et D ; loi de Student et TOST (valeurs de référence §3.5) ; rendu SVG et markdown (instantanés) |
| Intégration | Chaîne `generate → run → analyze-imposed-questions → report-imposed-questions` sur une petite banque fictive : appariement avec des passations « sans règle » simulées avant, garde-fous de la partie B |
| Production (P1) | Test de la stratégie avec `skills` : la règle des acquis filtre bien aux positions imposées |

---

## 9. Découpage en commits

Après le socle (commits 1 à 10 du plan de code de R4), dans cet ordre :

1. P1 : la stratégie de simulation transmet les acquis.
2. `imposed-positions.js`.
3. `synthetic-profiles.js` et ajout des profils à `export-simulation-inputs`.
4. `imposed-questions-jobs.js` et option `--plan imposed-questions` de `generate-simulation-plan`.
5. `paired-differences.js` et `equivalence-statistics.js`.
6. Script `analyze-imposed-questions --part A`.
7. `interaction-analysis.js` et `--part B` (après les commits de R4 qui fournissent `early-stop-evaluation.js` et `selection.json`).
8. `imposed-questions-report.js` et script `report-imposed-questions`, avec le test d'intégration.
9. *(optionnel)* P3 : extension de la route.

Les commits 1 à 6 peuvent être faits en parallèle des commits propres à R4.

---

## 10. Volumes et temps de calcul

| Condition (série V) | Passations |
|---|---|
| `sans-regle` aux 6 points intermédiaires | 12 000 |
| 3 profils à θ₋ et θ₊ | 48 000 |
| 3 profils aux 6 points intermédiaires | 36 000 |
| **Total pour ce plan** | **96 000** |
| Réutilisé du plan de R4 (`sans-regle` à θ±) | 16 000 |

- La partie B ne demande aucune simulation : elle évalue R4 a posteriori.
- Aux points 0, 2 et 4, l'embranchement M6 n'économise que 10 à 30 % du calcul ; ailleurs, il économise presque tout pour les variantes à `variationPercent` = 0,5.
- Si la règle des acquis change après la partie A, seules les conditions « avec règle » (84 000 passations) sont à resimuler.

---

## Changelog

- **2026-11-27** : document déplacé dans `simulations/plan/`, avec les autres plans.
- **2026-11-27** : création du document, par découpage de [plan-code-simulation-r4.md](./plan-code-simulation-r4.md).
  - Reprend P1, P3, les positions imposées, les profils synthétiques, la comparaison appariée et le TOST.
  - `isImposed` est remplacé par trois champs (`isImposedPosition`, `isServedByProfile`, `fellBackToAllChallenges`), ajoutés par un décorateur pour que le socle reste indépendant des règles testées.
  - Nouveaux modules : `imposed-questions-jobs.js`, `interaction-analysis.js` (partie B), rapport dédié avec trajectoires appariées et positions servies.
  - Partie A exécutable avant la sélection de R4 ; partie B verrouillée par `selection.json` et par la réussite de la partie A.
  - Volume : 96 000 passations, plus 16 000 réutilisées du plan de R4.
