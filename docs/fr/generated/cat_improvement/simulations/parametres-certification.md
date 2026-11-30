# Paramètres disponibles en certification

- Vérifiés dans le code le 2026-11-30, sur la branche `poc-diag-simulation-r4` (`07b46e5528`).
- **Valeur par défaut** = valeur prise quand on crée un brouillon de version sans version active (`Version.buildDraftFromActiveVersion`), ou valeur par défaut du constructeur.
  - Elle diffère des seeds et, probablement, de la production : voir la colonne « Seeds ».

## 1. Configuration de l'algorithme (`challengesConfiguration` de la version)

Source : `FlashAssessmentAlgorithmConfiguration.js`. Ces paramètres sont lus aussi par le diagnostic (version rattachée au profil cible).

| Nom | Valeur par défaut | Seeds (version cœur) | Valeurs autorisées | Description |
|---|---|---|---|---|
| `maximumAssessmentLength` | 32 | 32 | entier ≥ 0 | Nombre maximum de questions du test |
| `challengesBetweenSameCompetence` | 0 | 2 | entier ≥ 0 | Nombre de questions à poser avant de revenir sur une même compétence |
| `limitToOneQuestionPerTube` | `true` | `true` | booléen | Au plus une question par sujet (tube) dans le test |
| `enablePassageByAllCompetences` | `true` | `true` | booléen | Oblige à passer par toutes les compétences avant d'en revoir une |
| `variationPercent` | 1 | 0,5 | 0 à 1 | Capage : limite la variation de la capacité estimée après chaque réponse, en proportion |
| `defaultCandidateCapacity` | 0 | −3 | nombre | Capacité de départ, utilisée pour choisir la première question |
| `defaultProbabilityToPickChallenge` | 51 | 51 | 0 à 100 | Probabilité (en %) de choisir la question la plus informative parmi les 5 meilleures ; sinon, tirage parmi les suivantes |
| `earlyStopConsecutiveFailures` (k) | `null` | absent | entier ≥ 1 ou `null` | Arrêt anticipé (R4) : nombre d'échecs consécutifs qui déclenche l'arrêt. `null` désactive R4 |
| `earlyStopMinimumLength` (n_min) | `null` | absent | entier ≥ 0 ; obligatoire si k est renseigné | R4 : nombre minimum de réponses avant de pouvoir arrêter |
| `earlyStopCapacityThreshold` (θ_seuil) | `null` | absent | nombre ; obligatoire si k est renseigné | R4 : capacité sous laquelle on peut arrêter |
| `earlyStopConfidence` (1 − α) | `null` | absent | strictement entre 0 et 1 ; obligatoire si k est renseigné | R4 : probabilité minimale que la capacité soit sous θ_seuil |
| `questionNumberToPickFromSkillList` | absent | absent | liste d'entiers ≥ 1 ; `null` refusé | Positions des questions à prendre dans les acquis du profil cible (diagnostic). Absent : règle désactivée |

- ⚠️ `Version.update()` et `buildDraftFromActiveVersion()` ne reprennent que les 7 premiers paramètres : R4 et `questionNumberToPickFromSkillList` sont perdus.
- ⚠️ `questionNumberToPickFromSkillList` **n'est renseignée nulle part** en dehors des tests : ni seed, ni migration, ni admin, ni simulateur.
  - Positions numérotées à partir de 1 : la question n est imposée si n figure dans la liste.
  - Seul moyen de l'activer aujourd'hui : écrire la `challengesConfiguration` directement en base.
- ⚠️ Toute clé inconnue fait échouer la lecture de la version (`allowUnknown: false`).

## 2. Paramètres de la version

Source : `Version.js`, `constants.js`.

| Nom | Valeur par défaut | Description |
|---|---|---|
| `minimumAnswersRequiredToValidateACertification` | 20 | Nombre minimum de réponses pour qu'une certification soit valide |
| `assessmentDuration` | 105 (minutes) | Durée de la session |
| `globalScoringConfiguration` | `[]` | Bornes de capacité de chaque niveau (`meshLevel`). Sous la borne basse du niveau 0, la certification est rejetée |
| `competencesScoringConfiguration` | `[]` | Bornes de capacité par compétence |
| `scope` | — | Référentiel : cœur, Pix+ Droit, Pix+ Édu… |
| `status`, `startDate`, `expirationDate` | brouillon, `null`, `null` | Cycle de vie de la version |

## 3. Paramètres du simulateur (`POST /api/scenario-simulator`)

Source : `scenario-simulator-route.js`. Ils surchargent la version le temps d'une simulation.

| Nom | Valeur par défaut | Valeurs autorisées | Description |
|---|---|---|---|
| `versionId` | obligatoire | entier ≥ 0 | Version simulée (banque et configuration) |
| `locale` | obligatoire | locales des épreuves | Langue de la banque |
| `capacity` | obligatoire | −8 à 8 | θ réel du candidat simulé (réponses tirées selon le 2PL) |
| `numberOfIterations` | 1 | entier ≥ 0 | Nombre de passations simulées |
| `initialCapacity` | `defaultCandidateCapacity` de la version | entier, −8 à 8 | Remplace la capacité de départ |
| `variationPercent` | celui de la version | 0 à 1 | Remplace le capage |
| `stopAtChallenge` | `maximumAssessmentLength` de la version | 1 à 32 | Remplace la longueur du test |
| `challengePickProbability` | 51 | 0 à 100 | Probabilité utilisée pour choisir la question. ⚠️ Vaut 51 si absente, **quelle que soit** la `defaultProbabilityToPickChallenge` de la version |
| `accessibilityAdjustmentNeeded` | `false` | booléen | Ne garde que les questions accessibles |

## 4. Constantes codées en dur (non paramétrables)

Source : `flash.js`. Les changer demande de modifier le code.

| Nom | Valeur | Description |
|---|---|---|
| Variance de l'a priori | 1,5 | Variance de la gaussienne a priori, recentrée sur la dernière capacité estimée |
| `START_OF_SAMPLES`, `END_OF_SAMPLES`, `STEP_OF_SAMPLES` | −9, 9, 18/80 | Grille du postérieur : 80 points de −9 à 8,775 |
| `ERROR_RATE_CLASS_INTERVAL` | 9/80 | Correction de Sheppard dans le calcul de `errorRate` (moitié du pas attendu) |
| `DEFAULT_ERROR_RATE` | 5 | `errorRate` avant toute réponse |
| `MAX_NUMBER_OF_RETURNED_CHALLENGES` | 5 | Nombre de questions candidates parmi lesquelles on tire la suivante |

---

## Changelog

- **2026-11-30** : `questionNumberToPickFromSkillList` n'est renseignée nulle part hors des tests ; correction du défaut de `numberOfIterations` (1) ; `challengePickProbability` du simulateur ignore la version.
- **2026-11-30** : création, à partir du code de la branche `poc-diag-simulation-r4`.
