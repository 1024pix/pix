# Plan de simulation : famille 1 (estimation de la capacité)

Statut : **rédigé ; décisions validées le 2026-11-30, mises à jour le 2026-12-09**

- **But :** produire les passations nécessaires pour tester H1.1 à H1.5 de la [famille 1](../scenario/famille-1-estimation-capacite.md).
- **Principe directeur :** le minimum de simulations.

Documents liés :

- [Plan d'analyse](plan-analyse-famille-1.md)
- [Plan de code](plan-code-famille-1.md)

## Sommaire

1. [Ce qu'on simule](#1-ce-quon-simule)
2. [Comment le nombre de simulations est limité](#2-comment-le-nombre-de-simulations-est-limité)
3. [Étapes](#3-étapes)
4. [Ce qu'on enregistre](#4-ce-quon-enregistre)
5. [Réutilisation par les autres familles](#5-réutilisation-par-les-autres-familles)
6. [Questions ouvertes](#6-questions-ouvertes)

---

## 1. Ce qu'on simule

- **Une seule version** du référentiel, passée en paramètre du script ; sa configuration est remplacée **en mémoire** par celle-ci (aucune écriture en base) :

| Paramètre | Valeur |
|---|---|
| `maximumAssessmentLength` | 20 |
| `challengesBetweenSameCompetence` | 6 |
| `limitToOneQuestionPerTube` | `false` |
| `enablePassageByAllCompetences` | `false` |
| `defaultProbabilityToPickChallenge` | 51 |
| `earlyStopConsecutiveFailures` (et les 3 autres paramètres de R4) | `null` |
| `questionNumberToPickFromSkillList` | clé absente (C20) |

- **Une cellule** = (capacité de départ, `variationPercent`, θ réel) :
  - capacité de départ : −6, −3, 0, 3, 6 ;
  - `variationPercent` : 0,5 ; 0 (sans capage : vérifié dans `flash.js`, 0 désactive la limite) ;
  - θ réel : **tiré de la banque** (décidé le 2026-12-03) : de l'arrondi inférieur de la 10ᵉ difficulté la plus basse à l'arrondi supérieur de la 10ᵉ la plus haute, pas de 0,5 (`capacity: { fromBank: { rank: 10 }, step: 0.5 }` dans le plan) ;
    - version 23 : θ de −4 à 8, **25 valeurs** ;
    - avant le 2026-12-03 : θ de −7 à 7 (29 valeurs, 290 cellules), lancements du 2026-12-02.
- **250 cellules** (5 × 2 × 25) pour la version 23.
- Locale `fr-fr`, banque complète.

## 2. Comment le nombre de simulations est limité

- **Une seule version** : les 10 combinaisons passent par des paramètres (`initialCapacity`, `variationPercent`), sans version par valeur (C5).
- **Une seule longueur** : 20 questions, pas de simulation à 32.
- **I4 et I5 sans simulation de plus** :
  - I4 compare des cellules déjà simulées ;
  - I5 lit la capacité enregistrée après chaque réponse.
  - La zone de H1.5 (|θ − départ| < 5, décidée le 2026-12-01) est un filtre de l'analyse : la grille et le nombre de passations ne changent pas, car H1.1 à H1.4 ont besoin de toute la grille.
- **Simulation en deux temps**, au lieu de 500 passations partout :
  - **Temps 1** : N = 200 passations par cellule (50 000 au total pour 250 cellules).
  - **Temps 2** : complément jusqu'à N = 500, **seulement pour les cellules indécises**.
    - Indécise (règles du [plan d'analyse](plan-analyse-famille-1.md), section 5) : l'intervalle du biais contient strictement −0,25 ou 0,25 (H1.1) ; ou la borne basse unilatérale de p₁ est sous 80 % alors que la borne haute bilatérale l'atteint (H1.2).
    - H1.3 n'est plus jamais indécise (décidé le 2026-12-03).
    - Une cellule déjà nettement réussie ou nettement échouée ne gagne rien à 300 passations de plus.
  - Les passations du temps 2 s'ajoutent à celles du temps 1 : graines différentes, même tirage indépendant.
  - **Biais accepté** : arrêter selon un premier résultat gonfle un peu le risque d'erreur. Il reste faible, car le temps 2 ne sert qu'à départager les cas proches du seuil.
- **Graines fixées** (voir le [plan de code](plan-code-famille-1.md)) : une passation se rejoue à l'identique.
  - La graine ne dépend que du θ réel et du numéro de passation, pas du plan : un nouveau plan (ex. la grille tirée de la banque) redonnerait les mêmes passations pour les θ déjà simulés, à version, configuration et banque égales.
  - **Réutilisation** (décidé le 2026-12-09) : `--reuseSimulationIds` désigne des lancements précédents ; leurs cellules déjà simulées sur toute la plage ne sont pas resimulées, l'analyse lit leurs passations chez eux.
  - Refusée si la version, sa configuration, le `challengesConfiguration` du plan, la langue, l'accessibilité, les paramètres de la grille ou la banque diffèrent.
  - Avertissement seulement (décidé le 2026-12-09) : commit déployé différent (code de l'algorithme à vérifier) ; configuration de la version absente du manifeste (lancements antérieurs à la revue de code du 2026-12-02 : seul l'identifiant de version est comparé).
- **Paramétrages appariés (C4)** : la graine ne dépend que du θ réel et du numéro de passation ; les 10 paramétrages voient les mêmes candidats simulés. Comparer deux paramétrages demande donc moins de passations qu'avec des tirages indépendants.

## 3. Étapes

| Étape | Contenu | Volume | Sortie attendue |
|---|---|---|---|
| E0 | Écrire le fichier de plan de simulation (grille et configuration ci-dessus) ; choisir la version du référentiel | — | `plan-famille-1.json`, identifiant de version |
| E1 | **Essai** (`--smokeTest --kind essai`) : θ le plus bas, le plus proche de 0 et le plus haut de la grille (version 23 : −4, 0, 8), départ −3, `variationPercent` 0,5 | 3 cellules × 10 | Pas d'erreur ; 20 réponses par passation ; durée d'une passation |
| E2 | Vérification de la banque : nombre de compétences avec des questions faciles (C22, écart de 6 : ≥ 7 attendues) | — | Tableau par tranche de difficulté |
| E3 | **Temps 1** : toutes les cellules, en réutilisant le temps 1 du 2026-12-02 (`85526fbc…`) pour les θ communs | 250 × 200 = 50 000, dont 46 000 réutilisables (θ de −4 à 7) si les contrôles de réutilisation passent | Fichiers de passations |
| E4 | Analyse intermédiaire : liste des cellules indécises | — | Liste des cellules à compléter |
| E5 | **Temps 2** : complément des cellules indécises, en réutilisant le temps 2 du 2026-12-02 (`631cb81d…`) pour les cellules qu'il couvre | ≤ 250 × 300 | Fichiers de passations |
| E6 | Analyse finale ([plan d'analyse](plan-analyse-famille-1.md)) | — | Résultats de la famille 1 |

- **Identifiants** (décidé le 2026-12-01) : chaque lancement de simulation (E1, E3, E5) et chaque lancement d'analyse (E4, E6) reçoit un UUID ; les étapes se relient par ces UUID (E5 cite l'analyse E4, E6 cite les lancements E3 et E5). Le rapport des simulations et des résultats les liste tous (voir le [plan de code](plan-code-famille-1.md), sections 4.5 et 4.6).
- **Durée** (mesurée à l'essai E1 le 2026-12-02, lancement `0deea100-722d-44eb-8b94-30dbbb46d40f`, version 23) : 0,8 à 1 s par lot de 10 passations, soit ≈ 87 ms par passation sur un cœur.
  - Grille de 2026-12-02 : temps 1 (58 000 passations) ≈ 1 h 25 ; temps 2 (≤ 87 000) ≤ 2 h 05 ; sans parallélisme.
  - Grille tirée de la banque, avec réutilisation : temps 1 ≈ 4 000 passations nouvelles (θ = 7,5 et 8), quelques minutes.
  - Décision proposée : temps 1 lancé sans attendre l'étape 5 (parallélisme), en `--size M`, avec `--batchSize 100` pour limiter la perte en cas d'arrêt.
- **Résultats de E1 et E2** (2026-12-02, essai `0deea100-722d-44eb-8b94-30dbbb46d40f`, analyse `4e57685a-8fe5-48cc-8ce9-40c833a4a856`) :
  - E1 : 30 passations, aucune erreur ; 20 réponses partout ; règle d'écart jamais levée ; 5 questions possibles au minimum pour chaque θ ; aucune incohérence dans le rapport.
    - « 5 questions possibles » est la valeur **maximale** : l'algorithme ne renvoie que les 5 meilleures questions (vérifié dans `flash.js`). Ce résultat dit seulement qu'au moins 5 questions passaient les règles à chaque réponse ; il ne mesure pas la réserve de la banque.
  - E2 : banque de la version 23 = 3 176 questions, 16 compétences, difficultés de −4,38 à 9,85 (médiane 1,15).
    - **Aucune question sous −4,38** : les candidats de θ = −7 à −5 n'ont pas de question à leur niveau ; leur estimation repose sur une suite d'échecs.
    - **C22 non tenu au sens strict** : questions de difficulté ≤ −3 dans 6 compétences seulement (23 questions) ; ≤ −2 : 133 questions dans 15 compétences. Sans effet visible dans l'essai (règle d'écart jamais levée à θ = −7).
    - À surveiller au temps 1 : H1.1 et H1.2 pour θ de −7 à −5 (biais possible vers le haut, limite de la banque).
  - Décision : passage au temps 1 (E3).
- **Arrêt** : si E1 ou E2 révèle un problème (erreur, manque de questions faciles), on revoit la configuration avant E3.
  - **Banque épuisée** : quand plus aucune question ne passe les règles, l'algorithme lève une erreur (`AssessmentLackOfChallengesError`) ; le lot échoue et **le lancement s'arrête** (manifeste `interrompue`), il ne produit pas de passation courte. Sans R4, toutes les passations font donc 20 réponses.

## 4. Ce qu'on enregistre

- **Par passation :** départ, `variationPercent`, θ réel, numéro de passation, graine.
- **Par réponse :** identifiant de la question, compétence, difficulté, discriminant, réponse (`ok` / `ko`), capacité et `errorRate` après la réponse, nombre de questions possibles.
- La compétence et le nombre de questions possibles servent aux contrôles (règle d'écart de 6, moins de 5 questions passant les règles).

## 5. Réutilisation par les autres familles

- **Famille 3 (R4)** : R4 est désactivée et évaluée avant les règles de sélection (C13). Les passations de la famille 1 servent donc telles quelles, en appliquant R4 a posteriori (C2).
  - Il faut pour cela les questions et les réponses de chaque passation : elles sont enregistrées (section 4).
  - **À condition** que la famille 3 garde le même paramétrage, sans questions imposées. Sinon, il faut les passations de la famille 2.
- **Famille 2** : sert de référence (mêmes cellules, sans questions imposées).

## 6. Questions ouvertes

- **Base et version** (décidé le 2026-11-30) : script exécuté sur la review app Scalingo, avec sa base ; version du référentiel passée en paramètre (voir le [plan de code](plan-code-famille-1.md)).
- **Résultats** : déposés sur un bucket S3 (décidé le 2026-11-30 ; section 4.3 du plan de code).
- **N = 500** : validé le 2026-11-30.
- **Simulation en deux temps** (200, puis complément à 500 des cellules indécises) : validée le 2026-11-30.

---

## Changelog

- **2026-12-14** : lien vers l'aide-mémoire des contraintes retiré (document local, hors dépôt).
- **2026-12-09** : grille tirée de la banque (version 23 : θ de −4 à 8, 250 cellules, 50 000 passations au temps 1) ; essai E1 sur le θ le plus proche de 0 ; définition des cellules indécises alignée sur le plan d'analyse (H1.2 sur la borne unilatérale, H1.3 jamais indécise) ; réutilisation des lancements précédents (`--reuseSimulationIds`) ; banque épuisée = lancement arrêté ; « 5 questions possibles » = valeur maximale.
- **2026-12-02** : résultats de E1 et E2 ; banque de la version 23 sans question sous −4,38 ; passage au temps 1.
- **2026-12-02** : durée mesurée à l'essai E1 (≈ 87 ms par passation) ; estimation des temps 1 et 2.
- **2026-12-02** : « seau » remplacé par « bucket ».
- **2026-12-01** : zone de H1.5 (|θ − départ| < 5) : filtre de l'analyse, sans changement de la grille.
- **2026-12-01** : UUID par lancement de simulation et d'analyse ; liens entre étapes par UUID.
- **2026-12-01** : vérification finale : statut mis à jour (décisions validées).
- **2026-11-30** : I7 supprimé ; H1.5 (I5) ajoutée.
- **2026-11-30** : paramétrages appariés par la graine (C4).
- **2026-11-30** : version en paramètre, configuration remplacée en mémoire (plus de copie de version) ; plan de simulation en fichier JSON (E0) ; script sur la review app.
- **2026-11-30** : N = 500 et simulation en deux temps (200, puis 500 pour les cellules indécises) validés.
- **2026-11-30** : création.
