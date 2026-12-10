# Famille 2 : passage par des acquis à des positions précises

Statut : **conception validée, plans rédigés ; décisions de lancement prises le 2026-12-10 ; liste d'acquis fournie ; code à écrire**

- **But :** mesurer l'effet des questions imposées du profil cible (`questionNumberToPickFromSkillList`) sur la passation et sur l'estimation de la capacité.
- **Sans** arrêt anticipé.
- **Référence :** les passations de la [famille 1](famille-1-estimation-capacite.md), même paramétrage, sans questions imposées. Elles ne sont **pas resimulées** (C1).
- **Outil :** le même script que la famille 1, avec un autre fichier de plan de simulation, enchaîné par le script de campagne (décidé le 2026-12-10) ; la transmission des acquis est arrivée par la branche de base (`skillIds`, voir section 4.4).
- **Calendrier (décidé le 2026-11-30) :** simulée **après** la famille 1.
- **Paramétrages (décidé le 2026-12-11) :** une grille : départs **−3, 0 et 3**, `variationPercent` **0,5** ; le coût des positions imposées est mesuré pour chaque départ.
  - Remplace le choix du 2026-12-10 : le seul paramétrage actuel (départ −3, `variationPercent` 0,5).

Documents liés :

- [Famille 1 : estimation de la capacité](famille-1-estimation-capacite.md)
- [Famille 3 : paramétrage de l'arrêt anticipé](famille-3-arret-anticipe.md)
- [Plan de simulation](../plan/plan-simulation-famille-2.md), [plan d'analyse](../plan/plan-analyse-famille-2.md), [plan de code](../plan/plan-code-famille-2.md)

## Sommaire

1. [Question et hypothèses](#1-question-et-hypothèses)
2. [Fonctionnement de la règle (vérifié dans le code)](#2-fonctionnement-de-la-règle-vérifié-dans-le-code)
3. [Candidats simulés](#3-candidats-simulés)
4. [Paramètres](#4-paramètres)
5. [Profils cibles](#5-profils-cibles)
6. [Scénarios](#6-scénarios)
7. [Indicateurs](#7-indicateurs)
8. [Critères d'acceptation](#8-critères-dacceptation)
9. [Résultats](#9-résultats)
10. [Questions ouvertes](#10-questions-ouvertes)

---

## 1. Question et hypothèses

- **Question (validée avec les hypothèses, le 2026-11-30) :** imposer des questions du profil cible à des positions fixes, est-ce que ça marche (les positions sont-elles servies par le profil ?) et qu'est-ce que ça coûte (précision de θ̂ par rapport à la famille 1) ?
- **Décisions qu'elle doit éclairer :**
  - garder ou non les positions imposées ;
  - quelles positions, compte tenu de l'écart entre compétences ;
  - quels profils cibles posent problème.

| Id | Hypothèse (validée le 2026-11-30) | Indicateur | Statut |
|---|---|---|---|
| H2.1 | Les positions imposées sont servies par une question du profil | I1 | À tester |
| H2.2 | Les questions imposées ne dégradent pas la précision de θ̂ par rapport à la famille 1 | I2 | À tester |
| H2.3 | `errorRate` reste bien calibré | I3 | À tester |
| — | Nombre d'acquis du profil vus pendant le test | I4 | Descriptif (validé) |
| — | Positions imposées non servies, par cause | I5 | Descriptif (validé) |

## 2. Fonctionnement de la règle (vérifié dans le code)

Vérifié le 2026-11-30 (`FlashAssessmentAlgorithmSomeQuestionFromSkillListRule.js`, `FlashAssessmentAlgorithm.js`, `AssessmentSimulatorSingleMeasureStrategy.js`).

- **Positions numérotées à partir de 1** : la règle s'applique quand le nombre de réponses + 1 est dans la liste. [4, 9, 14, 19] = 4e, 9e, 14e et 19e questions.
- **Filtre** : ne garde que les questions dont l'acquis (`challenge.skill.id`) est dans les acquis du profil.
- **Dernière règle appliquée** (C11) : elle ne choisit que parmi les questions laissées par les règles précédentes, dont l'écart entre compétences.
- **Retour silencieux** : si aucune question ne reste, elle revient à toutes les questions disponibles, avec un simple `logger.warn`.
  - Une position imposée n'est donc **pas garantie** : il faut le mesurer après coup, à partir de l'acquis de chaque question (`skillId`, ajouté au format enregistré du plan de code).
- **Le simulateur ne transmet pas les acquis** : la stratégie appelle `getPossibleNextChallenges` sans `skills` (C7). Avec `questionNumberToPickFromSkillList`, la règle plante.
- **R4** est évaluée avant les règles de sélection (C13) : sans effet ici, puisque R4 est désactivée.

## 3. Candidats simulés

- **θ réels de la famille 1** (décidé le 2026-12-10) : tirés de la banque de la version 23, de −4 à 8 par pas de 0,5 (**25 points**).
  - Chaque cellule a ainsi sa jumelle en famille 1 : appariement complet.
  - Remplace « −7 à 7 » (29 points) : en dessous de −4, la famille 1 n'a pas de passations.
- Réponses tirées selon le modèle 2PL.
- **N = 500**, simulation en deux temps (200, puis 500 pour les cellules indécises), comme la famille 1 (validé le 2026-11-30).
- **Appariement avec la famille 1** (C4, décidé le 2026-11-30) : la graine ne dépend que du θ réel et du numéro de passation, **pas du plan de simulation**.
  - Une passation de la famille 2 et celle de la famille 1 de même θ et même numéro ont les mêmes tirages : le coût des questions imposées se mesure passation par passation.
  - `planName` retiré de la graine dans le [plan de code](../plan/plan-code-famille-1.md).

## 4. Paramètres

### 4.1 Paramètres repris de la famille 1

- Tous les paramètres fixes de la famille 1 : longueur 20, écart de 6, une question par sujet `false`, passage par toutes les compétences `false`, probabilité 51, `fr-fr`, R4 désactivée.
- **Version 23**, comme la famille 1 (condition de l'appariement).
- **Départs −3, 0 et 3, `variationPercent` 0,5** (décidé le 2026-12-11) ; le 2026-12-10, seul le paramétrage actuel (−3 ; 0,5) était prévu.
  - Le plan du 2026-11-30 prévoyait le paramétrage retenu en famille 1 (départ 0, sans capage) ; le choix porte maintenant sur le réglage en production.
  - Référence : les cellules de ce paramétrage dans l'analyse finale de la famille 1 (`69f66b6f-e250-4dae-8678-8c12baa1fff1`) : 6 cellules à 500 passations, 19 à 200.

### 4.2 Paramètres fixes propres à la famille 2

| Paramètre | Valeur | Remarque |
|---|---|---|
| `questionNumberToPickFromSkillList` | **[4, 9, 14, 19]** (décidé le 2026-11-30) | Formule en L/4 ; espacées de 5 alors que l'écart est de 6 (voir 4.4) |

### 4.3 Paramètre varié

| Paramètre | Valeurs | Pourquoi |
|---|---|---|
| Profil cible | **fourni ultérieurement par l'utilisateur** (section 5) | La règle dépend directement du profil |

### 4.4 Transmission des acquis du profil cible (C7)

- **Arrivée le 2026-12-10** dans la branche de base (`2ad60c8e76`, « add skillIds parameter to scenario simulator »).
  - Le usecase `simulateFlashAssessmentScenario` accepte `skillIds` (liste d'identifiants d'acquis) ;
  - il les transforme en `{ id }` et les passe à `getPossibleNextChallenges({ skills })` par la stratégie du simulateur ;
  - la règle filtre sur `challenge.skill.id` : un identifiant suffit.
- **En production** (diagnostic) : les acquis viennent de la campagne (acquis opérationnels de `campaign_skills`).
- **Dans les simulations** : liste d'acquis écrite dans le plan (section 5), transmise telle quelle en `skillIds`.

### 4.5 Positions imposées et écart de 6

- Avec l'écart de 6 (validé en famille 1), deux positions doivent être espacées d'au moins **7** pour qu'une même compétence redevienne disponible (C12).
- **[4, 9, 14, 19]** (retenues le 2026-11-30) : espacées de 5.
  - **Profil d'une seule compétence** : seules les positions 4 et 14 peuvent être servies par le profil ; aux positions 9 et 19, la compétence figure encore dans les 6 réponses précédentes.
  - **Profil de 2 compétences** : les 4 positions peuvent être servies, en alternant.
  - Même pour un profil large, une position n'est servie que si une compétence du profil est absente des 6 dernières réponses : à mesurer (I1).
- **Écarté** : [3, 10, 17], espacées de 7 (3 positions au lieu de 4).

## 5. Profils cibles

- **Décision (2026-11-30) :** le ou les profils cibles seront **fournis ultérieurement par l'utilisateur**.
- **Forme (décidée le 2026-12-10) : une liste d'identifiants d'acquis** (`rec…`) par profil, écrite dans le plan de simulation, avec un nom court.
  - Pas de lecture en base (campagne ou profil cible) : l'utilisateur extrait la liste.
- **Pas de profil synthétique** (décidé le 2026-11-30).
- **Liste fournie le 2026-12-10** : `plans/skillsId.json` (format `[{ "skillId": "…" }]`), 181 entrées, **153 acquis distincts** (28 en double).
  - Copiée dans le plan (`plans/20261210/famille-2.json`, `targetProfiles[0].skillIds`), dédoublonnée dans l'ordre du fichier, sous le nom **`profil-1`**.
  - Les doublons sont sans effet sur la règle (simple filtre).
- **Contrôle avant simulation** (comme l'étape E2 de la famille 1), pour chaque profil :
  - nombre d'acquis avec au moins une question calibrée ;
  - distribution des difficultés de leurs questions ;
  - nombre de compétences couvertes.

## 6. Scénarios

- Un scénario = un profil, simulé sur les 25 θ de la famille 1 et les trois départs (−3, 0, 3 ; `variationPercent` 0,5), avec les positions [4, 9, 14, 19].
- **F2-S1** : `profil-1` (153 acquis), seul scénario à ce jour ; un scénario F2-S2… par profil supplémentaire.
- **Volume** : 75 cellules par profil (25 θ × 3 départs) ; entre 15 000 et 37 500 passations par profil.
- **Référence** : la famille 1 (même paramétrage, sans positions imposées) ; seules les cellules de la famille 1 restées à 200 sont complétées si leur jumelle passe à 500 (au plus 19 × 300 = 5 700 passations).

## 7. Indicateurs

Validés le 2026-11-30. Calculés pour chaque θ réel et chaque scénario. Détail des calculs dans le [plan d'analyse](../plan/plan-analyse-famille-2.md).

- **I1. Positions servies** : % des positions imposées où l'acquis de la question est dans le profil.
  - Détail par position (4e, 9e…) : montre l'effet de l'écart entre compétences.
- **I2. Coût sur la précision** : différence, passation par passation (appariement avec la famille 1), de \|θ̂ − θ\| entre la famille 2 et la famille 1.
  - En complément : biais et % à ±1 de la famille 2, comparés aux mêmes indicateurs de la famille 1.
- **I3. Calibration** : % des passations où θ réel est dans θ̂ ± 1,96 × `errorRate`, comme en famille 1.
- **I4. Acquis du profil vus** : nombre d'acquis distincts du profil vus pendant le test (positions imposées et autres).
- **I5. Positions non servies, par cause** : une position n'est pas servie seulement quand aucune question du profil ne restait (la règle revient alors à toutes les questions). I5 compte ces positions (c'est l'inverse de I1) et en donne la cause :
  - **écart** : toutes les compétences du profil figurent dans les 6 dernières réponses ;
  - **acquis épuisés** : tous les acquis du profil qui ont des questions ont déjà été vus ;
  - **autre** : à examiner au cas par cas.

## 8. Critères d'acceptation

Seuils validés par l'utilisateur le 2026-11-30, pour chaque θ de la grille (−4 à 8 depuis le 2026-12-10).

| Hypothèse | Critère | Seuil | Validation |
|---|---|---|---|
| H2.1 | % de positions imposées servies par le profil | **100 %** | Empirique : aucune position non servie, sur toutes les passations de la cellule |
| H2.2 | Hausse moyenne de \|θ̂ − θ\| par rapport à la famille 1 (différences appariées) | marge de non-infériorité **0,1** | Statistique : test de non-infériorité ; borne haute de l'IC à 95 % de la hausse moyenne < marge |
| H2.3 | Couverture de θ̂ ± 1,96 × `errorRate` | entre 90 % et 98 % | Comme en famille 1 (règle de H1.3 du 2026-12-03) : IC à 95 % (Clopper-Pearson) qui chevauche [90 % ; 98 %] ; échec seulement s'il est entièrement hors de la bande |

- **Verdict par profil et par départ** (décidé le 2026-12-11) : acceptable si toutes ses cellules réussissent sur la bande de validité de la famille 1 pour le même paramétrage ; les échecs hors de cette bande sont listés, hors verdict.
- **Lecture de H2.1 (C4 bis)** : avec 100 %, une seule position non servie suffit à faire échouer la cellule ; il n'y a pas de test statistique, c'est un constat.
  - Profil d'une seule compétence : échec certain aux positions 9 et 19 (écart de 6, positions espacées de 5).
  - Pour un profil plus large, l'échec dépend de la banque et des 6 dernières réponses : I1 par position et I5 diront où et pourquoi.
- **Temps 2** : une cellule déjà en échec sur H2.1 n'est pas complétée, même si H2.2 y est indécise (décidé le 2026-12-10, C1).
- **Marge de H2.2** : 0,1 (validée le 2026-11-30), soit moins de la moitié du seuil de biais de la famille 1 (0,25).

## 9. Résultats

_À remplir après les simulations_, en citant l'UUID de l'analyse finale, ceux des lancements de simulation lus, et l'UUID de l'analyse finale de la famille 1 servant de référence.

## 10. Questions ouvertes

- **Autres profils** : éventuels, à fournir par l'utilisateur.

Décidé le 2026-12-10 :

- profil sous forme de **liste d'acquis** dans le plan ;
- paramétrage **actuel** (−3, 0,5) ;
- **grille de θ de la famille 1** (−4 à 8, 25 cellules), version 23 ;
- **complément de la famille 1** quand la jumelle d'une cellule complétée est restée à 200 ;
- enchaînement par le **script de campagne** ;
- dépendance levée : `skillIds` dans la branche de base.

Décidé le 2026-11-30 :

- Q1 : la famille 2 attend les résultats de la famille 1 ;
- Q2 : positions [4, 9, 14, 19] seulement ;
- Q4 : transmission des acquis apportée par une autre branche ;
- Q3 : profil cible fourni ultérieurement par l'utilisateur ;
- Q5 : appariement avec la famille 1 (`planName` retiré de la graine) ;
- hypothèses H2.1 à H2.3 et indicateurs descriptifs I4 et I5 validés ; pas de profil synthétique ;
- seuils : H2.1 = 100 % ; H2.2 = test de non-infériorité, marge 0,1 ; H2.3 comme en famille 1 ; volume comme en famille 1.

---

## Changelog

- **2026-12-14** : lien vers l'aide-mémoire des contraintes retiré (document local, hors dépôt).
- **2026-12-11** : grille de paramétrages (décidé le 2026-12-11) : départs −3, 0 et 3, `variationPercent` 0,5, au lieu du seul paramétrage actuel ; une décision par profil et par départ, sur la bande de la famille 1 du même départ.
- **2026-12-11** : profil jugé sur la bande de validité de la famille 1 pour le même paramétrage (décidé le 2026-12-11) : acceptable si toutes ses cellules y réussissent ; les échecs hors de cette bande sont listés, hors verdict.
- **2026-12-10** : cellule déjà en échec sur H2.1 jamais envoyée au temps 2, même si H2.2 y est indécise (décidé le 2026-12-10, principe C1).
- **2026-12-10** : H2.3 alignée sur la règle de H1.3 du 2026-12-03 : échec seulement si l'IC de la couverture est entièrement hors de [90 % ; 98 %], et H2.3 ne rend pas une cellule indécise (seule H2.2 le peut).
- **2026-12-10** : liste d'acquis fournie (`plans/skillsId.json`, 181 entrées, 153 acquis distincts) et copiée dans le plan `plans/20261210/famille-2.json` sous le profil `profil-1` (scénario F2-S1).
- **2026-12-10** : décisions de lancement : liste d'acquis dans le plan, paramétrage actuel (−3, 0,5), grille de θ de la famille 1 (25 cellules), complément de la famille 1, script de campagne ; `skillIds` arrivé dans la branche de base.
- **2026-12-01** : les résultats citeront les UUID des analyses et des lancements (famille 2 et référence de la famille 1).
- **2026-12-01** : vérification finale : I5 aligné sur le plan d'analyse (positions non servies, par cause) ; mentions « à valider » retirées des points tranchés.
- **2026-11-30** : plans de simulation, d'analyse et de code rédigés ; profil cible en paramètre du plan de simulation.
- **2026-11-30** : marge de non-infériorité de H2.2 validée à 0,1.
- **2026-11-30** : seuils validés (H2.1 = 100 % ; H2.2 non-infériorité, marge à valider ; H2.3 comme en famille 1) ; volume comme en famille 1 ; forme du profil pas encore définie.
- **2026-11-30** : hypothèses H2.1 à H2.3 et indicateurs I4, I5 validés ; profils synthétiques retirés ; scénarios à établir à partir du profil fourni.
- **2026-11-30** : profil cible fourni ultérieurement par l'utilisateur (profils synthétiques gardés comme propositions) ; appariement avec la famille 1 décidé.
- **2026-11-30** : décisions : simulation après la famille 1 ; positions [4, 9, 14, 19] seulement ([3, 10, 17] écartées) ; acquis du profil transmis par une autre branche (dépendance). Scénarios ramenés à 4.
- **2026-11-30** : première version, sur le modèle de la famille 1 : question, hypothèses, fonctionnement de la règle vérifié dans le code, paramètres, profils synthétiques, 8 scénarios, indicateurs et pistes de seuils ; questions ouvertes Q1 à Q6.
- **2026-11-29** : création du squelette.
