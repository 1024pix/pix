# Plan de code : famille 3 (arrêt anticipé, R4)

Statut : **rédigé ; décisions validées le 2026-12-01, complétées le 2026-12-11 ; codé le 2026-12-11 (9 commits `[famille-3]`)**

- **But :** ce qu'il faut ajouter au code des familles 1 et 2 pour la famille 3.
- **Principe :** **même script** de simulation (aucun changement : R4 reste désactivée) et **même script** d'analyse, avec un jeu d'indicateurs propre. Tout ce qui n'est pas précisé ici suit le [plan de code de la famille 1](plan-code-famille-1.md) (review app, bucket S3, rien sur le disque, UUID, manifestes, rapport, Node, `jstat`).

Documents liés :

- [Plan de simulation](plan-simulation-famille-3.md)
- [Plan d'analyse](plan-analyse-famille-3.md)
- [Plan de code de la famille 2](plan-code-famille-2.md)

## Sommaire

1. [Ce qui change](#1-ce-qui-change)
2. [Fichier de plan](#2-fichier-de-plan)
3. [Fonctions pures](#3-fonctions-pures)
4. [Couche d'effets](#4-couche-deffets)
5. [Tests](#5-tests)
6. [Ordre de réalisation](#6-ordre-de-réalisation)

---

## 1. Ce qui change

| Partie | Ajout pour la famille 3 |
|---|---|
| Banque | Rien : `banque.json` contient déjà la difficulté et le discriminant calibrés de chaque question |
| Fichier de plan | Grille de R4, δ, θ_seuil ; points au seuil comme grille de θ |
| Simulation | Même script, R4 désactivée ; grille de θ « autour de θ_seuil » résolue au lancement (2026-12-11) |
| Analyse | R4 a posteriori ; étapes `reglage` et `validation` ; indicateurs I1 à I4 |

## 2. Fichier de plan

- **Plan de simulation** des points au seuil : celui de la famille 2, avec `capacity` = `{ "aroundEarlyStopThreshold": { "easiestShare": 0.1, "successRate": 0.15, "indifferenceZone": 1 } }`, résolu au lancement en [θ_seuil − 1, θ_seuil, θ_seuil + 1] sur la banque simulée et enregistré dans le manifeste (2026-12-11) ; passations 0 à 2 000 (réglage), puis 2 000 à 4 000 (validation), lancées par la campagne ; autre volume possible avec `earlyStop.rounds` (`{ tuningTo, validationTo }`, validé par le schéma, lu par `toEarlyStopRounds`, 2026-12-12).
- **Plan d'analyse de R4**, dans le même fichier (simplifié le 2026-12-11 : θ_seuil et δ ne sont donnés qu'une fois, dans la grille de θ, et relus dans le manifeste) :

```json
{
  "earlyStop": {
    "grid": {
      "earlyStopConsecutiveFailures": [3, 4, 5],
      "earlyStopMinimumLength": [4, 6, 8, 10],
      "earlyStopConfidence": [0.8, 0.9, 0.95, 0.99]
    }
  }
}
```

- La grille de R4 est dépliée par `expandGrid` (famille 1) : 48 configurations.

## 3. Fonctions pures

| Module | Fonction | Rôle |
|---|---|---|
| `early-stop-threshold.js` (simulation) | `selectEasiestChallenges({ challenges, share })` | Les `share` (10 %) questions de plus petite difficulté calibrée ; le niveau des acquis n'est pas utilisé |
| | `computeEarlyStopThreshold({ challenges, easiestShare, successRate })` | θ où la réussite 2PL moyenne de ces questions vaut `successRate` (15 %) ; recherche par dichotomie (la réussite moyenne croît avec θ) ; nombre de questions retenues arrondi au supérieur, au moins une |
| `capacity-grid.js` (existant) | `resolveEarlyStopThresholdGrid(plan, challenges)` | Grille « autour de θ_seuil » → [θ_seuil − δ, θ_seuil, θ_seuil + δ], θ_seuil arrondi au centième ; enregistrée dans le manifeste (`capacityFromEarlyStopThreshold`) |
| `early-stop-replay.js` | `findStopStep({ answers, answersForEarlyStop, configuration, capacityThreshold, maximumLength })` | Premier t < 20 où `shouldStopEarly` (de `early-stop.js`, importé, pas recopié) est vraie ; `null` sinon |
| | `toAnswersForEarlyStop(answers)` | Réponses enregistrées → `Answer` de l'API (`isOk()`), lues par `shouldStopEarly` |
| | `summarizeStop({ answers, stopStep })` | Questions économisées, échecs épargnés, θ̂ à l'arrêt et θ̂ final |
| `early-stop-statistics.js` | `expandEarlyStopGrid`, `toEarlyStopFeatures` (avec `settingKey`), `toSettingOfCell`, `toSettingKey`, `summarizeConfigurationAtCapacity` | 48 configurations ; par passation, pas d'arrêt, échecs épargnés, θ̂ perdu (passation non gardée) ; par configuration et θ, I1 à I4 |
| `early-stop-decisions.js` | `judgeEarlyStopConfiguration(...)` | H3.1, H3.2 par configuration |
| | `chooseEarlyStopConfiguration(judgedConfigurations)` | Le plus d'échecs épargnés à θ₋, puis le moins de faux arrêts ; `null` si aucune ne passe |
| `early-stop-decisions.js` | `listUndecidedConfigurations`, `estimateRequiredPassations`, `computeMaximumFalseStops`, `computeMinimumUsefulStops` (2026-12-12) | Configurations indécises faute de passations ; passations nécessaires si les taux se maintiennent ; repères de H3.1 et H3.2 selon le nombre de passations |
| `family-3-outputs.js` | `judgeConfigurations`, `buildStopCurve`, `checkEarlyStopThreshold`, `checkDisjointSeries`, `decideSetting`, `buildFamily3StageOutputs` | Configurations jugées, courbes d'arrêt, contrôles, décision de chaque départ, `resultats.json` (`settings`) et `rapport.html` |
| `family-3-results-html.js` | `renderFamily3ResultsHtml`, `toSettingView`, `buildFamily3ChartSpecsBySetting`, `describeSettingDecision` | Page : décision par départ, contrôles, carte, courbes, tableaux, groupés par départ |
| `family-3-analysis.js` | `analyseFamily3Passations`, `selectRetainedConfigurations`, `listSeriesSettings` | Couche d'effets : lecture en flux de la série et des passations de la famille 2, rangées par départ puis par θ |
| `statistics.js` (existant) | `computeClopperPearsonLowerBound`, `computeClopperPearsonUpperBound` (ajoutée) | Bornes de H3.1 et H3.2 ; repères du plan vérifiés en test (12 faux arrêts au plus, 1 630 arrêts au moins sur 2 000) |

- **Seuils** ajoutés à `thresholds.js` (`EARLY_STOP_THRESHOLDS`) : faux arrêts 1 % ; arrêts utiles 80 % ; risque 5 % ; δ est dans le plan (`indifferenceZone`).

## 4. Couche d'effets

- **Banque** : θ_seuil se calcule sur la difficulté et le discriminant calibrés (`certification-frameworks-challenges`), déjà présents dans `banque.json` ; aucun ajout. Le niveau des acquis n'est pas utilisé (décidé le 2026-12-01).
- **θ_seuil** (2026-12-11) : pas d'étape à part ; calculé au lancement de la série de réglage (grille « autour de θ_seuil »), puis recalculé et vérifié par l'analyse de réglage.
- **Campagne** (2026-12-11) : essai (trois θ du seuil, 10 passations) → série de réglage (0 à 2 000) → analyse de réglage → série de validation (2 000 à 4 000, seulement si au moins un départ a une configuration retenue) → analyse de validation (`--tuningAnalysisId`) ; pas d'analyse de l'essai, l'analyse de réglage fait les contrôles.
- **Analyse, nouvelles étapes (`--stage`)** :
  - `reglage` : lit les lancements de la famille 2 (grille de θ) et de la série de réglage ; applique les 48 configurations à chaque départ séparément ; dépose `resultats.json`, `rapport.html` et la configuration retenue de chaque départ (`retainedConfigurationKeys` dans le résumé du manifeste) ;
  - `validation` : lit la série de validation et l'analyse de réglage (`--tuningAnalysisId`, gardée dans le manifeste) ; applique à chaque départ sa seule configuration retenue.
- **Lecture en flux** : chaque passation est réduite, à la lecture, aux 48 pas d'arrêt et à leurs résumés ; les passations ne sont pas gardées en mémoire.
- **Manifestes et rapport** : comme en famille 1 ; le manifeste de validation cite l'analyse de réglage ; le rapport des simulations les relie.

## 5. Tests

- `selectEasiestChallenges` : banque construite à la main : les 10 % de plus petite difficulté sont retenus ; arrondi du nombre de questions documenté (au moins une question) ; banque vide refusée.
- `findCapacityForSuccessRate`, `computeEarlyStopThreshold` : une seule question de difficulté et discriminant connus : θ calculé à la main ; plusieurs questions : réussite moyenne à 15 % au θ trouvé.
- `findStopStep` : passations construites à la main (série de k échecs avant n_min : pas d'arrêt ; série après n_min avec θ̂ bas : arrêt au bon t ; série avec θ̂ haut : pas d'arrêt ; arrêt seulement à la 20e réponse : `null`).
- **Fidélité** : une passation simulée avec R4 activée s'arrête au même t que `findStopStep` sur la même passation simulée sans R4 (même graine).
- `chooseEarlyStopConfiguration` : aucune configuration valide ; égalité sur les échecs épargnés.
- Bornes unilatérales : repères du plan d'analyse vérifiés (12 faux arrêts au plus, 1 630 arrêts au moins sur 2 000).
- Bout en bout sur un faux bucket : analyse de réglage (série et passations de la famille 2), validation (configuration retenue, séries recouvrantes signalées, aucune configuration retenue refusée), campagne jusqu'à l'analyse de réglage.

## 6. Ordre de réalisation

| Ordre | Tâche | Attend |
|---|---|---|
| 1 | θ_seuil (fonctions pures) | **Fait** le 2026-12-11 |
| 2 | Grille « autour de θ_seuil » au lancement de la simulation | **Fait** le 2026-12-11 |
| 3 | R4 a posteriori et test de fidélité | **Fait** le 2026-12-11 |
| 4 | Statistiques par configuration, décisions | **Fait** le 2026-12-11 |
| 5 | Plan (`earlyStop`), étapes `reglage` et `validation` du script d'analyse, page | **Fait** le 2026-12-11 |
| 6 | Campagne de la famille 3 | **Fait** le 2026-12-11 |
| 7 | E1 à E5 | Famille 2 terminée |

- L'étape 1 peut se faire en même temps que le code de la famille 1.

---

## Changelog

- **2026-12-12** : `earlyStop.rounds` dans le plan (volume des séries) ; configurations indécises faute de passations (`undecidedConfigurations` par départ, compte dans le résumé du manifeste) et section « Ce qui manque pour conclure » du rapport ; repères de H3.1 et H3.2 calculés.
- **2026-12-11** : analyse et choix par départ : passations rangées par départ puis par θ (`settingKey`), une décision par départ (`decideSetting`, `settings` dans `resultats.json`), validation de la configuration retenue de chaque départ (`selectRetainedConfigurations`) ; campagne : validation si au moins un départ a une configuration retenue (`retainedConfigurationKeys`) ; page groupée par départ.
- **2026-12-11** : `--chainSteps` enchaîne aussi les étapes de la famille 3 ; s'arrête après l'analyse de réglage si aucune configuration n'est retenue.
- **2026-12-11** : page : `simulation-parameters-html.js` (paramètres fixes et qui varient, communs aux familles 2 et 3), `listEstimatedParameters`, `buildConfusionMatrix` ; statut des configurations (retenue, réussit, échoue) en couleurs fixes, une légende partagée par tous ses canaux ; configuration retenue mise en évidence ; `configuration` enregistrée dans `resultats.json` (`buildFamily3StageOutputs`) ; graphiques par `charts-client-html.js` (agrandissement, export PNG et SVG, couleurs du thème clair ou sombre).
- **2026-12-11** : `render-results-page.js --analysisId <UUID>` régénère aussi la page de la famille 2 et de la famille 3 à partir de `resultats.json`, sans relancer l'analyse.
- **2026-12-11** : relecture après le code : statut « codée », noms des fonctions réelles, `--tuningAnalysisId`, étape E0 retirée, fidélité vérifiée par un test, page sans filtre (configuration retenue en évidence).
- **2026-12-11** : étapes 5 et 6 faites (plan `earlyStop`, analyses de réglage et de validation, page, campagne) ; format du plan simplifié.
- **2026-12-11** : étapes 1 à 4 faites (θ_seuil, grille autour de θ_seuil, R4 a posteriori avec test de fidélité, statistiques et choix) ; tableau des fonctions mis à jour.
- **2026-12-11** : décisions de lancement : base = passations de la famille 2 (paramétrage actuel, `profil-1`, grille −4 à 8) ; enchaînement par la campagne ; θ_seuil calculé à partir de `banque.json` (au lancement de la série de réglage pour placer les points au seuil, puis recalculé et vérifié par l'analyse de réglage) ; un seul profil, la question « une configuration par profil » ne se pose plus.
- **2026-12-02** : « seau » remplacé par « bucket ».
- **2026-12-01** : **correction** : θ_seuil sur les 10 % de questions les plus faciles d'après leur difficulté calibrée ; le niveau des acquis n'est plus lu ni ajouté à `banque.json`.
- **2026-12-01** : niveau des acquis lu dans `learningcontent.skills` (colonne `level`) au lieu d'être déduit du nom de l'acquis.
- **2026-12-01** : création.
