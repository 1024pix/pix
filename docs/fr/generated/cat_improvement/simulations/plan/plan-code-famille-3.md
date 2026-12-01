# Plan de code : famille 3 (arrêt anticipé, R4)

Statut : **rédigé ; décisions validées le 2026-12-01**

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
| Simulation | Rien : même script, R4 désactivée |
| Analyse | R4 a posteriori ; étapes `reglage` et `validation` ; indicateurs I1 à I4 |

## 2. Fichier de plan

- **Plan de simulation** des points au seuil : celui de la famille 2, avec `capacity` = [θ_seuil − 1, θ_seuil, θ_seuil + 1] (valeurs calculées à l'étape E0) ; `--from 0 --to 2000` (réglage), puis `--from 2000 --to 4000` (validation).
- **Plan d'analyse de R4**, dans le même fichier :

```json
{
  "earlyStop": {
    "thetaThreshold": { "rule": "easiest-share-success-rate", "easiestShare": 0.1, "successRate": 0.15 },
    "indifferenceZone": 1,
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
| `theta-threshold.js` | `selectEasiestChallenges({ challenges, share })` | Les `share` (10 %) questions de plus petite difficulté calibrée ; le niveau des acquis n'est pas utilisé |
| | `computeThetaThreshold({ challenges, successRate })` | θ où la réussite 2PL moyenne de ces questions vaut `successRate` (15 %) ; recherche par dichotomie (la réussite moyenne croît avec θ) |
| `early-stop-replay.js` | `findStopStep({ answers, config, thetaThreshold, maximumLength })` | Premier t < 20 où `shouldStopEarly` (de `early-stop.js`, importé, pas recopié) est vraie ; `null` sinon |
| | `toAnswersForEarlyStop(answers)` | Adapte le format enregistré aux objets attendus par `shouldStopEarly` (`isOk()`) |
| | `summarizeStop({ answers, stopStep })` | Questions économisées, échecs épargnés, θ̂ à l'arrêt et θ̂ final |
| `early-stop-decisions.js` | `buildConfigurationVerdicts(statistics, thresholds)` | H3.1, H3.2 par configuration |
| | `chooseEarlyStopConfiguration(verdicts)` | Le plus d'échecs épargnés à θ₋, puis le moins de faux arrêts |
| `statistics.js` (existant) | `computeClopperPearsonLowerBound`, intervalle de confiance | Bornes de H3.1 et H3.2 ; borne haute unilatérale à ajouter si absente |

- **Seuils** ajoutés à `thresholds.js` : faux arrêts 1 % ; arrêts utiles 80 % ; δ = 1 ; risque 5 %.

## 4. Couche d'effets

- **Banque** : θ_seuil se calcule sur la difficulté et le discriminant calibrés (`certification-frameworks-challenges`), déjà présents dans `banque.json` ; aucun ajout. Le niveau des acquis n'est pas utilisé (décidé le 2026-12-01).
- **Étape E0** : petite commande (ou étape `seuil` du script d'analyse) qui lit `banque.json` d'un lancement de la famille 2, calcule θ_seuil et le dépose dans son manifeste d'analyse (UUID).
- **Analyse, nouvelles étapes (`--stage`)** :
  - `reglage` : lit les lancements de la famille 2 (grille de θ) et de la série de réglage ; applique les 48 configurations ; dépose `resultats.json`, `rapport.html` et la configuration retenue ;
  - `validation` : lit la série de validation et l'analyse de réglage (`--fromAnalysisId`) ; applique la seule configuration retenue.
- **Lecture en flux** : chaque passation est réduite, à la lecture, aux 48 pas d'arrêt et à leurs résumés ; les passations ne sont pas gardées en mémoire.
- **Manifestes et rapport** : comme en famille 1 ; le manifeste de validation cite l'analyse de réglage ; le rapport des simulations les relie.

## 5. Tests

- `selectEasiestChallenges` : banque construite à la main : les 10 % de plus petite difficulté sont retenus ; arrondi du nombre de questions documenté (au moins une question) ; banque vide refusée.
- `computeThetaThreshold` : une seule question de difficulté et discriminant connus : θ calculé à la main ; plusieurs questions : réussite moyenne à 15 % au θ trouvé.
- `findStopStep` : passations construites à la main (série de k échecs avant n_min : pas d'arrêt ; série après n_min avec θ̂ bas : arrêt au bon t ; série avec θ̂ haut : pas d'arrêt ; arrêt seulement à la 20e réponse : `null`).
- **Fidélité** : une passation simulée avec R4 activée s'arrête au même t que `findStopStep` sur la même passation simulée sans R4 (même graine).
- `chooseEarlyStopConfiguration` : aucune configuration valide ; égalité sur les échecs épargnés.

## 6. Ordre de réalisation

| Ordre | Tâche | Attend |
|---|---|---|
| 1 | Fonctions pures (θ_seuil, R4 a posteriori, décisions) et tests | Code de la famille 1 |
| 3 | Étapes `reglage` et `validation` du script d'analyse | — |
| 4 | E0 à E5 | Famille 2 terminée |

- L'étape 1 peut se faire en même temps que le code de la famille 1.

---

## Changelog

- **2026-12-02** : « seau » remplacé par « bucket ».
- **2026-12-01** : **correction** : θ_seuil sur les 10 % de questions les plus faciles d'après leur difficulté calibrée ; le niveau des acquis n'est plus lu ni ajouté à `banque.json`.
- **2026-12-01** : niveau des acquis lu dans `learningcontent.skills` (colonne `level`) au lieu d'être déduit du nom de l'acquis.
- **2026-12-01** : création.
