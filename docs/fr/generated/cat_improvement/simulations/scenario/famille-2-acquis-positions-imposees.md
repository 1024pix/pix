# Famille 2 : passage par des acquis à des positions précises

Statut : **conception validée, plans rédigés ; en attente du profil cible, de la branche des acquis et des résultats de la famille 1**

- **But :** mesurer l'effet des questions imposées du profil cible (`questionNumberToPickFromSkillList`) sur la passation et sur l'estimation de la capacité.
- **Sans** arrêt anticipé.
- **Référence :** les passations de la [famille 1](famille-1-estimation-capacite.md), même paramétrage, sans questions imposées. Elles ne sont **pas resimulées** (C1).
- **Outil :** le même script que la famille 1, avec un autre fichier de plan de simulation ; la transmission des acquis du profil cible arrive par une autre branche (C7, voir section 4.3).
- **Calendrier (décidé le 2026-11-30) :** simulée **après** la famille 1, avec le paramétrage qu'elle aura retenu.

Documents liés :

- [Famille 1 : estimation de la capacité](famille-1-estimation-capacite.md)
- [Famille 3 : paramétrage de l'arrêt anticipé](famille-3-arret-anticipe.md)
- [Aide-mémoire des contraintes](../aide-memoire-contraintes.md)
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

- **θ réel de −7 à 7, pas de 0,5** (29 points), comme la famille 1.
- Réponses tirées selon le modèle 2PL.
- **N = 500**, simulation en deux temps (200, puis 500 pour les cellules indécises), comme la famille 1 (validé le 2026-11-30).
- **Appariement avec la famille 1** (C4, décidé le 2026-11-30) : la graine ne dépend que du θ réel et du numéro de passation, **pas du plan de simulation**.
  - Une passation de la famille 2 et celle de la famille 1 de même θ et même numéro ont les mêmes tirages : le coût des questions imposées se mesure passation par passation.
  - `planName` retiré de la graine dans le [plan de code](../plan/plan-code-famille-1.md).

## 4. Paramètres

### 4.1 Paramètres repris de la famille 1

- Tous les paramètres fixes de la famille 1 : longueur 20, écart de 6, une question par sujet `false`, passage par toutes les compétences `false`, probabilité 51, `fr-fr`, R4 désactivée.
- **Départ et `variationPercent`** : ceux du paramétrage retenu en famille 1 (décidé le 2026-11-30 : la famille 2 attend les résultats de la famille 1).

### 4.2 Paramètres fixes propres à la famille 2

| Paramètre | Valeur | Remarque |
|---|---|---|
| `questionNumberToPickFromSkillList` | **[4, 9, 14, 19]** (décidé le 2026-11-30) | Formule en L/4 ; espacées de 5 alors que l'écart est de 6 (voir 4.4) |

### 4.3 Paramètre varié

| Paramètre | Valeurs | Pourquoi |
|---|---|---|
| Profil cible | **fourni ultérieurement par l'utilisateur** (section 5) | La règle dépend directement du profil |

### 4.4 Transmission des acquis du profil cible (C7)

- La stratégie du simulateur appelle l'algorithme sans `skills`.
- **Décision (2026-11-30) :** la fonctionnalité arrive par **une autre branche** ; elle n'est pas codée dans le cadre des simulations.
  - **Dépendance** : le code de la famille 2 attend que cette branche soit intégrée à la branche de POC.
  - À vérifier à son arrivée : le usecase et la stratégie du simulateur acceptent-ils les acquis ? sous quelle forme (liste d'acquis, profil cible) ?
- Les acquis du profil sont calculés par le script (section 5), pas lus dans les tables des profils cibles (à revoir selon la forme retenue par l'autre branche).

### 4.5 Positions imposées et écart de 6

- Avec l'écart de 6 (validé en famille 1), deux positions doivent être espacées d'au moins **7** pour qu'une même compétence redevienne disponible (C12).
- **[4, 9, 14, 19]** (retenues le 2026-11-30) : espacées de 5.
  - **Profil d'une seule compétence** : seules les positions 4 et 14 peuvent être servies par le profil ; aux positions 9 et 19, la compétence figure encore dans les 6 réponses précédentes.
  - **Profil de 2 compétences** : les 4 positions peuvent être servies, en alternant.
  - Même pour un profil large, une position n'est servie que si une compétence du profil est absente des 6 dernières réponses : à mesurer (I1).
- **Écarté** : [3, 10, 17], espacées de 7 (3 positions au lieu de 4).

## 5. Profils cibles

- **Décision (2026-11-30) :** le ou les profils cibles seront **fournis ultérieurement par l'utilisateur**.
- **Pas de profil synthétique** (décidé le 2026-11-30).
- **Contrôle avant simulation** (comme l'étape E2 de la famille 1), pour chaque profil :
  - nombre d'acquis avec au moins une question calibrée ;
  - distribution des difficultés de leurs questions ;
  - nombre de compétences couvertes.

## 6. Scénarios

- Un scénario = un profil, simulé sur les 29 θ, avec les positions [4, 9, 14, 19] et le paramétrage retenu en famille 1.
- **Liste à établir quand le ou les profils seront fournis** : un scénario F2-S1, F2-S2… par profil.
- **Volume** : 29 cellules par profil ; entre 5 800 et 14 500 passations par profil.
- **Référence** : la famille 1 (même paramétrage, sans positions imposées), sans nouvelle simulation.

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

Seuils validés par l'utilisateur le 2026-11-30, pour chaque θ de −7 à 7.

| Hypothèse | Critère | Seuil | Validation |
|---|---|---|---|
| H2.1 | % de positions imposées servies par le profil | **100 %** | Empirique : aucune position non servie, sur toutes les passations de la cellule |
| H2.2 | Hausse moyenne de \|θ̂ − θ\| par rapport à la famille 1 (différences appariées) | marge de non-infériorité **0,1** | Statistique : test de non-infériorité ; borne haute de l'IC à 95 % de la hausse moyenne < marge |
| H2.3 | Couverture de θ̂ ± 1,96 × `errorRate` | entre 90 % et 98 % | Comme en famille 1 : IC à 95 % (Clopper-Pearson) inclus dans [90 % ; 98 %] |

- **Lecture de H2.1 (C4 bis)** : avec 100 %, une seule position non servie suffit à faire échouer la cellule ; il n'y a pas de test statistique, c'est un constat.
  - Profil d'une seule compétence : échec certain aux positions 9 et 19 (écart de 6, positions espacées de 5).
  - Pour un profil plus large, l'échec dépend de la banque et des 6 dernières réponses : I1 par position et I5 diront où et pourquoi.
- **Marge de H2.2** : 0,1 (validée le 2026-11-30), soit moins de la moitié du seuil de biais de la famille 1 (0,25).

## 9. Résultats

_À remplir après les simulations_, en citant l'UUID de l'analyse finale, ceux des lancements de simulation lus, et l'UUID de l'analyse finale de la famille 1 servant de référence.

## 10. Questions ouvertes

- **Profil cible** : à fournir par l'utilisateur ; forme pas encore définie (identifiant de profil cible en base, liste de sujets, liste d'acquis).
- **Dépendance** : branche qui transmet les acquis du profil cible (section 4.4).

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
