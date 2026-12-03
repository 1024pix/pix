# Plan de code : famille 1 (estimation de la capacité)

Statut : **en cours de réalisation : étapes 1 à 4, 6 et 7 faites, simulation complète passée (2026-12-02) ; reste l'étape 8** (voir section 7 bis)

- **But :** le code nécessaire au [plan de simulation](plan-simulation-famille-1.md) et au [plan d'analyse](plan-analyse-famille-1.md).
- Vérifié dans le code le 2026-11-30 (`simulate-flash-assessment-scenario.js`, `scenario-simulator-controller.js`, `pick-answer-status-service.js`, `random.js`, `flash.js`, `version-repository.js`, `calibrated-challenge-repository.js`, `S3ObjectStorageProvider.js`).

Documents liés :

- [Plan de simulation](plan-simulation-famille-1.md)
- [Plan d'analyse](plan-analyse-famille-1.md)
- [Famille 1](../scenario/famille-1-estimation-capacite.md)

## 0. Reste à faire

Fait : étapes 1 à 4, 6 et 7 ; essai, temps 1, temps 2 et analyse finale passés sur la review app (2026-12-02) ; étape 5 non nécessaire. Étape 8 faite ; décisions sur H1.3 et la règle de choix appliquées (2026-12-03). Reste : relancer l'analyse finale, puis la synthèse. Détails en section 7 bis.

### 0.1 En attente de l'utilisateur

- [x] Nom du bucket : préfixe **`DIAG_NEXTGEN`** (décidé le 2026-12-02) ; variables, sur le modèle des autres buckets : `DIAG_NEXTGEN_STORAGE_{ACCESS_KEY_ID, SECRET_ACCESS_KEY, ENDPOINT, REGION, BUCKET_NAME}`.
- [x] Poser ces variables sur `pix-api-review-pr19188` (au 2026-12-02 : aucune variable `DIAG_NEXTGEN*`).
  - Les poser directement sur `pix-api-review-pr19188`.
- [x] PR ouverte : [#19188](https://github.com/1024pix/pix/pull/19188) ; review app `pix-api-review-pr19188` (en marche, vérifié le 2026-12-01).
- [x] Version du référentiel à simuler : **23** (décidé le 2026-12-02).
- [x] Transférer la version 23 (version, sujets, questions calibrées) de `pix-api-recette` vers `pix-api-review-pr19188`, avec `scripts/transferer-version.sh` (non versionné).
- [x] Déployer la branche sur la review app (fait le 2026-12-02 ; dernier déploiement : `b8e37b4174`, après la revue de code).
- [x] **Règle de H1.3** (décidé le 2026-12-03) : échec seulement si l'IC est entièrement hors de [90 % ; 98 %] ; H1.3 n'est plus indécise.
- [x] **Règle de choix du paramétrage** (décidé le 2026-12-03) : bord de la banque hors verdict ; plus grande bande de validité, puis actuel à égalité, puis plus petite EQM ; plus de « paramétrage acceptable ».
- [x] Coefficient **c** de H1.5 : 0,5, jugée sur la zone |θ − départ| < 5 (décidé le 2026-12-01).
- [x] Place de H1.5 : informative (décidé le 2026-12-01).

### 0.2 Code

- [x] **Étape 2 : bucket S3, UUID, manifestes, reprise** (sections 4.3, 4.5) — faite le 2026-12-02
  - [x] client S3 **dédié** (`shared/storage.js`, décidé le 2026-12-02) construit à partir des variables `DIAG_NEXTGEN_STORAGE_*` (une seule constante pour leurs noms) ;
    - le provider de l'API n'est pas utilisé : il liste 1 000 clés au plus, sans préfixe, et marque tout en `gzip` ;
  - [x] dépôt en flux compressé (`toJsonLines` → `zlib.createGzip` → `Upload`), lecture en flux, listage par préfixe et paginé ;
  - [x] noms des fichiers et découpage en lots (`passation-files.js`) ;
  - [x] UUID du lancement (générateur injecté ; `crypto.randomUUID()` au branchement, étape 3) ;
  - [x] dépôt du manifeste au démarrage, puis à la fin (`completeManifest`), et en cas d'erreur (`interrompue`) ;
  - [x] reprise : `listKeys`, lots déjà déposés sautés, `markManifestResumed` (option `--resumeSimulationId` branchée à l'étape 3) ;
  - [x] passations d'un lot (`batch-records.js`) : configuration de la cellule, simulation, format enregistré ;
  - [x] test : deux lancements de même plan, UUID différents, mêmes passations ; reprise après interruption, mêmes passations qu'un lancement sans interruption.
- [x] **Étape 2 bis : effets du rapport** (section 4.6) — faite le 2026-12-02
  - [x] `report-simulations/publish-report.js` : lit tous les `manifest.json`, dépose `rapport/index.json` et `rapport/index.html` ; `report-simulations/index.js` pour le relancer à la main ;
  - [x] appel à la fin de chaque lancement de simulation, réussi ou non ; un échec du rapport n'est qu'un avertissement ;
  - [x] appel à la fin de chaque lancement d'analyse (`publishReportSafely`, partagé avec la simulation).
- [x] **Étape 3 : script de simulation** (section 4.2) — faite le 2026-12-02, essai validé
  - [x] `simulate-capacity-estimation/index.js` avec `Script` / `ScriptRunner` : `--versionId`, `--planKey`, `--kind`, `--from`, `--to`, `--batchSize`, `--fromAnalysisId`, `--resumeSimulationId`, `--smokeTest` (`--workers` : étape 5) ;
  - [x] chargement unique de la version (`versionApi.getById`) et des questions calibrées (`findActiveFlashCompatible`) ; dépôt de `plan.json`, `banque.json` et `banque-resume.json` (étape E2) ;
  - [x] lots cellules × passations, avec `createBatchRecordsGenerator` et `runBatches` (étape 2) ;
  - [x] suivi dans les logs (lot déposé, pourcentage, durée moyenne d'un lot, temps restant) ;
  - [x] empreinte SHA-256 du plan ; commit déployé lu dans `CONTAINER_VERSION` (variable déjà lue par `scalingo-detector.js`) ;
  - [x] reprise : refusée si plan, version, type, plage ou nombre de cellules diffèrent du lancement d'origine ;
  - [x] temps 2 : `analyses/<id>/cellules-a-completer.json` au format `{ "cellKeys": string[] }` (contrat pour l'analyse intermédiaire, étape 6) ;
  - [x] essai `--smokeTest` sur `pix-api-review-pr19188` : 0 passation courte, 0 % d'écart de compétences, au moins 5 questions possibles ; environ 0,9 s par lot de 10 passations.
- [x] **Étape 4 : début de l'analyse** (section 5) — faite le 2026-12-02
  - [x] `analyse-capacity-estimation/index.js` : `--simulationIds`, `--stage` ; lancements terminés, même plan et même version exigés (`analysis-inputs.js`) ;
  - [x] UUID et manifeste de l'analyse, `terminee` ou `interrompue` (`analysis-run.js`) ; rapport régénéré à la fin ;
  - [x] lecture en flux des `.jsonl.gz` sur le bucket (`readRunPassations`) ; `features.js` (une ligne résumée par passation) ;
  - [x] contrôles préalables (`preliminary-checks.js`) : passations courtes, règle d'écart levée (par θ), questions possibles minimales (par θ), passations par cellule ; déposés dans `controles-prealables.json` ;
  - [x] `jstat` en `dependencies` : ajouté à l'étape 6, où il sert (`jstat@1.9.6`, version exacte) ;
    - poste local en Node 25.5.0 (le projet demande 26.13.1) : npm y supprimait les champs `libc` du lockfile ; lockfile restauré, seules les 6 lignes de `jstat` ajoutées (`npm ls jstat` cohérent) ;
  - [ ] contrôle de reproductibilité (rejouer 5 passations depuis leur graine) : reporté, demande la configuration complète de la cellule.
- [ ] **Étape 5 : parallélisme** : `worker_threads`, un lot de cellules par worker ; chaque worker dépose ses fichiers.
  - Non nécessaire pour la famille 1 (temps 1 en 1 h 25, temps 2 en 1 h 40, sur un cœur) ; gardée pour les familles suivantes.
- [x] **Étape 6 : statistiques et décisions** — faite le 2026-12-02 ; analyse intermédiaire `61ef71b5-ce03-4145-b556-b408a50b7ced`
  - [x] `thresholds.js`, `statistics.js` (`jstat`), `cell-statistics.js`, `decisions.js` (avec l'écart entre départs, H1.4), `results.js`, `stage-outputs.js` ;
  - [x] analyse intermédiaire → `cellules-a-completer.json` (`{ cellKeys, cells: [{ cellKey, undecidedHypotheses }] }`) ; analyse finale → `resultats.json` ;
  - [x] seuils copiés dans le manifeste de chaque analyse.
- [x] **Étape 7 : temps 2** — faite le 2026-12-02 (code écrit à l'étape 3 : `--fromAnalysisId`, `resolveRunCells`) ; lancement `631cb81d-1d89-4460-b2b5-2e56f02b60d8` (217 cellules, passations 200 à 500) ; analyse finale `e25a7ec4-dd69-4836-b6d2-fc46371574e2`.
- [ ] **Étape 8 : résultats** : `chart-data.js`, `resultats.json`, `rapport.html` (Vega-Lite), synthèse dans la fiche de la famille 1.
  - [x] `resultats.json` (fait à l'étape 6) ;
  - [x] page HTML des courbes (code écrit le 2026-12-02, non commité) : `results-page.js` (données de la page, fonctions pures), `results-html.js` (rendu) ;
    - déposée par l'analyse finale : `analyses/<id>/rapport.html` ;
    - pour une analyse déjà sur le bucket : `render-results-page.js --analysisId <UUID>` ;
    - en local, sans base ni bucket : `render-results-page-locally.js --results resultats.json --checks controles-prealables.json --output rapport.html` ;
    - ajout par rapport à l'exemple : bandeau des cellules en échec seulement sur des hypothèses indécises ; contrôles préalables lus dans `controles-prealables.json` ;
  - [x] exposition (2026-12-03, non commitée) : `exposure.js` ; tableau par cellule : questions distinctes (cellule, et par paramétrage sur tous les θ), compétences distinctes par passation (moyenne, minimum), nombre moyen de réponses par compétence (colonnes 1.1, 1.2…, index lu dans le référentiel, ordre croissant) ; demande de relancer l'analyse finale ;
  - [x] page : triangles pleins hors zone de H1.5 (au lieu de cercles creux), légende sous chaque graphique, clic pour agrandir un graphique ;
  - [x] page en 5 onglets (2026-12-03) : 1. résumé (paramètres fixes, paramètres qui varient, hypothèses) ; 2. synthèse et contrôles préalables ; 3. cellules par nombre d'hypothèses en échec ; 4. exposition ; 5. graphiques, chacun précédé de ses clés de lecture ;
    - configuration du lancement enregistrée dans `resultats.json` (`simulation-configuration.js`) ; pour une analyse plus ancienne, reconstruite depuis `plan.json` par `render-results-page.js` (ou `--plan` en local) ;
  - [ ] page vérifiée dans un navigateur sur l'analyse finale relancée ;
  - [ ] synthèse dans la fiche de la famille 1, une fois H1.3 et la règle de choix tranchées.

### 0.3 À vérifier

- [ ] Scalingo n'installe pas les `devDependencies` en production.
- [x] Variable d'environnement qui donne le commit déployé : `CONTAINER_VERSION` (lue aussi par `src/shared/infrastructure/open-telemetry/scalingo-detector.js`).
- [x] Nom de la review app : `pix-api-review-pr19188`.
- [x] Taille de conteneur adaptée : `M` a suffi pour tous les lancements (simulations et analyses, 2026-12-02).

## 0 bis. Commandes à lancer

- **Provisoires** : les scripts `index.js` n'existent pas encore (étapes 2 à 8) ; options reprises des sections 4.2 et 5.
- Toutes les commandes se lancent depuis la racine du dépôt, en local ; les scripts tournent sur la review app.

### Préparation (une fois)

```bash
RA=pix-api-review-pr19188                         # PR #19188
PLAN_KEY=plans/20261202/famille-1.json            # chemin du plan sur le bucket (décidé le 2026-12-02 ; le plan n'est pas versionné)
SCRIPTS=scripts/simulations                       # chemin dans le conteneur (racine = api/)

# Variables du bucket posées ?
scalingo --app $RA env | grep DIAG_NEXTGEN_STORAGE

# Version à simuler et nombre de questions calibrées
scalingo --app $RA pgsql-console
#   SELECT id, scope, status FROM certification_versions WHERE scope = 'CORE' ORDER BY id;
#   SELECT "versionId", count(*) FROM "certification-frameworks-challenges"
#     WHERE difficulty IS NOT NULL AND discriminant IS NOT NULL GROUP BY "versionId";
VERSION_ID=23                                     # décidé le 2026-12-02

# Pour télécharger depuis le bucket (AWS CLI ou équivalent)
BUCKET=<nom du bucket>
# endpoint et clés du bucket : profil AWS history-sandbox
LOCAL=docs/fr/generated/cat_improvement/simulations/resultats/famille-1

# Dépôt du plan sur le bucket (une fois, puis à chaque changement du plan)
aws s3 cp docs/fr/generated/cat_improvement/simulations/plans/famille-1.json s3://$BUCKET/$PLAN_KEY --profile=history-sandbox
```

### Test (essai, étapes E1 et E2)

```bash
# 1. Essai : 3 cellules × 10 passations, au premier plan pour voir les erreurs
scalingo --app $RA run --size M \
  node $SCRIPTS/simulate-capacity-estimation/index.js \
  --versionId $VERSION_ID --planKey $PLAN_KEY --kind essai --smokeTest
ESSAI_ID=<UUID affiché au démarrage>

# 2. Contrôles préalables sur l'essai
scalingo --app $RA run --size M \
  node $SCRIPTS/analyse-capacity-estimation/index.js --simulationIds $ESSAI_ID --stage intermediaire
ANALYSE_ESSAI_ID=<UUID affiché>

# 3. Rapport (déjà régénéré à la fin de chaque lancement ; à relancer au besoin)
scalingo --app $RA run node $SCRIPTS/report-simulations/index.js

# 4. Récupération : manifeste, banque (E2), rapport
aws s3 cp s3://$BUCKET/simulations/$ESSAI_ID/ $LOCAL/essai/ --recursive \
  --exclude "passations/*" --profile=history-sandbox
aws s3 cp s3://$BUCKET/analyses/$ANALYSE_ESSAI_ID/ $LOCAL/essai/analyse/ --recursive --profile=history-sandbox
aws s3 cp s3://$BUCKET/rapport/ $LOCAL/rapport/ --recursive --profile=history-sandbox
```

- **À lire après l'essai** : durée par passation (pour choisir la taille et `--workers`), `banque.json` (questions faciles dans au moins 7 compétences), contrôles préalables, courbes de pente (pour fixer c).

### Vraie simulation (étapes E3 à E6)

```bash
# 1. Temps 1 : passations 0 à 200, en arrière-plan
scalingo --app $RA run --detached --size M \
  node $SCRIPTS/simulate-capacity-estimation/index.js \
  --versionId $VERSION_ID --planKey $PLAN_KEY --kind temps-1 --from 0 --to 200
scalingo --app $RA logs -f                      # UUID du lancement et avancement
TEMPS_1_ID=<UUID>

# 1 bis. Si le conteneur s'arrête : reprise sous le même UUID
scalingo --app $RA run --detached --size M \
  node $SCRIPTS/simulate-capacity-estimation/index.js \
  --versionId $VERSION_ID --planKey $PLAN_KEY --kind temps-1 --from 0 --to 200 \
  --resumeSimulationId $TEMPS_1_ID

# 2. Analyse intermédiaire : cellules indécises
scalingo --app $RA run --detached --size L \
  node $SCRIPTS/analyse-capacity-estimation/index.js --simulationIds $TEMPS_1_ID --stage intermediaire
ANALYSE_INTERMEDIAIRE_ID=<UUID>

# 3. Temps 2 : complément à 500 passations pour ces cellules seulement
scalingo --app $RA run --detached --size M \
  node $SCRIPTS/simulate-capacity-estimation/index.js \
  --versionId $VERSION_ID --planKey $PLAN_KEY --kind temps-2 --from 200 --to 500 \
  --fromAnalysisId $ANALYSE_INTERMEDIAIRE_ID
TEMPS_2_ID=<UUID>

# 4. Analyse finale
scalingo --app $RA run --detached --size L \
  node $SCRIPTS/analyse-capacity-estimation/index.js \
  --simulationIds $TEMPS_1_ID,$TEMPS_2_ID --stage finale
ANALYSE_FINALE_ID=<UUID>

# 5. Récupération des résultats (JSON, page HTML) et du rapport
aws s3 cp s3://$BUCKET/analyses/$ANALYSE_FINALE_ID/ $LOCAL/finale/ --recursive --profile=history-sandbox
aws s3 cp s3://$BUCKET/rapport/ $LOCAL/rapport/ --recursive --profile=history-sandbox
```

- **Après l'analyse finale** : reporter la synthèse et `ANALYSE_FINALE_ID` dans la fiche de la famille 1 ; la famille 2 citera cet UUID (`referenceAnalysisId`).
- **Tailles** (`M`, `L`, `XL`) : indicatives, à ajuster selon l'essai.

## Sommaire

0. [Reste à faire](#0-reste-à-faire) · [Commandes à lancer](#0-bis-commandes-à-lancer)
1. [Choix](#1-choix)
2. [Vue d'ensemble](#2-vue-densemble)
3. [Partie A : configuration de simulation, en mémoire](#3-partie-a--configuration-de-simulation-en-mémoire)
4. [Partie B : lancer les simulations sur la review app](#4-partie-b--lancer-les-simulations-sur-la-review-app)
5. [Partie C : analyser](#5-partie-c--analyser)
6. [Tests](#6-tests)
7. [Ordre de réalisation](#7-ordre-de-réalisation)
8. [Risques](#8-risques)
9. [Questions ouvertes](#9-questions-ouvertes)

---

## 1. Choix

- **Tout en Node** ; analyse avec `jstat` et courbes en page HTML (décidé le 2026-11-30).
- **Simulation et analyse exécutées sur la review app Scalingo** (décidé le 2026-11-30) ; résultats des simulations **et** de l'analyse déposés sur le bucket S3 :
  - base : celle de la review app (`DATABASE_URL`, déjà lue par l'API) ;
  - version du référentiel : **paramètre du script** (`--versionId`).
- **Script plutôt que la route `POST /api/scenario-simulator`.** Il appelle **le même usecase** `simulateFlashAssessmentScenario`, avec des dépendances injectées :
  - même code de sélection et d'estimation que la route ;
  - aléa initialisable : on injecte `pickChallenge` et `pickAnswerStatus`, **seuls** usages de `Math.random` dans `certification/evaluation/domain` et `certification/shared/domain` (vérifié) ;
  - compétence de chaque question disponible, pour contrôler la règle d'écart ;
  - questions chargées **une fois** ; pas de requête en base par passation.
- **Aucun résultat conservé sur la review app** (décidé le 2026-11-30) : ni fichier sur le disque du conteneur, ni table en base.
  - Passations, banque, résultats d'analyse : produits en mémoire et envoyés **en flux** directement sur le bucket S3.
  - Seule entrée sur le disque : le fichier de plan, déployé avec l'API (`api/scripts/simulations/plans/`), lu au démarrage.
- **Aucune écriture de version en base** : la configuration de la famille 1 remplace en mémoire celle de la version chargée (partie A).
  - Le usecase ne se sert de la version que pour sa configuration et son identifiant (questions calibrées) : vérifié.
  - Évite C19 (paramètres perdus par l'admin) et la copie des tables de la version.

## 2. Vue d'ensemble

| Partie | Rôle | Où ça tourne | Emplacement |
|---|---|---|---|
| A | Construire la configuration de la famille 1 | Dans le script B | `api/scripts/simulations/simulate-capacity-estimation/configuration.js` |
| B | Simuler les passations, déposer les résultats | Review app (`scalingo run`) | `api/scripts/simulations/simulate-capacity-estimation/` |
| C | Contrôles, indicateurs, tests, courbes ; lit les passations sur S3, y dépose ses résultats | Review app (`scalingo run`), après la mise à disposition des résultats | `api/scripts/simulations/analyse-capacity-estimation/` |

- **Pourquoi l'analyse est dans l'API** : `docs/fr/generated/` est ignoré par git, donc absent de la review app.
- **En local** : seulement le téléchargement des fichiers finaux (JSON et page HTML) depuis le bucket, pour les lire.

- **Copie sur le poste de l'utilisateur**, pour la lecture : `docs/fr/generated/cat_improvement/simulations/resultats/famille-1/` (ignoré par git). Rien n'est gardé sur la review app.
- **Style** : fonctions pures pour tout le calcul ; base, fichiers, stockage, console et variables d'environnement isolés dans une couche fine.

## 3. Partie A : configuration de simulation, en mémoire

### 3.1 Fichier de plan de simulation (paramètre du script)

- Un fichier JSON décrit **la grille**, pas la liste dépliée des cellules (décidé le 2026-11-30, à la place d'un tableau de configurations).
- Exemple pour la famille 1 :

```json
{
  "name": "famille-1",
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
    "earlyStopConfidence": null
  },
  "grid": {
    "initialCapacity": [-6, -3, 0, 3, 6],
    "variationPercent": [0.5, 0],
    "capacity": { "from": -7, "to": 7, "step": 0.5 }
  }
}
```

- `challengesConfiguration` : **surcharges** de la configuration de la version ; une clé absente garde la valeur de la version.
  - Pour retirer `questionNumberToPickFromSkillList` (C20) : `"questionNumberToPickFromSkillList": null` dans le fichier, traduit par « clé supprimée ».
- `grid` : chaque clé est une liste de valeurs ou un intervalle `{ from, to, step }` ; une clé peut être un paramètre de l'algorithme (ex. `challengesBetweenSameCompetence: [5, 6]`) : plus besoin d'une version par valeur (lève C6).
- Le numéro de passation (`--from`, `--to`) et l'analyse intermédiaire qui donne les cellules à compléter (`--fromAnalysisId`) restent des paramètres de ligne de commande : le même fichier sert au temps 1 et au temps 2.
- **Le plan n'est pas versionné ; il est déposé sur le bucket** (décidé le 2026-12-02) et le script le lit avec `--planKey <chemin sur le bucket>` (pour la famille 1 : `plans/20261202/famille-1.json`).
  - Copie locale, hors git : `docs/fr/generated/cat_improvement/simulations/plans/famille-1.json` ; dépôt : `aws s3 cp <copie locale> s3://$BUCKET/$PLAN_KEY --profile=history-sandbox`.
  - Le chemin (`planKey`) est enregistré dans le manifeste de chaque lancement et figure dans les rapports : rapport des lancements (JSON et page) et `resultats.json` (`planKeys`).
  - L'empreinte SHA-256 est calculée sur le texte lu sur le bucket : pour combiner des lancements (temps 1 et temps 2), le fichier déposé doit être identique octet pour octet.
  - Historique : `--file` refusé par Scalingo avec `--detached` ; plan versionné dans l'API (`api/scripts/simulations/plans/`) du 2026-12-02 matin jusqu'au passage sur le bucket.
- Une copie du plan est aussi déposée avec chaque lancement (`simulations/<id>/plan.json`) et relue par l'analyse.

### 3.2 Fonctions pures

| Fonction | Rôle |
|---|---|
| `parseSimulationPlan(json)` | Valide le fichier (clés connues, types) ; erreur explicite sinon |
| `expandGrid(grid)` | Liste des cellules (produit cartésien), chaque cellule = un objet de paramètres |
| `buildChallengesConfiguration({ versionConfiguration, planOverrides, cell })` | Configuration de la cellule : version, puis surcharges du plan, puis paramètres de la cellule ; renvoie un `FlashAssessmentAlgorithmConfiguration`, qui rejette une configuration invalide |
| `withChallengesConfiguration(version, configuration)` | Copie de la version avec la configuration de la cellule (la version chargée n'est pas modifiée) |

- `initialCapacity` et `variationPercent` passent aussi au usecase, qui les applique à la configuration.

## 4. Partie B : lancer les simulations sur la review app

### 4.1 Fonctions pures

| Module | Fonction | Rôle |
|---|---|---|
| `seeded-random.js` | `createSeededRandom(seed)` | Générateur reproductible (mulberry32), renvoie `() => nombre dans [0, 1[` |
| | `buildPassationSeed({ capacity, passationIndex })` | Graine déterministe (hachage du θ réel et du numéro de passation) ; **ne dépend ni** du paramétrage **ni** du plan de simulation, pour apparier les paramétrages et les familles (C4) |
| `pickers.js` | `createAnswerPicker({ capacity, nextRandom })` | Même formule 2PL que `pickAnswerStatusForCapacity`, avec l'aléa injecté |
| | `createChallengePicker({ probabilityToPickChallenge, nextRandom })` | Même logique que `random.binaryTreeRandom`, avec l'aléa injecté |
| `cells.js` | `buildCellKey(cell)` | Ex. `initialCapacity=-3_variationPercent=0.5_capacity=-7` (toutes les clés de la grille, triées) |
| | `selectCells(cells, cellKeys)` | Cellules à compléter au temps 2 |
| `passation-record.js` | `toPassationRecord({ cell, passationIndex, seed, simulationReport })` | Format enregistré (section 4.4), avec `competenceId` = `challenge.skill.competenceId` |
| `bank-summary.js` | `summarizeBank(challenges)` | Questions par compétence et par tranche de difficulté (étape E2) |

- **Deux générateurs par passation** (réponses, choix des questions), dérivés de la même graine : changer un paramètre de sélection ne décale pas le tirage des réponses.
- **Appariement (C4)** : pour un même θ et un même numéro de passation, les 10 paramétrages reçoivent la même graine ; même candidat simulé, mêmes tirages tant que les questions posées sont les mêmes.

### 4.2 Couche d'effets

- **Paramètres du script** (`Script` / `ScriptRunner` de `src/shared/application/scripts/`) :
  - `--versionId` (obligatoire) : version du référentiel ;
  - `--plan` (obligatoire) : chemin du fichier de plan de simulation (section 3.1) ;
  - `--from`, `--to` : numéros de passation (0–200 au temps 1, 200–500 au temps 2) ;
  - `--fromAnalysisId` : UUID de l'analyse intermédiaire dont on reprend la liste des cellules à compléter (temps 2) ; par défaut, toutes les cellules ;
  - `--resumeSimulationId` : UUID d'un lancement interrompu, à reprendre (section 4.5) ;
  - `--kind` : `essai`, `temps-1`, `temps-2` ou `complement-appariement`, enregistré dans le manifeste ;
  - `--workers` : nombre de threads, par défaut le nombre de cœurs du conteneur moins 1 ;
  - `--smokeTest` : essai de l'étape E1 (3 cellules × 10 passations).
- **Chargement, une fois :**
  - version : `versionRepository.getById({ id: versionId })` ; la configuration de chaque cellule est construite par la partie A ;
  - questions : `calibratedChallengeRepository.findActiveFlashCompatible({ locale: 'fr-fr', version })` ;
  - `banque.json` (difficulté et discriminant calibrés, acquis, compétence, sujet de chaque question) : sert à E2, au calcul de θ_seuil de la famille 3 et, plus tard, à un script hors ligne.
- **Simulation d'une passation :** appel direct de la fonction `simulateFlashAssessmentScenario` (import du fichier du usecase), avec :
  - `versionApi` factice : `{ getById: async () => cellVersion }` (version avec la configuration de la cellule) ;
  - `calibratedChallengeRepository` factice : `{ findActiveFlashCompatible: async () => challenges }` ;
  - `flashAlgorithmService` : le vrai (`algorithm-methods/flash.js`) ;
  - `pickAnswerStatus`, `pickChallenge` : ceux de 4.1 ;
  - `initialCapacity`, `variationPercent` : ceux de la cellule ; `stopAtChallenge` : 20.
- **Parallélisme :** `worker_threads`, un lot de cellules par worker ; version et questions transmises aux workers (pas de requête en base dans les workers).
- **Suivi** (sortie d'erreur, pour ne pas mêler aux résultats) : passations faites, durée moyenne, temps restant estimé.

### 4.3 Dépôt des résultats sur un bucket S3

- **Décision (2026-11-30) :** résultats écrits sur un bucket S3 (un conteneur `scalingo run` a un disque éphémère).
- **Client :** `S3ObjectStorageProvider.createClient(...)` de l'API (`src/shared/storage/`), déjà utilisé par d'autres exports.
  - `startUpload({ filename, readableStream })` : dépôt en flux du fichier compressé ;
  - `listFiles()` : fichiers déjà déposés, pour la reprise ;
  - `readFile({ key })` : lecture des passations par l'analyse, sur la review app.
- **Variables d'environnement de la review app** (noms proposés, sur le modèle des autres buckets de `config/config.js`) :
  - `DIAG_NEXTGEN_STORAGE_ACCESS_KEY_ID`, `DIAG_NEXTGEN_STORAGE_SECRET_ACCESS_KEY` ;
  - `DIAG_NEXTGEN_STORAGE_ENDPOINT`, `DIAG_NEXTGEN_STORAGE_REGION`, `DIAG_NEXTGEN_STORAGE_BUCKET_NAME`.
  - Préfixe `DIAG_NEXTGEN` décidé le 2026-12-02 ; suffixes repris du modèle des autres buckets.
  - Lues dans la couche d'effets du script, pas dans `config/config.js` (code de POC).
- **Clés des fichiers :** rangées par UUID de lancement (section 4.5) : `simulations/<simulationId>/passations/<cellKey>_passations-<début>-<fin>.jsonl.gz`.
  - Un fichier par cellule et par lot, déposé dès qu'il est fini.
  - **Sans passage par le disque** : les lignes JSON passent par un flux de compression (`zlib.createGzip`) branché sur `startUpload`. Chaque worker dépose lui-même ses fichiers.
  - Un lot interrompu n'est pas déposé : il est recalculé à la reprise.
  - **Reprise** (`--resumeSimulationId`) : le script liste les fichiers déjà déposés sous ce lancement et ne recalcule pas ceux qui existent.
  - `manifest.json`, `plan.json` (copie du fichier de plan) et `banque.json` sont déposés sous `simulations/<simulationId>/`.
- **Lancement :** `scalingo --app <review app> run --detached --size <taille> node scripts/simulations/simulate-capacity-estimation/index.js --versionId <id> --planKey plans/20261202/famille-1.json --kind temps-1 --from 0 --to 200`.
  - Le script affiche l'UUID du lancement dès le démarrage, et le dépose dans le manifeste.
- **Résultats de l'analyse** : déposés sous `analyses/<analysisId>/` (voir la partie C).
- **Récupération en local** : téléchargement des seuls fichiers d'analyse (JSON, page HTML) depuis le bucket, avec l'outil de son choix ; copie vers `resultats/famille-1/`.

### 4.4 Format enregistré

Une ligne JSON par passation :

- `simulationId` (UUID du lancement), `planName`, `versionId`, `cell` (paramètres de la cellule : `initialCapacity`, `variationPercent`, `capacity` = θ réel…), `passationIndex`, `seed` ;
- `answers` : liste, une entrée par réponse :
  - `challengeId`, `skillId`, `competenceId`, `difficulty`, `discriminant` ;
    - `skillId` sert à la famille 2 : savoir si une position imposée a été servie par le profil cible (la règle revient à toutes les questions sans le signaler).
  - `answerStatus` (`ok` / `ko`) ;
  - `estimatedCapacity`, `errorRate` (après la réponse) ;
  - `numberOfAvailableChallenges`.
- Volume estimé : environ 350 Mo non compressé pour 145 000 passations ; quelques dizaines de Mo compressé.

### 4.5 Identifiants (UUID), liens et manifestes

Décidé le 2026-12-01.

- **Un UUID par lancement de simulation** (`simulationId`) : essai, temps 1, temps 2, complément pour l'appariement ; chacun a le sien.
- **Un UUID par lancement d'analyse** (`analysisId`) : intermédiaire ou finale.
- **Génération** : `crypto.randomUUID()` (Node), dans la couche d'effets, au démarrage.
  - N'utilise pas `Math.random` : compatible avec le garde-fou sur l'aléa (section 6).
  - **Sans effet sur les graines** : elles ne dépendent que du θ réel et du numéro de passation ; l'appariement est conservé.
- **Les liens entre lancements passent par ces UUID**, jamais par des noms de dossiers :
  - le temps 2 cite l'analyse intermédiaire qui l'a déclenché (`--fromAnalysisId`), et donc les lancements qu'elle a lus ;
  - une analyse cite les lancements de simulation qu'elle lit (`--simulationIds`) ;
  - la famille 2 cite l'analyse finale de la famille 1 (`referenceAnalysisId`), d'où elle tire le paramétrage retenu et les passations de référence.
- **Reprise d'un lancement interrompu** : `--resumeSimulationId` garde l'UUID d'origine ; un nouveau lancement n'est créé que pour un nouveau travail.
- **Rangement sur le bucket :**

```
simulations/<simulationId>/manifest.json
simulations/<simulationId>/plan.json
simulations/<simulationId>/banque.json
simulations/<simulationId>/passations/<cellKey>_passations-<début>-<fin>.jsonl.gz
analyses/<analysisId>/manifest.json
analyses/<analysisId>/cellules-a-completer.json        (analyse intermédiaire)
analyses/<analysisId>/resultats.json                   (analyse finale)
analyses/<analysisId>/rapport.html                     (analyse finale)
rapport/index.json
rapport/index.html
```

- **Manifeste d'un lancement de simulation** (`manifest.json`), écrit au démarrage puis mis à jour à la fin :
  - `simulationId`, `kind` (`essai`, `temps-1`, `temps-2`, `complement-appariement`), `status` (`en-cours`, `terminee`, `interrompue`) ;
  - `startedAt`, `endedAt` ;
  - `planName`, empreinte SHA-256 du plan, `versionId`, commit déployé (si l'environnement de la review app le fournit ; à vérifier) ;
  - paramètres : `from`, `to`, nombre de cellules ;
  - liens : `fromAnalysisId`, `resumedFrom` le cas échéant ;
  - bilan : nombre de passations déposées, liste des fichiers.
- **Manifeste d'un lancement d'analyse** :
  - `analysisId`, `stage` (`intermediaire`, `finale`), `status`, `startedAt`, `endedAt` ;
  - liens : `simulationIds` lus, et pour la famille 2 `referenceAnalysisId` ;
  - seuils utilisés (copie de `thresholds.js`) ;
  - sorties : liste des fichiers ; pour l'analyse finale, résumé (paramétrage retenu, plage tenue).
- **Fonctions pures** (`manifests.js`) : `buildSimulationManifest(...)`, `buildAnalysisManifest(...)`, `completeManifest(manifest, { status, endedAt, files })`.

### 4.6 Rapport des simulations et des résultats

Décidé le 2026-12-01 : JSON et page HTML sur le bucket.

- **Script** `api/scripts/simulations/report-simulations/index.js`, sur la review app :
  - lit tous les `manifest.json` sous `simulations/` et `analyses/` ;
  - dépose `rapport/index.json` et `rapport/index.html` ;
  - **appelé aussi à la fin de chaque lancement** (simulation ou analyse) : le rapport est toujours à jour.
- **Contenu** :
  - une ligne par lancement : UUID, type, plan, version, dates, statut, volume ;
  - les liens entre UUID : quelle analyse a lu quels lancements, quel temps 2 vient de quelle analyse, quelle famille 2 repose sur quelle famille 1 ;
  - les incohérences : lancement `en-cours` depuis longtemps (probablement interrompu), analyse qui cite un lancement absent.
- **Page HTML** : tableau filtrable (plan, type, statut), lien de chaque UUID vers les UUID liés ; un seul fichier, données JSON intégrées, comme les pages de résultats.
- **Fonctions pures** (`report.js`) : `buildReportIndex(manifests)`, `findInconsistencies(index, now)`.
- **Exemple** (données fictives, produit par les vraies fonctions) : [exemples/rapport/](../exemples/rapport/README.md).

## 5. Partie C : analyser

- **Exécution sur la review app** (décidé le 2026-11-30), une fois les passations déposées sur le bucket :
  - lit les fichiers `.jsonl.gz` sur le bucket (`listFiles`, `readFile`), en flux ;
  - dépose ses résultats sur le bucket, sous `analyses/<analysisId>/`, avec son manifeste (section 4.5).
- **Node**, avec `jstat` pour les quantiles des lois de Student et bêta.
  - `jstat` n'est pas dans les dépendances de l'API : ajouté en `dependencies` (décidé le 2026-12-01 ; et non `devDependencies`, que Scalingo n'installerait pas en production) dans `api/package.json`, sur la branche de POC.
  - Seuls imports de l'API : le client S3 (`S3ObjectStorageProvider`) et `Script` / `ScriptRunner`.
- **Paramètres du script** : `--simulationIds` (UUID des lancements à lire), `--stage` (`intermediaire` ou `finale`).
  - Le plan et la version sont lus dans les manifestes des lancements cités ; l'analyse vérifie qu'ils ont tous le même plan (même empreinte) et la même version.

| Module | Fonctions pures | Rôle |
|---|---|---|
| `features.js` | `getFinalEstimate(answers)`, `getMeanSlope(estimates, initialCapacity, { from, to })`, `countSameCompetenceViolations(competenceIds, gap)` | Une ligne par passation : θ̂, `errorRate`, erreur, couverture, pente moyenne sur les questions 1 à 10, contrôles |
| `statistics.js` | `computeMeanConfidenceInterval(errors, confidence)`, `computeClopperPearsonLowerBound(successes, total, confidence)`, `computeClopperPearsonInterval(successes, total, confidence)` | Intervalles de la section 3 du plan d'analyse (`jStat.studentt.inv`, `jStat.beta.inv`) |
| `cell-statistics.js` | `summarizeCell(passationFeatures)` | Statistiques d'une cellule : biais, p₁, couverture, EQM, pente moyenne (I5) et pente moyenne par question |
| `decisions.js` | `buildCellVerdicts(cellStatistics, thresholds)`, `isUndecidedCell(cellStatistics, thresholds)`, `findHeldCapacityRange(verdictsByCapacity)`, `chooseRetainedSetting(settingSummaries)` | Réussite par hypothèse, cellules indécises, plage tenue, paramétrage retenu |
| `departure-effect.js` | `computeDepartureSpread(meanErrorsByDeparture)` | I4 |
| `failure-summary.js` | `summarizeByFailureCount(cellSummaries, capacityStep)`, `toCapacityRanges(capacities, step)` | Résumé en tête : cellules par nombre d'hypothèses en échec (ajouté le 2026-12-01) |
| `chart-data.js` | `buildChartData(cellStatistics)` | Données des courbes, au format attendu par la page HTML |

- **Exemple** (vrai algorithme, banque synthétique) : [exemples/resultats/](../exemples/resultats/README.md) ; ses fonctions pures préfigurent les modules ci-dessus.
- **Seuils** dans un seul fichier `thresholds.js` : biais 0,25 ; 80 % à ±1 ; couverture 90–98 % ; écart de départ 0,25 ; c (H1.5) 0,5 ; écart maximal départ–θ pour juger H1.5 : 5, exclu (`slopeMaxStartDistance`) ; risque 5 %.
  - `isInSlopeZone(cell, slopeMaxStartDistance)` dans `decisions.js` : |`capacity` − `initialCapacity`| < 5 ; hors zone, verdict H1.5 = `null`.
  - H1.5 est informative (décidé le 2026-12-01) : jugée et affichée, jamais utilisée par `chooseRetainedSetting`.
  - Sur les courbes de I5 : ligne à 0,5 et zone |θ − départ| < 5 marquée.
- **Effets :** lecture des `.jsonl.gz` depuis le bucket en flux (`zlib`, `readline`), dépôt des fichiers produits sur le bucket ; aucun fichier écrit sur le disque de la review app.
  - Les passations ne sont pas gardées en mémoire : chaque passation est résumée à la lecture (`features.js`), seules les lignes résumées restent.
- **Deux étapes (`--stage`) :**
  - `intermediaire` → `analyses/<analysisId>/cellules-a-completer.json` ; le script de simulation le lit **directement sur le bucket** au temps 2 (`--fromAnalysisId`) ;
  - `finale` → `analyses/<analysisId>/resultats.json` et page interactive `analyses/<analysisId>/rapport.html`, construite à partir de ce JSON ; synthèse à reporter dans la famille 1, avec l'`analysisId`.
- **Lancement :** `scalingo --app <review app> run --detached --size <taille> node scripts/simulations/analyse-capacity-estimation/index.js --simulationIds <uuid-temps-1>,<uuid-temps-2> --stage finale`.
- **Page HTML des courbes :**
  - un seul fichier, téléchargé depuis le bucket et ouvert en local dans le navigateur ;
  - données en JSON intégrées dans la page ;
  - courbes interactives (survol, filtres) tracées par Vega-Lite, chargé depuis un CDN (version fixée) ;
  - une section par indicateur (I1 à I5), avec un filtre par départ et par `variationPercent` ;
  - seuils dessinés sur les courbes (bandes ±0,25, 90–98 %, ligne à 80 %).

## 6. Tests

- **Parties A et B (mocha, dans l'API) :**
  - `parseSimulationPlan` : plan valide accepté ; clé inconnue ou type faux refusés ;
  - `expandGrid` : 290 cellules pour le plan de la famille 1, sans doublon ; intervalle `{ from, to, step }` sans erreur d'arrondi (−7 à 7 : 29 valeurs) ;
  - `buildChallengesConfiguration` : ordre de priorité version < plan < cellule ; `questionNumberToPickFromSkillList: null` supprime la clé ; configuration invalide refusée ;
  - `withChallengesConfiguration` : la version d'origine n'est pas modifiée ;
  - `createSeededRandom` : même graine, même suite ; graines différentes, suites différentes ;
  - `createChallengePicker` : sur 100 000 tirages, fréquences conformes à `binaryTreeRandom` (51 %, 25 %…) ;
  - `createAnswerPicker` : fréquence de réussite proche de la probabilité 2PL ;
  - **rejeu** : deux simulations avec la même graine donnent la même passation ;
  - **garde-fou sur l'aléa** (décidé le 2026-12-01) : pendant le test de rejeu, `Math.random` est remplacé par une fonction qui lève une erreur ; si une évolution du code ajoute un tirage aléatoire non injecté, le test échoue ;
  - `buildPassationSeed` : même graine pour deux cellules qui ne diffèrent que par le départ, `variationPercent` ou le plan de simulation ; graines différentes pour deux θ ou deux numéros de passation.
- **Partie C (mocha, dans l'API, comme les parties A et B) :**
  - intervalles comparés à des valeurs de référence (ex. Clopper-Pearson pour 8 succès sur 10 : [0,444 ; 0,975]) ;
  - `getMeanSlope` sur des suites construites à la main (θ̂ constant : 0 ; θ̂ qui monte de 0,5 à chaque question : 0,5 ; première pente mesurée depuis la capacité de départ) ;
  - décisions sur des données synthétiques dont le biais est connu ;
  - `chooseRetainedSetting` : actuel acceptable, actuel refusé, égalité de plage.
- **Identifiants et rapport (mocha) :**
  - `buildSimulationManifest`, `buildAnalysisManifest`, `completeManifest` : champs attendus, liens conservés, manifeste d'origine non modifié ;
  - deux lancements de même plan et même graine, avec des UUID différents, donnent les mêmes passations (l'UUID n'entre pas dans la graine) ;
  - `buildReportIndex` : liens entre lancements reconstitués à partir de manifestes construits à la main ;
  - `findInconsistencies` : analyse qui cite un lancement absent ; lancement `en-cours` trop ancien ; plans différents dans une même analyse.

## 7. Ordre de réalisation

| Ordre | Tâche | Débloque |
|---|---|---|
| 1 | A et B : fonctions pures et tests | — |
| 2 | B : dépôt sur le bucket S3, UUID et manifestes, reprise (4.3, 4.5) ; création du bucket et des variables sur la review app | — |
| 2 bis | Rapport des simulations et des résultats (4.6) | — |
| 3 | B : effets ; essai sur la review app (`--smokeTest`), `banque.json` | E1, E2 |
| 4 | C : lecture sur le bucket, `features.js`, contrôles préalables ; ajout de `jstat` aux dépendances | Lecture de l'essai |
| 5 | B : parallélisme, reprise ; temps 1 | E3 |
| 6 | C : statistiques, décisions, analyse intermédiaire | E4 |
| 7 | B : temps 2 | E5 |
| 8 | C : page HTML des courbes, tableaux, synthèse | E6 |

## 7 bis. Avancement

- **Étape 1 faite (2026-12-01)** : fonctions pures des parties A et B, et leurs tests (37 tests mocha, lint passé).
  - Code : `api/scripts/simulations/simulate-capacity-estimation/` (`configuration.js`, `seeded-random.js`, `pickers.js`, `cells.js`, `passation-record.js`, `bank-summary.js`, `simulate-passation.js`).
  - Tests : `api/tests/scripts/unit/simulations/simulate-capacity-estimation/`.
  - Plan de simulation de la famille 1 : sur le bucket (`plans/20261202/famille-1.json`), copie locale hors git dans `plans/famille-1.json` (d'abord `plan/configurations/plan-famille-1.json`, puis `api/scripts/simulations/plans/famille-1.json`) (avec `questionNumberToPickFromSkillList: null`, pour l'absence de questions imposées).
- **Écarts au plan (étape 1)** :
  - **ajout de `simulatePassation`** : une passation = graines, tirages et appel du usecase avec les dépendances factices ; c'est elle que teste le rejeu (avec le garde-fou sur `Math.random`) ;
  - **ajouts de petites fonctions** : `expandRange`, `hashToUint32` (FNV-1a), `buildStreamSeed` (une graine par flux : réponses, choix des questions), `computeSuccessProbability`, `pickBinaryTreeIndex`, `toBankEntry`, `toDifficultyBandStart` ;
  - **`withChallengesConfiguration`** renvoie `{ id, challengesConfiguration }` seulement : la version de `versionApi` garde ses champs en privé, et le usecase ne lit que ces deux-là ;
  - **`initialCapacity`** de la cellule devient `defaultCandidateCapacity` dans la configuration ; `simulatePassation` passe au usecase les valeurs de la configuration de la cellule (départ, `variationPercent`, longueur) ;
  - **`createChallengePicker`** : liste vide → `undefined` sans tirage (l'original tire quand même) ; sans effet, la simulation s'arrête dans les deux cas ;
  - **`toPassationRecord`** reçoit aussi `simulationId`, `planName`, `versionId` (format de la section 4.4).
- **Étape 2, sous-étape 1 faite (2026-12-02)** : client du bucket `api/scripts/simulations/shared/storage.js`.
  - `readStorageConfiguration`, `createSimulationStorage` : `uploadJson`, `uploadHtml`, `uploadJsonLinesGzip`, `listKeys` (préfixe, pagination), `readJson`, `readJsonLinesGzip` ; `forcePathStyle: true` comme les autres buckets.
  - Faux S3 en mémoire pour les tests : `api/tests/scripts/unit/simulations/helpers/fake-s3.js` (pagination forcée à 2 clés par page).
  - **Écart au plan** : client dédié au lieu de `S3ObjectStorageProvider` (limite de 1 000 clés, pas de préfixe, type `gzip` pour tout).
- **Étape 2, sous-étape 2 faite (2026-12-02)** : `simulate-capacity-estimation/passation-files.js`, fonctions pures.
  - `buildRunKeys`, `buildBatchKey` (clés de la section 4.5) ; `planBatches` (un lot par cellule par défaut, `batchSize` réglable) ; `findMissingBatches` (reprise) ; `countPassations`.
  - Plage de passations : `from` inclus, `to` exclu ; plage ou taille de lot invalide refusée.
- **Étape 2, sous-étape 3 faite (2026-12-02)** : `simulate-capacity-estimation/run-lifecycle.js`, cycle de vie d'un lancement.
  - `computePlanHash` (SHA-256) ; `startSimulationRun` (UUID, `plan.json`, `banque.json`, manifeste en cours) ; `resumeSimulationRun` (même UUID, refus d'un lancement terminé) ; `runBatches` (lots manquants seulement, manifeste `terminee` ou `interrompue`, erreur relancée).
  - Bilan du manifeste (`numberOfPassations`, `files`) recalculé depuis le bucket : juste aussi après une reprise.
  - **Correction du client du bucket** : `uploadJsonLinesGzip` passe par `pipeline` ; une erreur pendant la production des passations fait échouer le dépôt au lieu de le bloquer.
- **Étape 2, sous-étape 4 faite (2026-12-02)** : passations d'un lot et test de bout en bout.
  - `simulate-capacity-estimation/batch-records.js` : `generateBatchRecords` (simulation puis format enregistré, passation par passation) ; `createBatchRecordsGenerator` (configuration de la cellule : version < plan < cellule), à passer à `runBatches`.
  - **Écart au plan** : module à part (`batch-records.js`) au lieu d'un ajout dans `simulate-passation.js`, qui reste limité à une passation.
  - Test de bout en bout (faux S3, banque de test, 2 cellules × 3 passations, lots de 2, garde-fou `Math.random`) : passations de 20 réponses ; UUID différents → mêmes passations ; interruption puis reprise → mêmes passations qu'un lancement sans interruption.
  - Banque et configurations de test regroupées dans `tests/…/helpers/simulation-fixtures.js`.
- **Étape 2 terminée.**
- **Étape 3, code écrit (2026-12-02)** : `index.js` (couche d'effets) et `run-parameters.js` (fonctions pures : cellules de l'essai E1, cellules à compléter, plage, contrôles de reprise, avancement).
  - Essai E1 : départ −3, `variationPercent` 0,5, θ ∈ {−7, 0, 7}, passations 0 à 10 (plan de simulation, section 3).
  - `process.env` lu une seule fois dans `index.js`, avec une exception ESLint locale (les scripts à la racine de `scripts/` en ont déjà une).
  - Non vérifiable en local : le script demande Redis (cache du référentiel), absent du poste ; même comportement pour `scripts/refresh-cache.js`.
- **Étape 2 bis faite (2026-12-02)** : `publish-report.js` (`isManifestKey`, `publishReport`), script `report-simulations/index.js`, appel en fin de lancement de simulation (bloc `finally`, avertissement seulement en cas d'échec).
- **Étape 4 faite (2026-12-02)** : début de l'analyse (`analyse-capacity-estimation/`).
  - Pour l'instant, les deux étapes (`intermediaire`, `finale`) ne produisent que `controles-prealables.json` ; `cellules-a-completer.json` et `resultats.json` viennent à l'étape 6.
  - Test de raccord : des passations produites par la vraie simulation passent l'analyse sans anomalie (formats cohérents des deux côtés).
  - **Écarts au plan** : `jstat` reporté à l'étape 6 ; contrôle de reproductibilité reporté.
- **Étape 6, code écrit (2026-12-02)** : statistiques par cellule, verdicts, cellules indécises, paramétrage retenu.
  - Modules : `thresholds.js`, `statistics.js`, `cell-statistics.js`, `decisions.js`, `results.js`, `stage-outputs.js` ; `index.js` dépose les fichiers renvoyés par `buildStageOutputs`.
  - **Écarts au plan** : `departure-effect.js` fondu dans `decisions.js` (`computeDepartureSpreads`) ; `cellules-a-completer.json` donne aussi, par cellule, les hypothèses indécises ; aucun paramétrage retenu si aucun ne tient θ = 0.
  - **À prévoir** : avec les seuils actuels de H1.3 (IC à 95 % inclus dans [90 % ; 98 %]), la plupart des cellules seront indécises à 200 passations (voir `exemples/resultats/README.md`) : temps 2 sur presque toutes les cellules.
  - Tests : `statistics_test.js` (valeurs de référence du plan), `cell-statistics_test.js`, `decisions_test.js`, `stage-outputs_test.js` ; 150 tests au vert, eslint et `knip` OK.
- **Essai et simulation complète (2026-12-02)** sur `pix-api-review-pr19188`, version 23, plan `plans/20261202/famille-1.json` :
  - essai : voir étape 3 ; banque de 3 176 questions, difficulté de −4,38 à 9,85 ;
  - temps 1 `85526fbc-a136-4e06-9186-eab37271f14b` : 290 cellules × 200 passations, environ 1 h 25 ;
  - analyse intermédiaire `61ef71b5-ce03-4145-b556-b408a50b7ced` : 50 cellules tenues, 217 à compléter, dont environ 130 sur H1.3 seule ;
  - temps 2 `631cb81d-1d89-4460-b2b5-2e56f02b60d8` : 217 cellules, passations 200 à 500, environ 1 h 40 ;
  - analyse finale `e25a7ec4-dd69-4836-b6d2-fc46371574e2` : aucun paramétrage acceptable ; retenu départ 6 / variation 0 (plage [−2,5 ; 5]) ;
    - choix piloté par H1.3 : couverture centrale de 92 à 95 %, `errorRateRatio` de 0,92 à 0,97 ; paramétrage actuel sans plage pour 0,0006 (θ = 0, borne basse 0,8994) ;
    - écart entre départs (H1.4) sous 0,2 pour |θ| ≤ 4 : les paramétrages sont équivalents au centre ;
    - échecs H1.1 / H1.2 pour θ ≤ −4,5 et θ ≥ 5,5, quel que soit le paramétrage (bord de la banque côté bas).
- **Revue de code (2026-12-02)** : 9 corrections et un nettoyage, repliés dans les commits d'origine (historique réécrit, push forcé) :
  - lecture des passations par `pipeline` (une coupure réseau fait échouer l'analyse au lieu de la bloquer) ;
  - H1.2 indécise seulement si son verdict (borne basse unilatérale) échoue et que la borne haute atteint 0,8 ;
  - passations lues deux fois refusées (plages qui se chevauchent entre lancements) ;
  - `batchSize` et configuration de la version enregistrés dans le manifeste ; `batchSize` comparé à la reprise ; l'analyse lit les réglages version < plan ;
  - configurations de toutes les cellules validées avant le lancement ; banque enregistrée limitée aux questions accessibles si besoin ;
  - erreur d'analyse conservée si le manifeste ne peut pas être écrit ; alerte « lancement bloqué » mesurée depuis la dernière reprise ;
  - nettoyage : `mean` et `round` partagés, `buildSettingKey` supprimé ; 168 tests au vert.
- **Décisions appliquées (2026-12-03)** : `cell-statistics.js` (H1.3 par chevauchement, plus indécise), `decisions.js` (`acceptable` retiré, nouvelle règle de choix), page (bande de validité) ; 192 tests au vert.
- **θ tirés de la banque (2026-12-03)** : `capacity: { fromBank: { rank: 10 }, step: 0.5 }` dans le plan → θ de floor(10ᵉ difficulté la plus basse) à ceil(10ᵉ la plus haute) ; version 23 : −4 à 8, 25 θ, 250 cellules.
  - `capacity-grid.js` (`computeBankCapacityRange`, `resolveCapacityGrid`) ; plan résolu enregistré dans `plan.json`, plage calculée dans le manifeste (`parameters.capacityFromBank`) ; 198 tests au vert.
  - Plan sur le bucket : `plans/20261203/famille-1.json`.
- **Prochaine étape** : nouvelle simulation (temps 1, analyse intermédiaire, temps 2, analyse finale) sur la grille tirée de la banque, puis synthèse dans la fiche de la famille 1.

- **Étape 2 bis, fonctions pures faites (2026-12-01)** : rapport des simulations, et manifestes dont il dépend (24 tests mocha de plus, lint passé).
  - `api/scripts/simulations/shared/manifests.js` : `buildSimulationManifest`, `buildAnalysisManifest`, `completeManifest`, `markManifestResumed`, `getRunId` ; partagé par la simulation, l'analyse et le rapport.
  - `api/scripts/simulations/report-simulations/report.js` : `buildReportIndex` (liens dans les deux sens : lu par, a déclenché, sert de référence à), `findInconsistencies`, `buildReport` (contenu de `rapport/index.json`).
  - `api/scripts/simulations/report-simulations/report-html.js` : `renderReportHtml` (page autonome, filtres plan / type / statut, ancre par UUID, JSON intégré et protégé).
  - **Reste à faire** : couche d'effets (lecture des manifestes et dépôt sur le bucket), avec l'étape 2.
- **Écarts au plan (étape 2 bis)** :
  - **reprise** : le plan cite `resumedFrom`, mais une reprise garde l'UUID d'origine ; remplacé par `resumedAt` (liste des dates de reprise), posé par `markManifestResumed` ;
  - **incohérences** ajoutées : versions différentes dans une même analyse ; analyse de référence ou analyse intermédiaire de départ absentes ;
  - **lancement bloqué** : en cours depuis plus de 24 h (paramètre `staleAfterHours`) ;
  - le test « deux UUID, mêmes passations » est couvert par la graine (indépendante de l'UUID, testée à l'étape 1) ; un test de bout en bout reste à écrire avec l'étape 2.

## 8. Risques

- **Signature du usecase** : le script dépend de `simulateFlashAssessmentScenario` ; un changement sur `dev` le casse. Ce code reste sur la branche de POC.
- **Base de la review app** : remplie par `db:seed` ; il faut que la version passée en paramètre et ses questions calibrées y soient.
- **Conteneur** : durée d'une exécution, nombre de cœurs et mémoire selon la taille choisie (`--size`) ; à mesurer à l'essai (E1).
- **Durée** : chaque réponse recalcule l'historique de capacité depuis le début ; la durée réelle sera mesurée à l'essai.

## 9. Questions ouvertes

- **Bucket S3** : créé par l'utilisateur, qui pose aussi les variables sur la review app ; préfixe `DIAG_NEXTGEN` (2026-12-02), variables en section 4.3.
  - En attendant, les noms sont regroupés dans une seule constante du script, faciles à changer.
- **Hypothèse non vérifiée** : Scalingo n'installe pas les `devDependencies` en production ; d'où `jstat` en `dependencies`.

Décidé le 2026-11-30 :

- fichier de plan de simulation (section 3.1) ;
- résultats sur un bucket S3 (section 4.3) ;
- scripts de simulation dans `api/scripts/simulations/`, sur la branche de POC.

Décidé le 2026-12-01 :

- `jstat` ajouté aux `dependencies` de `api/package.json`, sur la branche de POC ;
- garde-fou sur l'aléa dans les tests (section 6).

---

## Changelog

- **2026-12-03** : θ tirés de la banque (10ᵉ difficulté depuis chaque extrémité, pas de 0,5) ; nouveau plan `plans/20261203/famille-1.json`.
- **2026-12-03** : décisions appliquées : H1.3 en échec seulement si l'IC est entièrement hors de la bande ; bande de validité et nouvelle règle de choix ; info-bulle des graphiques agrandis.
- **2026-12-03** : page des résultats en 5 onglets ; paramètres fixes et qui varient ; clés de lecture avant chaque graphique.
- **2026-12-03** : page des résultats : triangles pleins au lieu des losanges, hors zone de H1.5.
- **2026-12-03** : étape 8 : exposition des questions et des compétences dans les résultats ; page : losanges, légendes, agrandissement.
- **2026-12-02** : étape 8 : page HTML des résultats (déposée par l'analyse finale, commande pour une analyse existante, commande locale).
- **2026-12-02** : avancement mis à jour : essai, temps 1, temps 2 et analyse finale passés ; étapes 3 et 7 faites, étape 5 non nécessaire ; revue de code ; décisions en attente sur H1.3 et la règle de choix.
- **2026-12-02** : chemin du plan sur le bucket : `plans/20261202/famille-1.json`.
- **2026-12-02** : le plan n'est plus versionné : déposé sur le bucket, lu avec `--planKey`, chemin enregistré dans les manifestes et affiché dans les rapports.
- **2026-12-02** : étape 6, code écrit : statistiques, verdicts, cellules à compléter, résultats ; `jstat` ajouté.
- **2026-12-02** : plan de la famille 1 déplacé dans `api/scripts/simulations/plans/famille-1.json` (Scalingo refuse `--detached` avec `--file`) ; commandes sans `--file`, taille M.
- **2026-12-02** : commandes de récupération : profil AWS `history-sandbox` au lieu de `--endpoint-url`.
- **2026-12-02** : étape 4 faite : lecture des passations, caractéristiques, contrôles préalables, manifeste d'analyse ; `jstat` et reproductibilité reportés.
- **2026-12-02** : étape 2 bis faite : rapport déposé sur le bucket, à la main et en fin de lancement de simulation.
- **2026-12-02** : variables du bucket et version 23 en place sur la review app ; déploiement prévu à la fin.
- **2026-12-02** : étape 3, code écrit : script `index.js` et `run-parameters.js` ; commit déployé = `CONTAINER_VERSION` ; format de `cellules-a-completer.json`.
- **2026-12-02** : étape 2, sous-étape 4 : passations d'un lot (`batch-records.js`), test de bout en bout ; étape 2 terminée.
- **2026-12-02** : étape 2, sous-étape 3 : cycle de vie d'un lancement (`run-lifecycle.js`) ; correction du dépôt compressé (`pipeline`).
- **2026-12-02** : étape 2, sous-étape 2 : noms des fichiers et lots (`passation-files.js`).
- **2026-12-02** : étape 2, sous-étape 1 : client dédié du bucket (`shared/storage.js`) ; section 0.2 et 7 bis.
- **2026-12-02** : « seau » remplacé par « bucket ».
- **2026-12-02** : bucket : préfixe `DIAG_NEXTGEN` ; variables `DIAG_NEXTGEN_STORAGE_*` (sections 0, 0 bis, 4.3, 9).
- **2026-12-02** : version du référentiel : 23 (section 0 et commandes).
- **2026-12-01** : module `failure-summary.js` (résumé par nombre d'hypothèses en échec).
- **2026-12-01** : lien vers l'exemple de résultats (partie C).
- **2026-12-01** : lien vers l'exemple de rapport (section 4.6).
- **2026-12-01** : H1.5 informative (décision de l'utilisateur) : hors de la règle d'acceptation et du choix du paramétrage.
- **2026-12-01** : c = 0,5 et zone de H1.5 (`slopeMaxStartDistance` = 5, exclu ; `isInSlopeZone`).
- **2026-12-01** : c = 0,4 dans `thresholds.js` ; H1.5 jugée mais hors du choix du paramétrage tant que sa place n'est pas décidée.
- **2026-12-01** : PR #19188 et review app `pix-api-review-pr19188` renseignées (sections 0 et 0 bis) ; constat : variables du bucket pas encore posées.
- **2026-12-01** : ajout en tête du reste à faire (section 0 : attentes, code par étape, vérifications) et des commandes à lancer pour l'essai et la vraie simulation (section 0 bis, provisoires).
- **2026-12-01** : étape 2 bis, fonctions pures (manifestes, rapport, page HTML) ; écarts au plan notés en section 7 bis.
- **2026-12-01** : étape 1 réalisée (fonctions pures A et B, tests) ; section 7 bis (avancement, écarts au plan) ; statut mis à jour.
- **2026-12-01** : **correction** : le niveau des acquis est retiré de `banque.json` (θ_seuil se calcule sur la difficulté calibrée).
- **2026-12-01** : `banque.json` enrichi de l'acquis et de son niveau (besoin de θ_seuil, famille 3).
- **2026-12-01** : UUID par lancement de simulation et par lancement d'analyse ; liens entre lancements par UUID ; manifestes ; rangement du bucket par UUID ; rapport des simulations et des résultats (JSON et page HTML) ; paramètres `--fromAnalysisId`, `--resumeSimulationId`, `--kind`, `--simulationIds` (sections 4.2 à 4.6, 5, 6, 7).
- **2026-12-01** : décisions : `jstat` en `dependencies` de l'API ; garde-fou sur l'aléa ajouté aux tests.
- **2026-12-01** : vérification finale : statut mis à jour ; deux questions restées sans réponse ajoutées (`jstat`, garde-fou sur l'aléa).
- **2026-11-30** : `skillId` ajouté au format enregistré (besoin de la famille 2).
- **2026-11-30** : `planName` retiré de la graine, pour apparier aussi les familles 1 et 2 (décision de la famille 2).
- **2026-11-30** : aucun résultat conservé sur la review app : tout est envoyé en flux sur le bucket S3 (section 1, 4.3, partie C).
- **2026-11-30** : analyse exécutée sur la review app après le dépôt des passations ; elle lit et dépose ses résultats sur le bucket S3. Code de l'analyse déplacé dans `api/scripts/simulations/analyse-capacity-estimation/` (le dossier `docs/fr/generated/` n'est pas déployé) ; `jstat` à ajouter aux `dependencies` de l'API ; tests en mocha.
- **2026-11-30** : sorties de l'analyse : `resultats-famille-1.json` et page HTML interactive (plus de CSV ni de Markdown).
- **2026-11-30** : I7 supprimé : `getStabilizationQuestion` remplacé par `getMeanSlope` (I5).
- **2026-11-30** : I5 (`getMeanSlope`) et coefficient c à `null` dans `thresholds.js`.
- **2026-11-30** : graine indépendante du paramétrage (θ réel et numéro de passation seulement) pour apparier les paramétrages (C4).
- **2026-11-30** : bucket S3 et variables créés par l'utilisateur ; noms des variables à recevoir.
- **2026-11-30** : décisions : fichier de plan de simulation, résultats sur un bucket S3 (section 4.3 réécrite : client, variables, clés, reprise, lancement), scripts dans `api/scripts/simulations/`.
- **2026-11-30** : fichier JSON de plan de simulation (grille et surcharges de configuration) passé en paramètre, à la place d'un tableau de configurations (section 3) ; réutilisable pour les familles 2 et 3.
- **2026-11-30** : version du référentiel en paramètre et script exécuté sur la review app : la partie A ne crée plus de version en base (configuration remplacée en mémoire) ; ajout de la récupération des résultats (4.3) ; ajout de `chooseRetainedSetting`.
- **2026-11-30** : tout en Node : partie C réécrite (`jstat`, page HTML de courbes, tests `node:test`).
- **2026-11-30** : Node validé pour la simulation.
- **2026-11-30** : création.
