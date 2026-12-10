# Plan de code : famille 1 (estimation de la capacité)

Statut : **en cours de réalisation : étapes 1 à 4, 6 et 7 faites, simulation complète passée (2026-12-02), revue de la famille 1 corrigée (2026-12-09) ; reste la nouvelle simulation et la synthèse** (voir section 7 bis)

- **But :** le code nécessaire au [plan de simulation](plan-simulation-famille-1.md) et au [plan d'analyse](plan-analyse-famille-1.md).
- Vérifié dans le code le 2026-11-30 (`simulate-flash-assessment-scenario.js`, `scenario-simulator-controller.js`, `pick-answer-status-service.js`, `random.js`, `flash.js`, `version-repository.js`, `calibrated-challenge-repository.js`, `S3ObjectStorageProvider.js`).

Documents liés :

- [Plan de simulation](plan-simulation-famille-1.md)
- [Plan d'analyse](plan-analyse-famille-1.md)
- [Famille 1](../scenario/famille-1-estimation-capacite.md)

## 0. Reste à faire

Fait : étapes 1 à 4, 6 et 7 ; essai, temps 1, temps 2 et analyse finale passés sur la review app (2026-12-02) ; étape 5 non nécessaire. Étape 8 faite ; décisions sur H1.3 et la règle de choix appliquées (2026-12-03) ; θ tirés de la banque (2026-12-03) ; revue de la famille 1 corrigée (2026-12-09 : H1.4 appariée, réutilisation des lancements, bandeau des anciennes analyses). Reste : nouvelle simulation sur la grille tirée de la banque (en réutilisant les lancements du 2026-12-02), puis la synthèse. Détails en section 7 bis.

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
  - [x] `simulate-capacity-estimation/index.js` avec `Script` / `ScriptRunner` : `--versionId`, `--planKey`, `--kind`, `--from`, `--to`, `--batchSize`, `--fromAnalysisId`, `--resumeSimulationId`, `--smokeTest`, `--reuseSimulationIds` (2026-12-09) (`--workers` : étape 5, non codé) ;
    - logique dans `run-simulation.js` (`runSimulation`, effets injectés, testée sans base ni bucket) ; `index.js` ne fait que brancher la base, le bucket et l'horloge (2026-12-09) ;
  - [x] chargement unique de la version (`versionApi.getById`) et des questions calibrées (`findActiveFlashCompatible`) ; dépôt de `plan.json` et `banque.json` (`banque-resume.json` retiré le 2026-12-10 : relu par aucun script) ;
  - [x] lots cellules × passations, avec `createBatchRecordsGenerator` et `runBatches` (étape 2) ;
  - [x] suivi dans les logs (lot déposé, pourcentage, durée moyenne d'un lot, temps restant) ;
  - [x] empreinte SHA-256 du plan ; commit déployé lu dans `CONTAINER_VERSION` (variable déjà lue par `scalingo-detector.js`) ;
  - [x] reprise : refusée si plan, version, type, plage, nombre de cellules, taille des lots, analyse de départ (`--fromAnalysisId`) ou lancements réutilisés diffèrent du lancement d'origine ;
  - [x] `--smokeTest` et `--kind essai` vont ensemble (l'un sans l'autre est refusé, 2026-12-09) ;
  - [x] réutilisation (`--reuseSimulationIds`, 2026-12-09) : voir section 4.2 ;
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
    - en local, sans base ni bucket : `render-results-page-locally.js --results resultats.json --checks controles-prealables.json --output rapport.html` ; page choisie selon la famille de `resultats.json`, comme `render-results-page.js` (2026-12-11) ;
    - ajout par rapport à l'exemple : bandeau des cellules en échec seulement sur des hypothèses indécises ; contrôles préalables lus dans `controles-prealables.json` ;
  - [x] exposition (2026-12-03, non commitée) : `exposure.js` ; tableau par cellule : questions distinctes (cellule, et par paramétrage sur tous les θ), compétences distinctes par passation (moyenne, minimum), nombre moyen de réponses par compétence (colonnes 1.1, 1.2…, index lu dans le référentiel, ordre croissant) ; demande de relancer l'analyse finale ;
  - [x] page : triangles pleins hors zone de H1.5 (au lieu de cercles creux), légende sous chaque graphique, clic pour agrandir un graphique ;
  - [x] page en 5 onglets (2026-12-03) : 1. résumé (paramètres fixes, paramètres qui varient, hypothèses, indicateurs I1 à I5 repris de la fiche, 2026-12-09) ; 2. synthèse et contrôles préalables ; 3. cellules par nombre d'hypothèses en échec ; 4. exposition ; 5. graphiques, chacun précédé de ses clés de lecture ;
    - configuration du lancement enregistrée dans `resultats.json` (`simulation-configuration.js`) ; pour une analyse plus ancienne, reconstruite depuis `plan.json` par `render-results-page.js` (ou `--plan` en local) ;
  - [ ] page vérifiée dans un navigateur sur l'analyse finale relancée ;
  - [ ] synthèse dans la fiche de la famille 1, une fois H1.3 et la règle de choix tranchées.

### 0.3 À vérifier

- [ ] Scalingo n'installe pas les `devDependencies` en production.
- [x] Variable d'environnement qui donne le commit déployé : `CONTAINER_VERSION` (lue aussi par `src/shared/infrastructure/open-telemetry/scalingo-detector.js`).
- [x] Nom de la review app : `pix-api-review-pr19188`.
- [x] Taille de conteneur adaptée : `M` a suffi pour tous les lancements (simulations et analyses, 2026-12-02).

## 0 bis. Commandes à lancer

- Scripts en place depuis le 2026-12-02 ; options des sections 4.2 et 5.
- Toutes les commandes se lancent depuis la racine du dépôt, en local ; les scripts tournent sur la review app.

### Préparation (une fois)

```bash
RA=pix-api-review-pr19188                         # PR #19188
PLAN_KEY=plans/20261203/famille-1.json            # chemin du plan sur le bucket (θ tirés de la banque, 2026-12-03 ; le plan n'est pas versionné)
TEMPS_1_PRECEDENT=85526fbc-a136-4e06-9186-eab37271f14b   # temps 1 du 2026-12-02 (θ de −7 à 7), réutilisé pour les θ communs
TEMPS_2_PRECEDENT=631cb81d-1d89-4460-b2b5-2e56f02b60d8   # temps 2 du 2026-12-02, réutilisé pour les cellules qu'il couvre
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
# copie locale au même chemin que la clé (plans/20261203/…) : ne pas envoyer plans/famille-1.json, l'ancienne grille θ −7 à 7
aws s3 cp docs/fr/generated/cat_improvement/simulations/$PLAN_KEY s3://$BUCKET/$PLAN_KEY --profile=history-sandbox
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

### Campagne : une commande par étape (recommandé, 2026-12-09)

- Le script de campagne choisit et lance la prochaine étape : essai → analyse de l'essai → temps 1 → analyse intermédiaire → temps 2 → analyse finale.
- Suivi dans `rapport/campagnes/<AAAAMMJJ>/<UUID>.json` sur le bucket : plan, version, étapes (UUID, statut, dates, reprises, paramètres) et prochaine étape ; plus besoin de lire les UUID dans les logs.
- Une étape par lancement : lire les contrôles entre deux étapes ; `--dryRun` affiche la prochaine étape sans la lancer.
- **Enchaînement** (`--chainSteps`, 2026-12-11) : toutes les étapes à la suite dans le même conteneur, jusqu'à la fin de la campagne ; arrêt à la première étape en échec (reprise par la commande habituelle) ; même fonctionnement pour les familles 2 et 3 (`runCampaignSteps`, `hasStepToChain`).
- UUID de la campagne bien visible : un encadré en texte brut au début (UUID, fichier, étape lancée) et à la fin de chaque lancement, même en échec (statut, étape suivante, commande à copier) ; les logs JSON de la review app n'en échappent pas les retours à la ligne.

```bash
# 1. Création + essai (plan, version, taille des lots et lancements réutilisés : donnés une seule fois)
scalingo --app $RA run --size M \
  node $SCRIPTS/run-campaign/index.js --planKey $PLAN_KEY --versionId $VERSION_ID --batchSize 100 \
  --reuseFirstRoundIds $TEMPS_1_PRECEDENT --reuseSecondRoundIds $TEMPS_2_PRECEDENT
CAMPAGNE_ID=<UUID affiché à la création>

# 2. Chaque étape suivante : la même commande (en arrière-plan pour les temps 1 et 2)
scalingo --app $RA run --detached --size L node $SCRIPTS/run-campaign/index.js --campaignId $CAMPAGNE_ID

# Ou toutes les étapes à la suite, dans le même conteneur
scalingo --app $RA run --detached --size L node $SCRIPTS/run-campaign/index.js --campaignId $CAMPAGNE_ID --chainSteps

# Prochaine étape, sans la lancer
scalingo --app $RA run node $SCRIPTS/run-campaign/index.js --campaignId $CAMPAGNE_ID --dryRun

# Étape restée « en cours » parce que son conteneur s'est arrêté : reprise sous le même UUID
scalingo --app $RA run --detached --size L node $SCRIPTS/run-campaign/index.js --campaignId $CAMPAGNE_ID --forceRestart

# Fichier de la campagne
aws s3 ls s3://$BUCKET/rapport/campagnes/ --recursive --profile=history-sandbox | grep $CAMPAGNE_ID
aws s3 cp s3://$BUCKET/rapport/campagnes/<AAAAMMJJ>/$CAMPAGNE_ID.json - --profile=history-sandbox
```

- Étape interrompue : la commande suivante la reprend (simulation, même UUID) ou la relance (analyse).
- Les scripts de simulation et d'analyse restent utilisables seuls (commandes ci-dessous) ; leurs lancements ne sont alors dans aucune campagne.

### Vraie simulation (étapes E3 à E6)

```bash
# 1. Temps 1 : passations 0 à 200, en arrière-plan ; θ communs lus dans le temps 1 précédent
scalingo --app $RA run --detached --size M \
  node $SCRIPTS/simulate-capacity-estimation/index.js \
  --versionId $VERSION_ID --planKey $PLAN_KEY --kind temps-1 --from 0 --to 200 \
  --reuseSimulationIds $TEMPS_1_PRECEDENT
scalingo --app $RA logs -f                      # UUID du lancement et avancement
TEMPS_1_ID=<UUID>

# 1 bis. Si le conteneur s'arrête : reprise sous le même UUID
scalingo --app $RA run --detached --size M \
  node $SCRIPTS/simulate-capacity-estimation/index.js \
  --versionId $VERSION_ID --planKey $PLAN_KEY --kind temps-1 --from 0 --to 200 \
  --reuseSimulationIds $TEMPS_1_PRECEDENT --resumeSimulationId $TEMPS_1_ID

# 2. Analyse intermédiaire : cellules indécises
scalingo --app $RA run --detached --size L \
  node $SCRIPTS/analyse-capacity-estimation/index.js --simulationIds $TEMPS_1_ID --stage intermediaire
ANALYSE_INTERMEDIAIRE_ID=<UUID>

# 3. Temps 2 : complément à 500 passations pour ces cellules seulement
scalingo --app $RA run --detached --size M \
  node $SCRIPTS/simulate-capacity-estimation/index.js \
  --versionId $VERSION_ID --planKey $PLAN_KEY --kind temps-2 --from 200 --to 500 \
  --fromAnalysisId $ANALYSE_INTERMEDIAIRE_ID --reuseSimulationIds $TEMPS_2_PRECEDENT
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

- **Réutilisation** : les logs du lancement donnent le nombre de cellules simulées et réutilisées, et les avertissements (configuration de la version non enregistrée dans les manifestes du 2026-12-02, commit différent). L'analyse lit les passations réutilisées d'elle-même : `--simulationIds` ne cite que les nouveaux lancements.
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
  - Aucune entrée sur le disque : le plan de simulation est lu sur le bucket (`--planKey`, depuis le 2026-12-02).
- **Aucune écriture de version en base** : la configuration de la famille 1 remplace en mémoire celle de la version chargée (partie A).
  - Le usecase ne se sert de la version que pour sa configuration et son identifiant (questions calibrées) : vérifié.
  - Évite C19 (paramètres perdus par l'admin) et la copie des tables de la version.

## 2. Vue d'ensemble

| Partie | Rôle | Où ça tourne | Emplacement |
|---|---|---|---|
| A | Construire la configuration de la famille 1 | Dans le script B | `api/scripts/simulations/simulate-capacity-estimation/configuration.js` |
| B | Simuler les passations, déposer les résultats | Review app (`scalingo run`) | `api/scripts/simulations/simulate-capacity-estimation/` |
| C | Contrôles, indicateurs, tests, courbes ; lit les passations sur S3, y dépose ses résultats | Review app (`scalingo run`), après la mise à disposition des résultats | `api/scripts/simulations/analyse-capacity-estimation/` |

- **Pourquoi l'analyse est dans l'API** : seul `api/` est déployé sur la review app ; `docs/fr/generated/` n'y est pas.
- **En local** : seulement le téléchargement des fichiers finaux (JSON et page HTML) depuis le bucket, pour les lire.

- **Copie sur le poste de l'utilisateur**, pour la lecture : `docs/fr/generated/cat_improvement/simulations/resultats/famille-1/` (hors git par exclusion locale, `.git/info/exclude`). Rien n'est gardé sur la review app.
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
    "earlyStopConfidence": null,
    "questionNumberToPickFromSkillList": null
  },
  "grid": {
    "initialCapacity": [-6, -3, 0, 3, 6],
    "variationPercent": [0.5, 0],
    "capacity": { "fromBank": { "rank": 10 }, "step": 0.5 }
  }
}
```

- `capacity` : liste, intervalle `{ from, to, step }`, ou **tiré de la banque** `{ fromBank: { rank }, step }` (2026-12-03) : de l'arrondi inférieur de la `rank`ᵉ difficulté la plus basse à l'arrondi supérieur de la `rank`ᵉ la plus haute ; le plan résolu (avec `{ from, to, step }`) est écrit dans `plan.json`.

- `challengesConfiguration` : **surcharges** de la configuration de la version ; une clé absente garde la valeur de la version.
  - Pour retirer `questionNumberToPickFromSkillList` (C20) : `"questionNumberToPickFromSkillList": null` dans le fichier, traduit par « clé supprimée ».
- `grid` : chaque clé est une liste de valeurs ou un intervalle `{ from, to, step }` ; une clé peut être un paramètre de l'algorithme (ex. `challengesBetweenSameCompetence: [5, 6]`) : plus besoin d'une version par valeur (lève C6).
- Le numéro de passation (`--from`, `--to`) et l'analyse intermédiaire qui donne les cellules à compléter (`--fromAnalysisId`) restent des paramètres de ligne de commande : le même fichier sert au temps 1 et au temps 2.
- **Le plan n'est pas versionné ; il est déposé sur le bucket** (décidé le 2026-12-02) et le script le lit avec `--planKey <chemin sur le bucket>` (pour la famille 1 : `plans/20261203/famille-1.json` ; avant le 2026-12-03 : `plans/20261202/famille-1.json`).
  - Copies locales, hors git, au même chemin que la clé : `docs/fr/generated/cat_improvement/simulations/plans/20261203/famille-1.json` (grille tirée de la banque) ; `plans/famille-1.json` est l'ancienne grille θ −7 à 7 (`plans/20261202/…`) ; dépôt : `aws s3 cp docs/fr/generated/cat_improvement/simulations/$PLAN_KEY s3://$BUCKET/$PLAN_KEY --profile=history-sandbox`.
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
| `cells.js` | `buildCellKey(cell)` | Ex. `capacity=-7_initialCapacity=-3_variationPercent=0.5` (toutes les clés de la grille, triées) |
| | `selectCells(cells, cellKeys)` | Cellules à compléter au temps 2 |
| `passation-record.js` | `toPassationRecord({ cell, passationIndex, seed, simulationReport })` | Format enregistré (section 4.4), avec `competenceId` = `challenge.skill.competenceId` |
| `simulated-bank.js` | `toBankEntry`, `selectSimulatedChallenges` | Banque réellement simulée, copiée en `banque.json` (`summarizeBank` retiré le 2026-12-10) |

- **Deux générateurs par passation** (réponses, choix des questions), dérivés de la même graine : changer un paramètre de sélection ne décale pas le tirage des réponses.
- **Appariement (C4)** : pour un même θ et un même numéro de passation, les 10 paramétrages reçoivent la même graine ; même candidat simulé, mêmes tirages tant que les questions posées sont les mêmes.

### 4.2 Couche d'effets

- **Paramètres du script** (`Script` / `ScriptRunner` de `src/shared/application/scripts/`) :
  - `--versionId` (obligatoire) : version du référentiel ;
  - `--planKey` (obligatoire) : chemin du plan de simulation sur le bucket (section 3.1) ;
  - `--from`, `--to` : numéros de passation (0–200 au temps 1, 200–500 au temps 2) ;
  - `--fromAnalysisId` : UUID de l'analyse intermédiaire dont on reprend la liste des cellules à compléter (temps 2) ; par défaut, toutes les cellules ;
  - `--resumeSimulationId` : UUID d'un lancement interrompu, à reprendre (section 4.5) ;
  - `--kind` : `essai`, `temps-1`, `temps-2` ou `complement-appariement`, enregistré dans le manifeste ;
  - `--batchSize` : passations par lot (par défaut, un lot par cellule) ;
  - `--smokeTest` : essai de l'étape E1 (3 cellules × 10 passations : θ le plus bas, le plus proche de 0 et le plus haut de la grille) ; va avec `--kind essai` ;
  - `--reuseSimulationIds` (2026-12-09) : UUID de lancements précédents ; une cellule qu'ils ont déjà simulée sur toute la plage (`--from`, `--to`) n'est pas resimulée ;
    - la graine ne dépend que du θ et du numéro de passation : à version, configuration et banque égales, les passations sont identiques ;
    - refusée si le lancement n'est pas terminé, ou si la version, sa configuration, le `challengesConfiguration` du plan, la langue, l'accessibilité, les paramètres de la grille ou la banque (`banque.json`) diffèrent (`reuse.js`, `findReuseIncompatibilities`) ;
    - avertissement seulement si la configuration de la version n'est pas dans le manifeste (lancements antérieurs à la revue du 2026-12-02) ou si le commit déployé diffère (`findReuseWarnings`) ;
    - le manifeste enregistre `links.reusedSimulationIds` et `links.reusedPassations` (cellules lues chez chaque lancement) ; l'analyse y lit les passations, restreintes à la plage du lancement ;
  - `--workers` : non codé (étape 5, non nécessaire pour la famille 1).
- **Chargement, une fois :**
  - version : `versionApi.getById({ id: versionId })` ; la configuration de chaque cellule est construite par la partie A ;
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
- **Client :** client dédié `api/scripts/simulations/shared/storage.js` (décidé le 2026-12-02), sur `@aws-sdk/client-s3` et `@aws-sdk/lib-storage`.
  - Prévu d'abord : `S3ObjectStorageProvider` de l'API ; écarté (1 000 clés au plus, pas de préfixe, type `gzip` pour tout).
  - `uploadJsonLinesGzip` : dépôt en flux du fichier compressé ; `listKeys({ prefix })` : fichiers déjà déposés, pour la reprise ; `readJsonLinesGzip`, `readJson`, `readText` : lecture par l'analyse et le script.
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
- **Lancement :** `scalingo --app <review app> run --detached --size <taille> node scripts/simulations/simulate-capacity-estimation/index.js --versionId <id> --planKey plans/20261203/famille-1.json --kind temps-1 --from 0 --to 200` (commandes complètes en section 0 bis).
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
  - paramètres : `from`, `to`, nombre de cellules simulées, taille des lots, θ tirés de la banque (`capacityFromBank`) ;
  - liens : `fromAnalysisId`, `reusedSimulationIds` et `reusedPassations` (2026-12-09) ; dates de reprise dans `resumedAt` ;
  - configuration de la version (`versionConfiguration`), lue par l'analyse ;
  - bilan : nombre de passations déposées, liste des fichiers.
- **Manifeste d'un lancement d'analyse** :
  - `analysisId`, `stage` (`intermediaire`, `finale` ; famille 3 : `reglage`, `validation`), `status`, `startedAt`, `endedAt` ;
  - liens : `simulationIds` lus, et pour la famille 2 `referenceAnalysisId` ;
  - seuils utilisés (copie de `thresholds.js`) ;
  - sorties : liste des fichiers et résumé (`outputs.summary`, détaillé dans le [plan d'analyse](plan-analyse-famille-1.md), section 6.1) : passations, parts de passations courtes et de règle d'écart levée, cellules réussies ; cellules à compléter (intermédiaire) ; paramétrages qui tiennent θ = 0 et paramétrage retenu (finale).
- **Fonctions pures** (`manifests.js`) : `buildSimulationManifest(...)`, `buildAnalysisManifest(...)`, `completeManifest(manifest, { status, endedAt, files })`.
- **Campagne** (2026-12-09) : `rapport/campagnes/<AAAAMMJJ>/<campaignId>.json` (date UTC de création), un fichier par campagne :
  - `campaignId`, `createdAt`, `updatedAt`, `planKey`, `versionId`, `batchSize`, `reusedSimulationIds` (`firstRound`, `secondRound`), `rounds` (`firstRoundTo` 200, `secondRoundTo` 500) ;
  - `steps` : un par lancement, dans l'ordre de démarrage : `step` (`essai`, `temps-1`, `temps-2`, `analyse-intermediaire`, `analyse-finale` ; famille 2 : `complement-appariement` ; famille 3 : `reglage`, `analyse-reglage`, `validation`, `analyse-validation`), `runType`, `runId`, `status`, `startedAt`, `endedAt`, `resumedAt`, `parameters`, `outputs` ; mis à jour au démarrage et à la fin de chaque lancement (une reprise garde sa place) ;
  - `nextStep` : `step`, `description`, `waiting` (étape en cours), `run` (options du script lancé), `command` ;
  - lien inverse : `links.campaignId` dans le manifeste de chaque lancement.
  - Fonctions pures : `shared/campaigns.js` (`buildCampaign`, `describeNextStep`, `recordCampaignStep`, `toSimulationStep`, `toAnalysisStep`) ; effets : `shared/campaign-store.js` ; script : `run-campaign/` (`runCampaign`, effets injectés) ; analyse extraite dans `run-analysis.js` (même principe que `run-simulation.js`).
  - Une mise à jour de la campagne qui échoue n'est qu'un avertissement : elle ne masque jamais le résultat du lancement.

### 4.6 Rapport des simulations et des résultats

Décidé le 2026-12-01 : JSON et page HTML sur le bucket.

- **Script** `api/scripts/simulations/report-simulations/index.js`, sur la review app :
  - lit tous les `manifest.json` sous `simulations/` et `analyses/` ;
  - dépose `rapport/index.json` et `rapport/index.html` ;
  - **appelé aussi à la fin de chaque lancement** (simulation ou analyse) : le rapport est toujours à jour.
- **Contenu** :
  - une ligne par lancement : UUID, type, plan, version, dates, statut, volume ;
  - les liens entre UUID : quelle analyse a lu quels lancements, quel temps 2 vient de quelle analyse, quel lancement en réutilise quel autre (2026-12-09), quelle famille 2 repose sur quelle famille 1 ;
  - les incohérences : lancement `en-cours` depuis longtemps (probablement interrompu), lancement qui cite un lancement absent (lu, réutilisé, analyse de départ ou de référence).
- **Page HTML** : tableau filtrable (plan, type, statut), lien de chaque UUID vers les UUID liés ; un seul fichier, données JSON intégrées, comme les pages de résultats.
- **Fonctions pures** (`report.js`) : `buildReportIndex(manifests)`, `findInconsistencies(index, now)`.
- **Exemple** (données fictives, produit par les vraies fonctions) : [exemples/rapport/](../exemples/rapport/README.md).

## 5. Partie C : analyser

- **Exécution sur la review app** (décidé le 2026-11-30), une fois les passations déposées sur le bucket :
  - lit les fichiers `.jsonl.gz` sur le bucket (`listKeys`, `readJsonLinesGzip`), en flux, y compris les passations que les lancements cités réutilisent (`links.reusedPassations` de leur manifeste) ;
  - dépose ses résultats sur le bucket, sous `analyses/<analysisId>/`, avec son manifeste (section 4.5).
- **Node**, avec `jstat` pour les quantiles des lois de Student et bêta.
  - `jstat` n'est pas dans les dépendances de l'API : ajouté en `dependencies` (décidé le 2026-12-01 ; et non `devDependencies`, que Scalingo n'installerait pas en production) dans `api/package.json`, sur la branche de POC.
  - Imports de l'API : `Script` / `ScriptRunner`, et le dépôt des compétences (index 1.1, 1.2… de la page) ; le bucket passe par le client dédié (section 4.3).
- **Paramètres du script** : `--simulationIds` (UUID des lancements à lire), `--stage` (`intermediaire` ou `finale`).
  - Le plan et la version sont lus dans les manifestes des lancements cités ; l'analyse vérifie qu'ils ont tous le même plan (même empreinte) et la même version.
  - Les lancements réutilisés peuvent avoir un autre plan : la simulation a vérifié que leurs passations sont celles qu'elle aurait produites.

| Module | Fonctions pures | Rôle |
|---|---|---|
| `analysis-inputs.js` | `parseSimulationIds`, `assertConsistentRuns`, `assertNoDuplicatePassations` | Lancements lus : terminés, même plan, même version ; passations lues deux fois refusées |
| `features.js` | `toPassationFeatures`, `buildRunConfiguration`, `countCompetenceGapViolations` | Une ligne par passation : θ̂, `errorRate`, erreur, pente sur les questions 1 à 10, contrôles |
| `preliminary-checks.js` | `summarizePreliminaryChecks` | Contrôles préalables (section 2 du plan d'analyse) |
| `statistics.js` | `computeMeanConfidenceInterval`, `computeClopperPearsonLowerBound`, `computeClopperPearsonInterval`, `quantile` | Intervalles de la section 3 du plan d'analyse (`jStat.studentt.inv`, `jStat.beta.inv`) |
| `cell-statistics.js` | `summarizeCell`, `findUndecidedHypotheses`, `isInSlopeZone`, `roundCellStatistics` | Statistiques exactes d'une cellule, verdicts, hypothèses indécises ; arrondi à 4 décimales pour `resultats.json` seulement |
| `decisions.js` | `findHeldCapacityRange`, `summarizeSettings`, `chooseRetainedSetting`, `buildCellsToComplete` | Bande de validité, synthèse par paramétrage, paramétrage retenu, cellules à compléter |
| `departure-effect.js` | `computeDepartureEffects`, `findDepartureAlerts`, `roundDepartureEffect` | I4 par différences appariées ; θ de la bande où H1.4 est signalée (2026-12-09) |
| `exposure.js` | `summarizeExposure` | Questions et compétences vues |
| `results.js`, `stage-outputs.js` | `buildResults`, `buildStageOutputs` | `resultats.json` (avec `rulesVersion`), `cellules-a-completer.json`, `controles-prealables.json` |
| `results-page.js`, `results-html.js` | `buildResultsPageData`, `summarizeByFailureCount`, `findOutdatedRules`, `renderResultsHtml` | Page HTML ; bandeau si l'analyse a été calculée avec d'anciennes règles |

- Prévus d'abord et non créés : `failure-summary.js` (dans `results-page.js`), `chart-data.js` (données de la page dans `results-page.js`).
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
  - `expandGrid` : 290 cellules pour la grille de −7 à 7, sans doublon ; intervalle `{ from, to, step }` sans erreur d'arrondi (−7 à 7 : 29 valeurs) ; grille tirée de la banque (`capacity-grid.js`) ;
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
  - pente (`slope` de `toPassationFeatures`) sur une suite construite à la main : première pente mesurée depuis la capacité de départ, moyenne des 10 premiers Δₜ, pas de pente sous 10 réponses ;
  - décisions sur des données synthétiques dont le biais est connu ;
  - `chooseRetainedSetting` : plus grande bande de validité, égalité gagnée par l'actuel, égalité départagée par l'EQM, aucun paramétrage qui tient θ = 0 ;
  - bornes des seuils (2026-12-09) : |e| = 1 imprécis, |e| = 1,96·s couvert, IC du biais pile sur ±0,25 réussi et non indécis, borne haute de I5 égale à c en échec, H1.3 en échec sous 90 % ;
  - valeurs descriptives de `summarizeCell` recalculées à la main (IC du biais et de la pente, écart-type, EQM, rapport `errorRate`, quantiles) ;
  - I4 appariée (`departure-effect_test.js`) : écart sur les passations communes, IC recalculé, signalement sur la bande ;
  - page : script du navigateur compilable, info-bulles des seules bornes d'intervalle, bandeau des anciennes règles.
- **Identifiants et rapport (mocha) :**
  - `buildSimulationManifest`, `buildAnalysisManifest`, `completeManifest` : champs attendus, liens conservés, manifeste d'origine non modifié ;
  - deux lancements de même plan et même graine, avec des UUID différents, donnent les mêmes passations (l'UUID n'entre pas dans la graine) ;
  - `buildReportIndex` : liens entre lancements reconstitués à partir de manifestes construits à la main ;
  - `findInconsistencies` : analyse qui cite un lancement absent ; lancement `en-cours` trop ancien ; plans différents dans une même analyse ; lancement réutilisé absent.
- **Enchaînement du script de simulation** (`run-simulation_test.js`, 2026-12-09) : faux bucket, banque de test ; plan et banque déposés ; grille tirée de la banque écrite dans `plan.json` ; temps 2 depuis `cellules-a-completer.json` ; reprise (et refus si l'analyse de départ change) ; lancement interrompu et rapport publié ;
  - réutilisation : un lancement qui réutilise un lancement précédent donne à l'analyse **exactement** les passations d'un lancement complet ; réutilisation refusée dans d'autres conditions ;
  - `variationPercent = 0` arrive au usecase (pas de capage), sans retomber sur la valeur de la version.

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
  - Code : `api/scripts/simulations/simulate-capacity-estimation/` (`configuration.js`, `seeded-random.js`, `pickers.js`, `cells.js`, `passation-record.js`, `simulated-bank.js`, `simulate-passation.js`).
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
  - Essai E1 : départ −3, `variationPercent` 0,5, θ ∈ {−7, 0, 7}, passations 0 à 10 (plan de simulation, section 3) ; depuis le 2026-12-03, θ le plus bas, 0 et le plus haut de la grille ; depuis le 2026-12-09, le θ le plus proche de 0 si la grille ne contient pas 0.
  - `process.env` lu une seule fois dans `index.js`, avec une exception ESLint locale (les scripts à la racine de `scripts/` en ont déjà une).
  - Non vérifiable en local : le script demande Redis (cache du référentiel), absent du poste ; même comportement pour `scripts/refresh-cache.js`.
- **Étape 2 bis faite (2026-12-02)** : `publish-report.js` (`isManifestKey`, `publishReport`), script `report-simulations/index.js`, appel en fin de lancement de simulation (bloc `finally`, avertissement seulement en cas d'échec).
- **Étape 4 faite (2026-12-02)** : début de l'analyse (`analyse-capacity-estimation/`).
  - Pour l'instant, les deux étapes (`intermediaire`, `finale`) ne produisent que `controles-prealables.json` ; `cellules-a-completer.json` et `resultats.json` viennent à l'étape 6.
  - Test de raccord : des passations produites par la vraie simulation passent l'analyse sans anomalie (formats cohérents des deux côtés).
  - **Écarts au plan** : `jstat` reporté à l'étape 6 ; contrôle de reproductibilité reporté.
- **Étape 6, code écrit (2026-12-02)** : statistiques par cellule, verdicts, cellules indécises, paramétrage retenu.
  - Modules : `thresholds.js`, `statistics.js`, `cell-statistics.js`, `decisions.js`, `results.js`, `stage-outputs.js` ; `index.js` dépose les fichiers renvoyés par `buildStageOutputs`.
  - **Écarts au plan** : `departure-effect.js` fondu dans `decisions.js` (`computeDepartureSpreads`, max − min des biais moyens ; remplacé le 2026-12-09 par `departure-effect.js`, différences appariées) ; `cellules-a-completer.json` donne aussi, par cellule, les hypothèses indécises ; aucun paramétrage retenu si aucun ne tient θ = 0.
  - **À prévoir** : avec les seuils actuels de H1.3 (IC à 95 % inclus dans [90 % ; 98 %]), la plupart des cellules seront indécises à 200 passations (voir `exemples/resultats/README.md`) : temps 2 sur presque toutes les cellules.
  - Tests : `statistics_test.js` (valeurs de référence du plan), `cell-statistics_test.js`, `decisions_test.js`, `stage-outputs_test.js` ; 150 tests au vert, eslint et `knip` OK.
- **Essai et simulation complète (2026-12-02)** sur `pix-api-review-pr19188`, version 23, plan `plans/20261202/famille-1.json` :
  - essai : voir étape 3 ; banque de 3 176 questions, difficulté de −4,38 à 9,85 ;
  - temps 1 `85526fbc-a136-4e06-9186-eab37271f14b` : 290 cellules × 200 passations, environ 1 h 25 ;
  - analyse intermédiaire `61ef71b5-ce03-4145-b556-b408a50b7ced` : 50 cellules tenues, 217 à compléter, dont environ 130 sur H1.3 seule ;
  - temps 2 `631cb81d-1d89-4460-b2b5-2e56f02b60d8` : 217 cellules, passations 200 à 500, environ 1 h 40 ;
  - analyse finale `e25a7ec4-dd69-4836-b6d2-fc46371574e2` (règles du 2026-12-02, avant le changement de H1.3 et de la règle de choix du 2026-12-03 : résultat dépassé) : aucun paramétrage acceptable ; retenu départ 6 / variation 0 (plage [−2,5 ; 5]) ;
    - choix piloté par H1.3 : couverture centrale de 92 à 95 %, `errorRateRatio` de 0,92 à 0,97 ; paramétrage actuel sans plage pour 0,0006 (θ = 0, borne basse 0,8994) ;
      - avec la règle du 2026-12-03 (échec seulement si l'IC est entièrement hors de [90 % ; 98 %]), cette cellule réussirait : la prochaine analyse peut retenir un autre paramétrage ;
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
- **Revue de la famille 1 (2026-12-09)** : relecture de la doc et du code par deux relectures indépendantes (simulation, analyse) ; aucun bug de calcul, corrections :
  - repliées dans les commits d'origine : info-bulles (« IC haut » seulement pour une vraie borne), textes de la page (H1.3, erreur par question), H1.1 indécise seulement si le seuil est strictement dans l'IC (une cellule réussie n'est plus complétée), tests des bornes et des valeurs, essai sur le θ le plus proche de 0, `--smokeTest` lié à `--kind essai`, reprise comparant `--fromAnalysisId`, test de `variationPercent = 0` ;
  - nouveaux commits : statistiques exactes arrondies seulement en sortie ; H1.4 par différences appariées (`departure-effect.js`) ; version des règles (`RULES_VERSION`) et bandeau sur la page d'une ancienne analyse ; enchaînement du script testé (`run-simulation.js`) ; réutilisation des lancements précédents (`reuse.js`, `--reuseSimulationIds`) ;
  - 252 tests au vert, lint passé.
- **Prochaine étape** : nouvelle simulation (temps 1, analyse intermédiaire, temps 2, analyse finale) sur la grille tirée de la banque, en réutilisant le temps 1 et le temps 2 du 2026-12-02 (section 0 bis), puis synthèse dans la fiche de la famille 1.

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

- **2026-12-12** : passations pour conclure (`estimateCellPassationsToDecide` dans `cell-statistics.js`, `required-passations.js`) : `passationsToDecide` par cellule ; page : bandeau, tableau dépliable des cellules indécises, info-bulles (`listPassationsToConclude`, recalcul pour les analyses antérieures dans `toPageCells`).
- **2026-12-11** : `--chainSteps` : étapes de la campagne enchaînées dans le même conteneur (familles 1 à 3), arrêt à la première étape en échec.
- **2026-12-11** : page : export PNG et SVG de chaque graphique (aussi agrandi) ; titres de légendes et axes avec leur unité ; paramétrage retenu mis en évidence (ligne verte, pastille « retenu ») dans les tableaux des paramétrages, des cellules par échecs et de l'exposition, lisible en thème clair et sombre (style commun aux trois familles).
- **2026-12-11** : `render-results-page-locally.js` produit la page de la famille de `resultats.json` (familles 1 à 3), comme `render-results-page.js` ; il produisait toujours celle de la famille 1.
- **2026-12-11** : étapes de campagne et étapes d'analyse des familles 2 et 3 citées dans le format des manifestes et de la campagne.
- **2026-12-10** : fichiers minimaux sur le bucket : `banque-resume.json` et `profils.json` retirés (relus par aucun script, recalculables à partir de `plan.json` et `banque.json`) ; `bank-summary.js` devient `simulated-bank.js`.
- **2026-12-09** : campagne : encadré avec l'UUID de la campagne au début et à la fin de chaque étape ; script `run-campaign` qui lance la prochaine étape à partir de `--campaignId`, suivi dans `rapport/campagnes/<AAAAMMJJ>/<UUID>.json` (section 0 bis, section 4.5) ; analyse extraite dans `run-analysis.js`.
- **2026-12-09** : dépôt du plan corrigé : la commande envoyait `plans/famille-1.json` (ancienne grille θ −7 à 7) sous la clé `plans/20261203/…` ; la copie locale suit désormais le chemin de la clé.
- **2026-12-09** : premier onglet de la page des résultats : description des indicateurs I1 à I5 reprise de la fiche (`buildIndicatorDefinitions`).
- **2026-12-09** : analyse finale du 2026-12-02 marquée comme calculée avec les anciennes règles (H1.3 et choix) ; test de la pente décrit tel que codé (pas de `getMeanSlope`) ; résumé du manifeste d'analyse aligné sur le code, renvoi aux champs détaillés dans le plan d'analyse (section 6.1).
- **2026-12-09** : revue de la famille 1 : réutilisation des lancements précédents (`--reuseSimulationIds`, commandes en 0 bis), H1.4 appariée (`departure-effect.js`), bandeau des anciennes règles, `run-simulation.js` ; doc alignée sur le code : `--planKey`, `--workers` non codé, client dédié du bucket, exemple de plan (`fromBank`, `questionNumberToPickFromSkillList: null`), clé de cellule, modules de l'analyse, tests, `docs/fr/generated/` non déployé (et non « ignoré par git »).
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
