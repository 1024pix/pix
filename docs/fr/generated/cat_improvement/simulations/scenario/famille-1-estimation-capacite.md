# Famille 1 : estimation de la capacité

Statut : **conception validée ; code écrit ; simulation sur la grille tirée de la banque à lancer** (2026-12-09)

- **But :** mesurer la qualité de l'estimation de la capacité (θ̂) par l'algorithme du diagnostic, selon son paramétrage.
- **Sans** questions imposées ni arrêt anticipé : c'est la référence des familles 2 et 3.
- **Outil :** script de simulation exécuté sur la review app ; il appelle le même usecase que le simulateur (`simulateFlashAssessmentScenario`), avec un aléa initialisable (voir le [plan de code](../plan/plan-code-famille-1.md)).

Documents liés :

- [Famille 2 : passage par des acquis à des positions précises](famille-2-acquis-positions-imposees.md)
- [Famille 3 : paramétrage de l'arrêt anticipé](famille-3-arret-anticipe.md)
- [Plan de simulation](../plan/plan-simulation-famille-1.md), [plan d'analyse](../plan/plan-analyse-famille-1.md), [plan de code](../plan/plan-code-famille-1.md)

## Sommaire

1. [Hypothèses](#1-hypothèses)
2. [Candidats simulés](#2-candidats-simulés)
3. [Paramètres](#3-paramètres)
4. [Scénarios](#4-scénarios)
5. [Indicateurs](#5-indicateurs)
6. [Critères d'acceptation](#6-critères-dacceptation)
7. [Résultats](#7-résultats)
8. [Questions ouvertes](#8-questions-ouvertes)

---

## 1. Hypothèses

- **Question (validée le 2026-11-30) :** un candidat de capacité θ connue passe un test virtuel de 20 questions ; θ̂ à la fin du test est-il une bonne estimation de θ ?

| Id | Hypothèse | Indicateur | Statut |
|---|---|---|---|
| H1.1 | θ̂ est sans biais sur toute la grille | I1 | À tester |
| H1.2 | θ̂ est assez précis | I2 | À tester |
| H1.3 | `errorRate` décrit correctement l'incertitude de θ̂ | I3 | À tester |
| H1.4 | θ̂ final ne dépend pas de la capacité de départ | I4 | À tester |
| H1.5 | La pente du graphe d'évolution de θ̂, en moyenne sur les 10 premières questions, est inférieure à un coefficient c | I5 | À tester ; c = 0,5, sur la zone \|θ − départ\| < 5 (décidé le 2026-12-01) |

## 2. Candidats simulés

- **θ réel tiré de la banque, par pas de 0,5** (décidé le 2026-12-03) : de l'arrondi inférieur de la 10ᵉ difficulté la plus basse à l'arrondi supérieur de la 10ᵉ la plus haute.
  - Version 23 : θ de −4 à 8, **25 points**.
  - Avant le 2026-12-03 : θ de −7 à 7 (29 points) ; les θ sous −4,38 n'avaient aucune question à leur niveau.
- Réponses tirées selon le modèle 2PL.
- Nombre de passations par point : **N = 500** (validé le 2026-11-30).
  - Biais estimé à ±0,09 près pour un écart-type de 1 ; taux de couverture à ±2 points.
  - **Simulation en deux temps** (validée le 2026-11-30) : 200 passations par cellule, puis complément à 500 pour les seules cellules indécises.
  - Total (version 23, 250 cellules) : entre 50 000 (aucune cellule indécise) et 125 000 passations (toutes indécises).
  - Les passations déjà simulées le 2026-12-02 pour les θ communs (−4 à 7) sont réutilisées, à version, configuration et banque égales (`--reuseSimulationIds`, décidé le 2026-12-09).
- **Appariement (C4)** : pour un même θ et un même numéro de passation, les 10 paramétrages partagent la même graine.
  - Les candidats simulés sont donc les mêmes d'un paramétrage à l'autre ; les comparaisons (I4, choix du paramétrage) sont plus précises.
  - Les tirages divergent dès que les questions posées diffèrent : l'appariement est partiel.
  - La graine ne dépend pas non plus du plan de simulation : les passations de la famille 2 sont appariées à celles de la famille 1.

## 3. Paramètres

Valeurs validées par l'utilisateur le 2026-11-30. Toutes passent par le **fichier de plan de simulation** : la configuration de la version est remplacée en mémoire, sans écriture en base (voir le [plan de code](../plan/plan-code-famille-1.md), section 3).

### 3.1 Paramètres fixes

| Paramètre | Valeur | Remarque |
|---|---|---|
| `maximumAssessmentLength` | 20 | |
| `limitToOneQuestionPerTube` | `false` | Choix de l'équipe du diagnostic |
| `enablePassageByAllCompetences` | `false` | |
| `challengesBetweenSameCompetence` | **6** | Diffère du paramétrage de départ (5) |
| `defaultProbabilityToPickChallenge` | 51 | |
| Locale et banque | `fr-fr`, banque complète | `accessibilityAdjustmentNeeded` = `false` |
| Arrêt anticipé (R4) | désactivé | Les 4 paramètres de R4 à `null` |
| Questions imposées | aucune | Pas de clé `questionNumberToPickFromSkillList` (C20) |
| Version du référentiel | paramètre du script | Fournit les questions calibrées |

### 3.2 Paramètres variés

| Paramètre | Valeurs testées |
|---|---|
| `defaultCandidateCapacity` (capacité de départ) | −6, −3, 0, 3, 6 |
| `variationPercent` | 0,5 ; 0 (sans capage) |

- **10 paramétrages** (5 × 2), sur une seule version.
- Points d'attention :
  - **Écart de 6** : il faut au moins 7 compétences avec des questions faciles pour ne pas imposer de questions trop dures aux candidats faibles (C22). Vérifié à l'étape E2 du [plan de simulation](../plan/plan-simulation-famille-1.md).
  - **Écart de 6 et famille 2** : deux positions imposées doivent alors être espacées d'au moins 7 (C12). Les positions [4, 9, 14, 19], espacées de 5, sont à revoir si on garde 6 en famille 2.

## 4. Scénarios

- Un scénario = un paramétrage, simulé sur tous les θ réels de la grille (version 23 : 25 θ, de −4 à 8, pas de 0,5).
- L'exécution (étapes, volume, enregistrement) est dans le [plan de simulation](../plan/plan-simulation-famille-1.md).

| Id | Départ | `variationPercent` | Ce qu'on cherche à voir |
|---|---|---|---|
| F1-S1 | −3 | 0,5 | **Référence** : paramétrage actuel, prioritaire dans la règle de choix (section 6) |
| F1-S2 | −3 | 0 | Effet du capage seul, au départ actuel |
| F1-S3 | −6 | 0,5 | Départ bas : candidats faibles mieux estimés ? candidats forts moins bien ? |
| F1-S4 | −6 | 0 | Départ bas, sans capage : le capage freine-t-il la remontée des bons candidats ? |
| F1-S5 | 0 | 0,5 | Départ au centre de l'échelle |
| F1-S6 | 0 | 0 | Départ au centre, sans capage |
| F1-S7 | 3 | 0,5 | Départ haut : les candidats faibles sont-ils encore bien estimés après 20 questions ? |
| F1-S8 | 3 | 0 | Départ haut, sans capage |
| F1-S9 | 6 | 0,5 | Départ très haut : jusqu'où le départ pèse-t-il encore (H1.4) ? |
| F1-S10 | 6 | 0 | Départ très haut, sans capage |

- **Lectures croisées :**
  - S1 à S10 deux à deux (même départ) : effet du capage ;
  - S1, S3, S5, S7, S9 (et de même pour les paramétrages pairs) : effet du départ (H1.4).

## 5. Indicateurs

Retenus le 2026-11-30. Tous calculés pour chaque θ réel et chaque paramétrage, sur θ̂ à la fin du test (sauf I5, calculé sur les 10 premières questions).

- **I1. Biais** : moyenne de (θ̂ − θ), avec son intervalle de confiance à 95 %.
- **I2. Erreur** : % des passations avec |θ̂ − θ| < 1.
  - En complément : écart-type de θ̂ et EQM (= biais² + variance), pour savoir d'où vient l'erreur.
- **I3. Calibration de `errorRate`** : % des passations où θ réel est dans θ̂ ± 1,96 × `errorRate`.
  - En complément : rapport entre l'`errorRate` moyen et l'écart-type observé de θ̂ (idéal : 1).
  - Sert à régler `earlyStopConfidence` en famille 3.
- **I4. Effet du départ** : écart maximal, entre les 5 capacités de départ, des θ̂ moyens (à θ et `variationPercent` donnés), sur les passations appariées (mêmes candidats à chaque départ), avec l'IC à 95 % de la différence appariée entre les départs extrêmes.
- **I5. Pente sur les 10 premières questions** (H1.5, défini le 2026-11-30) :
  - pente à la question t : Δₜ = |θ̂ₜ − θ̂ₜ₋₁|, avec θ̂₀ = capacité de départ ;
  - I5 = moyenne des Δₜ pour t de 1 à 10, puis moyenne sur les passations de la cellule ;
  - coefficient c : **0,5** (décidé par l'utilisateur le 2026-12-01, à la place de 0,4) ; H1.5 réussie si la **borne haute de l'IC à 95 %** de I5 est < 0,5 (section 6).
  - **Pourquoi une zone** : I5 ≥ |θ̂₁₀ − départ| / 10 (inégalité triangulaire) ; si θ̂ a rejoint θ, I5 ≥ |θ − départ| / 10. Loin du départ, H1.5 est intenable par construction.
  - **Zone de test de H1.5** (décidée le 2026-12-01) : H1.5 n'est jugée que sur les cellules où **|θ − départ| < 5** ; ailleurs, I5 est calculé et tracé, sans verdict.
    - Zone stricte : à un écart de 5 pile, I5 ≥ 0,5 forcément, donc échec certain avec c = 0,5.
    - Par départ, grille de la version 23 (θ de −4 à 8) : −6 → θ de −4 à −1,5 (6 θ) ; −3 → −4 à 1,5 (12) ; 0 → −4 à 4,5 (18) ; 3 → −1,5 à 7,5 (19) ; 6 → 1,5 à 8 (14).
    - Soit 69 cellules par valeur de `variationPercent`, 138 sur 250 (sur l'ancienne grille de −7 à 7 : 79, soit 158 sur 290).
    - **Aucune simulation de plus** (C1) : la zone est un filtre de l'analyse sur les passations existantes.
  - Sans simulation de plus : la capacité est enregistrée après chaque réponse.
  - À lire avec I1 : avec le capage, la pente peut être faible parce que θ̂ est freiné, pas parce qu'il est stable.
- Écartés : borne théorique de la banque, précision pondérée par la population (plus tard, comme repères) ; classement en niveaux (affichage non défini, C18).

## 6. Critères d'acceptation

Seuils validés par l'utilisateur le 2026-11-30, pour chaque θ de la grille ; depuis le 2026-12-03, un paramétrage est jugé sur sa **bande de validité** (ci-dessous), pas sur toute la grille.

| Hypothèse | Critère | Seuil | Validation |
|---|---|---|---|
| H1.1 | \|biais\| | ≤ 0,25 pour chaque θ | Statistique : intervalle de confiance à 95 % du biais inclus dans [−0,25 ; 0,25] (test d'équivalence) |
| H1.2 | % avec \|θ̂ − θ\| < 1 | ≥ 80 % pour chaque θ | Statistique : borne basse unilatérale à 95 % (Clopper-Pearson) ≥ 80 % |
| H1.3 | Couverture de θ̂ ± 1,96 × `errorRate` | entre 90 % et 98 % pour chaque θ | Statistique : intervalle de confiance à 95 % de la couverture pas entièrement hors de [90 % ; 98 %] (décidé le 2026-12-03) |
| H1.4 | Écart des θ̂ moyens entre départs, sur les passations appariées | ≤ 0,25 pour chaque θ | Lecture des courbes, avec l'IC à 95 % de la différence appariée entre départs extrêmes ; signalée si l'écart dépasse 0,25 sur un θ de la bande de validité ; informative |
| H1.5 | Pente moyenne sur les questions 1 à 10 (I5) | < 0,5 pour chaque cellule où \|θ − départ\| < 5 (décidé le 2026-12-01) | Statistique : borne haute de l'IC à 95 % de I5 < c |

- **Bande de validité** d'un paramétrage (décidé le 2026-12-03) : plus grand intervalle de θ autour de 0 où H1.1 à H1.3 passent ; les échecs au bord de la banque sont une limite de la banque, hors verdict.
  - **H1.5 est informative** (décidé le 2026-12-01) : jugée sur la zone \|θ − départ\| < 5 et rapportée, mais hors de cette règle et du choix du paramétrage.
- **Paramétrage retenu** (décidé le 2026-12-03) : la plus grande bande de validité ; à égalité, l'actuel (F1-S1 : départ −3, `variationPercent` 0,5) s'il en fait partie, sinon la plus petite erreur moyenne.
  - Sert de base aux familles 2 et 3.
- **À anticiper** (C4 bis) :
  - aux extrêmes de la grille, l'a priori recentré (C14) et le manque de questions très faciles ou très dures rendent probable l'échec de H1.1 et H1.2 (observé le 2026-12-02 pour θ ≤ −4,5 et θ ≥ 5,5) ;
  - dans ce cas, les résultats donneront la **plage de θ où les seuils sont tenus** (bande de validité) ; c'est cette plage qu'on reportera ;
  - avec 25 θ testés, quelques échecs isolés peuvent être dus au hasard : on regardera la forme des courbes avant de conclure.

## 7. Résultats

_À remplir après les simulations_, en citant l'UUID de l'analyse finale et ceux des lancements de simulation qu'elle a lus.

## 8. Questions ouvertes

- **Banque** : y a-t-il des questions faciles dans au moins 7 compétences (écart de 6, C22) ? Réponse à l'étape E2 ; sinon, revoir l'écart avant de simuler.
- ~~**Si aucun paramétrage n'est acceptable** sur −7 à 7~~ : tranché le 2026-12-03, bande de validité (section 6).
- ~~**Version du référentiel** à simuler~~ : version 23 (décidé le 2026-12-02).

---

## Changelog

- **2026-12-09** : grille tirée de la banque (version 23 : θ de −4 à 8, 25 θ, 250 cellules ; zone de H1.5 : 138 cellules) ; réutilisation des passations déjà simulées ; I4 et H1.4 par différences appariées ; H1.5 jugée sur la borne haute de l'IC (comme en section 6) ; statut et version mis à jour.
- **2026-12-03** : H1.3 en échec seulement si l'IC est entièrement hors de la bande ; bande de validité par paramétrage, bord de la banque hors verdict ; nouvelle règle de choix.
- **2026-12-01** : H1.5 informative (décision de l'utilisateur) : hors de la règle d'acceptation et du choix du paramétrage.
- **2026-12-01** : c passe à 0,5 ; H1.5 jugée seulement sur la zone |θ − départ| < 5 (158 cellules sur 290), sans simulation de plus.
- **2026-12-01** : c = 0,4 pour H1.5 (décision de l'utilisateur) ; conséquence calculée : H1.5 tenable seulement pour |θ − départ| < 4 ; place de H1.5 toujours à décider.
- **2026-12-01** : les résultats citeront l'UUID de l'analyse finale et des lancements de simulation.
- **2026-12-01** : règle de choix confirmée (combinaison complète) ; retirée des questions ouvertes.
- **2026-11-30** : graine indépendante du plan de simulation : familles 1 et 2 appariées.
- **2026-11-30** : I7 supprimé (mal formulé) ; la vitesse d'évolution de θ̂ est couverte par H1.5 (I5).
- **2026-11-30** : ajout de H1.5 (pente moyenne de θ̂ sur les 10 premières questions < c, c à définir) et de l'indicateur I5, avec une réserve ; I7 utilise désormais ε = c (ε = 0,1 abandonné).
- **2026-11-30** : relecture et mise à jour : section 4 remplie (10 scénarios F1-S1 à F1-S10) ; statut, outil et section 3 alignés sur le script et le fichier de plan de simulation ; total de passations avec la simulation en deux temps ; appariement des paramétrages par la graine (C4) ; section 8 remplie.
- **2026-11-30** : règle de choix du paramétrage retenu ; script exécuté sur la review app, version du référentiel en paramètre.
- **2026-11-30** : N = 500 et ε = 0,1 validés.
- **2026-11-30** : I7 redéfini : nombre de questions avant le début de l'asymptote de θ̂ (ε = 0,1 proposé) ; liens vers les plans de simulation, d'analyse et de code.
- **2026-11-30** : question, hypothèses H1.1 à H1.4, indicateurs I1 à I4 et I7, seuils validés (biais ≤ 0,25 ; ≥ 80 % à ±1 ; couverture 90–98 % ; écart entre départs ≤ 0,25), sur θ de −7 à 7 ; N = 500 proposé.
- **2026-11-30** : paramètres validés (section 3) : longueur 20, écart de 6 entre compétences, capacité de départ −6 à 6 et `variationPercent` 0,5 ou 0 variés, soit 10 combinaisons sur une seule version.
- **2026-11-29** : création du squelette.
