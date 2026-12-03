# Famille 3 : paramétrage de l'arrêt anticipé

Statut : **conception validée, plans rédigés ; en attente de la famille 2**

- **But :** trouver le paramétrage de l'arrêt anticipé (règle R4) qui arrête tôt les candidats en difficulté sans arrêter à tort les autres.
- **Méthode :** R4 appliquée **a posteriori** sur des passations déjà simulées (C2, C13), avec les fonctions de `early-stop.js` ; pas de nouvelle simulation pour explorer la grille.
- **Outil :** le script d'analyse des familles 1 et 2, avec un jeu d'indicateurs propre ; mêmes principes d'exécution (review app, bucket S3, UUID, rapport).

Documents liés :

- [Famille 1 : estimation de la capacité](famille-1-estimation-capacite.md)
- [Famille 2 : passage par des acquis à des positions précises](famille-2-acquis-positions-imposees.md)
- [Aide-mémoire des contraintes](../aide-memoire-contraintes.md)
- [Plan de simulation](../plan/plan-simulation-famille-3.md), [plan d'analyse](../plan/plan-analyse-famille-3.md), [plan de code](../plan/plan-code-famille-3.md)

## Sommaire

1. [Question et hypothèses](#1-question-et-hypothèses)
2. [Fonctionnement de R4 (vérifié dans le code)](#2-fonctionnement-de-r4-vérifié-dans-le-code)
3. [Passations utilisées](#3-passations-utilisées)
4. [Paramètres de R4](#4-paramètres-de-r4)
5. [Scénarios](#5-scénarios)
6. [Indicateurs](#6-indicateurs)
7. [Critères d'acceptation](#7-critères-dacceptation)
8. [Résultats](#8-résultats)
9. [Questions ouvertes](#9-questions-ouvertes)

---

## 1. Question et hypothèses

- **Question (validée le 2026-12-01) :** existe-t-il un paramétrage de R4 qui arrête la grande majorité des candidats nettement sous θ_seuil, sans presque jamais arrêter ceux qui sont au-dessus, et lequel retenir ?
- **Décision qu'elle éclaire :** activer R4 en diagnostic, et avec quel paramétrage.
- **À challenger (C4 bis) :** l'intérêt d'arrêter un diagnostic n'est pas tranché dans les anciens documents (« faut-il arrêter un diagnostic ? ») ; le gain recherché serait surtout d'**épargner une série d'échecs** au candidat faible, plus que de gagner du temps.

| Id | Hypothèse (validée le 2026-12-01) | Indicateur | Statut |
|---|---|---|---|
| H3.1 | Peu de faux arrêts : un candidat nettement au-dessus de θ_seuil n'est presque jamais arrêté | I1 | À tester |
| H3.2 | Beaucoup d'arrêts utiles : un candidat nettement sous θ_seuil est le plus souvent arrêté | I2 | À tester |
| H3.3 | Le résultat de la configuration choisie se confirme sur des passations neuves (pas de sur-ajustement) | I1, I2 | À tester |
| — | Questions économisées, échecs épargnés | I3 | Descriptif |
| — | Écart entre θ̂ à l'arrêt et θ̂ en fin de test (ce que l'arrêt fait perdre) | I4 | Descriptif |

## 2. Fonctionnement de R4 (vérifié dans le code)

Vérifié le 2026-12-01 (`early-stop.js`, `FlashAssessmentAlgorithm.js`, `FlashAssessmentAlgorithmConfiguration.js`).

- **R4 = R1 et R3**, contrôlée seulement quand le nombre de réponses atteint n_min (`earlyStopMinimumLength`).
  - **R1** : les k dernières réponses sont des échecs (`earlyStopConsecutiveFailures`).
  - **R3** : P(θ < θ_seuil) ≥ 1 − α, avec une loi normale de moyenne θ̂ et d'écart-type `errorRate` (plancher : 18/80/√12 ≈ 0,065) ; `earlyStopCapacityThreshold`, `earlyStopConfidence`.
- **Contrôlée avant le choix de chaque question** : après t réponses, avec θ̂ et `errorRate` calculés sur ces t réponses ; si R4 est vraie, aucune question n'est proposée et le test s'arrête à t réponses.
- **R4 désactivée** si `earlyStopConsecutiveFailures` est `null`.
- **Évaluée avant les règles de sélection** (C13) : une passation arrêtée à t est identique, jusqu'à t, à la passation complète. D'où l'application a posteriori (C2).
- Un arrêt après la 20e réponse ne fait rien gagner : seuls les arrêts à t < 20 comptent.

## 3. Passations utilisées

- **Aucune simulation pour explorer la grille** : chaque paramétrage de R4 est appliqué aux passations existantes (C1, C2).
- **Base (décidé le 2026-12-01) : les passations de la famille 2**, avec les questions imposées, comme le diagnostic réel.
  - La famille 3 attend donc la famille 2 (et son profil cible).
  - Un échec à une position imposée peut compléter une série d'échecs : c'est inclus, puisque les passations de base ont ces positions.
- **Grille de θ** : celle de la famille 2 (−7 à 7, pas de 0,5), N = 200 à 500 par point : sert aux courbes d'arrêt selon θ.
- **Points au seuil (décidé le 2026-12-01)** : θ_seuil − δ, θ_seuil et θ_seuil + δ ne tombent pas sur la grille (θ_seuil est calculé à partir de la banque). Ils sont simulés exprès, avec le paramétrage et le profil de la famille 2 :
  - **série de réglage** : 2 000 passations par point ;
  - **série de validation** : 2 000 passations **neuves** par point (numéros de passation jamais utilisés, nouveaux UUID), pour éviter de retenir une configuration chanceuse parmi 48 (H3.3).
  - Soit 12 000 passations par profil ; seules simulations nouvelles de la famille 3.
  - Avec 2 000 passations, le critère de 1 % de faux arrêts tolère jusqu'à 12 faux arrêts (0 sur 500 ne donnait qu'une marge d'un seul).

## 4. Paramètres de R4

### 4.1 θ_seuil

- **Décision (2026-12-01, corrigée)** : capacité où la réussite moyenne (modèle 2PL) aux **10 % de questions les plus faciles** de la version vaut **15 %** ; la facilité se lit sur la difficulté calibrée (`difficulty` de `certification-frameworks-challenges`), jamais sur le niveau des acquis.
  - Calculée une fois à partir de la banque (`banque.json`), par version du référentiel.
  - `certification-frameworks-challenges` relie chaque question de `learningcontent.challenges` (déclinaison d'un acquis) à sa calibration ; le niveau de l'acquis n'est **pas** pris en compte.
  - Pas de rejet ni de niveau en diagnostic : le seuil se raisonne sur la difficulté des questions les plus simples.

### 4.2 Grille d'exploration (validée le 2026-12-01)

| Paramètre | Valeurs proposées |
|---|---|
| k (`earlyStopConsecutiveFailures`) | 3, 4, 5 |
| n_min (`earlyStopMinimumLength`) | 4, 6, 8, 10 |
| 1 − α (`earlyStopConfidence`) | 0,80 ; 0,90 ; 0,95 ; 0,99 |
| θ_seuil (`earlyStopCapacityThreshold`) | fixe (4.1) |

- **48 configurations**, toutes évaluées a posteriori, sans simulation.
- Au-delà de k = 5, R1 ne se déclenche presque jamais avant 20 questions.
- Le contrôle se fait à chaque question, comme dans le code (les anciens documents envisageaient aussi des points fixes : le code ne le permet pas ; écarté).

### 4.3 Zone d'indifférence δ

- Autour de θ_seuil, arrêter ou non est acceptable. Les critères portent sur θ_seuil − δ (on veut arrêter) et θ_seuil + δ (on ne veut pas arrêter).
- **δ = 1** (validé le 2026-12-01), soit deux pas de la grille des θ.

## 5. Scénarios

- Un scénario = une configuration de R4 appliquée à une base de passations.
- **Configurations de référence**, pour les graphiques :

| Id | Description | k | n_min | 1 − α |
|---|---|---|---|---|
| F3-P0 | Sans arrêt anticipé | — | — | — |
| F3-P1 | R4 nominale | 3 | 6 | 0,95 |
| F3-P2 | R4 prudente | 4 | 8 | 0,99 |
| F3-P3 | R4 agressive | 3 | 4 | 0,90 |

- Plus les 48 configurations de la grille, pour le choix.
- **Candidats hors modèle 2PL** (faux départ, série malchanceuse, décrochage, réponses au hasard, questions passées) : **pas maintenant** (décidé le 2026-12-01) ; à reprendre si R4 est retenue (C9).

## 6. Indicateurs

Validés avec les hypothèses le 2026-12-01. Pour chaque configuration et chaque θ réel.

- **I1. Taux de faux arrêts** : % des passations arrêtées avant la 20e réponse, pour θ ≥ θ_seuil + δ.
- **I2. Taux d'arrêts utiles** : % des passations arrêtées avant la 20e réponse, pour θ ≤ θ_seuil − δ.
- **I3. Gain** : nombre moyen de questions économisées ; nombre moyen d'échecs évités (réponses fausses qui auraient suivi l'arrêt).
- **I4. Perte d'information** : écart entre θ̂ à l'arrêt et θ̂ à la 20e réponse de la même passation.
- **Courbe d'arrêt** : taux d'arrêt selon θ, une courbe par configuration.

## 7. Critères d'acceptation

Seuils validés par l'utilisateur le 2026-12-01.

| Hypothèse | Critère | Seuil | Validation |
|---|---|---|---|
| H3.1 | Faux arrêts à θ_seuil + δ | ≤ 1 % | Borne haute unilatérale à 95 % (Clopper-Pearson) ≤ 1 % |
| H3.2 | Arrêts à θ_seuil − δ | ≥ 80 % | Borne basse unilatérale à 95 % (Clopper-Pearson) ≥ 80 % |
| H3.3 | Mêmes critères sur la série de validation | idem | Configuration choisie sur la série de réglage, vérifiée une seule fois sur la série de validation |

- **Choix de la configuration** (décidé le 2026-12-01) : parmi celles qui passent H3.1 et H3.2 sur la série de réglage, celle qui **épargne le plus d'échecs** aux candidats à θ_seuil − δ (nombre moyen de réponses fausses évitées) ; à égalité, celle qui a le moins de faux arrêts.
- **Si aucune configuration ne passe** : R4 n'est pas recommandée en l'état ; les courbes d'arrêt disent ce qui manque.

## 8. Résultats

_À remplir après l'analyse_, en citant l'UUID de l'analyse et ceux des lancements de simulation lus.

## 9. Questions ouvertes

Décidé le 2026-12-01 :

- question et hypothèses H3.1 à H3.3 ; base = passations de la famille 2 ;
- θ_seuil à 15 % de réussite aux 10 % de questions les plus faciles (difficulté calibrée ; niveau des acquis non pris en compte) ; pas de candidats hors modèle 2PL ;
- grille de 48 configurations ; δ = 1 ; faux arrêts ≤ 1 % et arrêts utiles ≥ 80 % (bornes à 95 %) ;
- 2 000 passations par point au seuil, en réglage et en validation ;
- choix : le plus d'échecs épargnés, puis le moins de faux arrêts.

- **Dépendances** : passations et profil de la famille 2 ; banque de la version (pour θ_seuil).
- **Plusieurs profils** en famille 2 : une configuration de R4 par profil, ou une seule pour tous ? (À trancher quand les profils seront connus.)

---

## Changelog

- **2026-12-02** : « seau » remplacé par « bucket ».
- **2026-12-01** : **correction** : θ_seuil défini sur les 10 % de questions les plus faciles d'après leur difficulté calibrée (`certification-frameworks-challenges`), et non sur le niveau des acquis.
- **2026-12-01** : grille, δ, seuils, volume au seuil (2 000 passations par point, réglage et validation) et règle de choix validés ; statut : conception validée.
- **2026-12-01** : décisions : question et hypothèses H3.1 à H3.3 validées ; base = passations de la famille 2 ; θ_seuil à 15 % de réussite aux questions de niveau 1 ; pas de candidats hors modèle 2PL pour l'instant.
- **2026-12-01** : première version, sur le modèle des familles 1 et 2 : question, fonctionnement de R4 vérifié dans le code, application a posteriori, grille, indicateurs, pistes de seuils ; questions ouvertes Q1 à Q6.
- **2026-11-29** : création du squelette.
