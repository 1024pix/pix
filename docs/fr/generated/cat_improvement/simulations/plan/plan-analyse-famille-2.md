# Plan d'analyse : famille 2 (acquis à des positions imposées)

Statut : **rédigé**

- **But :** dire, pour chaque profil cible et chaque θ réel, si les positions imposées sont servies par le profil, et si elles dégradent l'estimation par rapport à la [famille 1](../scenario/famille-1-estimation-capacite.md).
- **Données :** les passations du [plan de simulation](plan-simulation-famille-2.md), et celles de la famille 1 pour les mêmes paramétrages (départs −3, 0, 3, `variationPercent` 0,5 ; décidé le 2026-12-11, au lieu du seul paramétrage actuel).
- Tout ce qui n'est pas précisé ici reprend le [plan d'analyse de la famille 1](plan-analyse-famille-1.md).

Documents liés :

- [Plan de simulation](plan-simulation-famille-2.md)
- [Plan de code](plan-code-famille-2.md)
- [Fiche de la famille 2](../scenario/famille-2-acquis-positions-imposees.md)

## Sommaire

1. [Notations](#1-notations)
2. [Contrôles préalables](#2-contrôles-préalables)
3. [Indicateurs et tests](#3-indicateurs-et-tests)
4. [Règles de décision](#4-règles-de-décision)
5. [Analyse intermédiaire](#5-analyse-intermédiaire)
6. [Livrables](#6-livrables)
7. [Points d'interprétation](#7-points-dinterprétation)
8. [Questions ouvertes](#8-questions-ouvertes)

---

## 1. Notations

- **Cellule** c = (profil P, θ réel).
- **Positions imposées** : K = {4, 9, 14, 19}.
- **Acquis du profil** : S_P (acquis résolus à partir du profil fourni, enregistrés dans le plan déposé sur le bucket).
- Pour la passation i de la cellule c :
  - eᵢ = θ̂ᵢ − θ (famille 2) ; e'ᵢ = θ̂'ᵢ − θ (famille 1, même θ, même numéro de passation, même paramétrage) ;
  - dᵢ = \|eᵢ\| − \|e'ᵢ\| : coût de la passation, appariée ;
  - servᵢ,ₖ = 1 si l'acquis de la k-ième question est dans S_P, pour k ∈ K.

## 2. Contrôles préalables

- **Ceux de la famille 1** : longueur, règle d'écart, rejeu.
- **Profil** (étape E2) : nombre d'acquis de S_P avec au moins une question calibrée ; difficultés de leurs questions ; compétences couvertes.
- **Appariement** : chaque passation de la famille 2 a sa passation de la famille 1 (même θ, même numéro) ; nombre de passations sans correspondance (attendu : 0).
- **Même graine** : la graine enregistrée des deux passations appariées est identique.

## 3. Indicateurs et tests

| Indicateur | Calcul, par cellule | Intervalle | Test |
|---|---|---|---|
| **I1. Positions servies** | % des (passation, position) avec servᵢ,ₖ = 1 ; détail par position k | — | H2.1 réussie si **100 %** : aucune position non servie |
| **I2. Coût sur la précision** | d̄ = moyenne des dᵢ | IC à 95 % (Student, données appariées) | H2.2 (non-infériorité) réussie si borne haute < **0,1** |
| **I3. Calibration** | % des \|eᵢ\| ≤ 1,96 × `errorRate` | IC à 95 % (Clopper-Pearson) | H2.3 réussie si l'IC chevauche [90 % ; 98 %] (règle de H1.3 du 2026-12-03) |
| **I4. Acquis du profil vus** | Nombre d'acquis distincts de S_P vus dans la passation : médiane, moyenne, quantiles 10 % et 90 % | — | Descriptif |
| **I5. Retours à toutes les questions** | Nombre de positions imposées non servies, par cause | — | Descriptif |

- **I1 et I5 mesurent le même événement** : une position n'est pas servie seulement quand aucune question du profil ne restait (la règle filtre sinon). I5 ajoute la **cause**, reconstituée à partir de la banque (`banque.json`) et de l'historique de la passation :
  - **écart** : toutes les compétences du profil figurent dans les 6 dernières réponses ;
  - **acquis épuisés** : tous les acquis du profil qui ont des questions ont déjà été vus (règle des acquis non répondus) ;
  - **autre** : à examiner au cas par cas.
- **Compléments descriptifs** :
  - biais, % à ±1 et couverture de la famille 2, à côté des mêmes indicateurs de la famille 1 (paramétrage actuel), calculés sur les seules passations appariées ;
  - difficulté moyenne des questions posées aux positions imposées, comparée à θ : montre si le profil impose des questions trop dures ou trop faciles.

## 4. Règles de décision

- **Cellule réussie** : H2.1, H2.2 et H2.3 réussies.
- **Profil acceptable**, jugé pour chaque départ (décidé le 2026-12-11) : toutes ses cellules de ce départ réussies **sur la bande de validité de la famille 1** pour le même paramétrage (`heldRange` de son analyse finale) ; sans bande en famille 1, pas acceptable.
  - Hors de cette bande, la référence elle-même ne tient pas ses seuils : les échecs y sont listés (« hors bande »), sans effet sur le verdict, comme le bord de la banque en famille 1.
  - Remplace « toutes ses cellules réussies sur toute la grille (θ de −4 à 8) ».
- **Sinon**, pour chaque profil :
  - **plage tenue** : le plus grand intervalle de θ contenant 0 où toutes les cellules réussissent ;
  - **critère limitant** : H2.1, H2.2 ou H2.3, selon le θ ;
  - pour H2.1 : positions et causes des échecs (I1 par position, I5).
- Chaque profil est jugé séparément ; pas de choix entre profils.

## 5. Analyse intermédiaire

Après le temps 1 (N = 200).

- **Cellule indécise** : l'IC de d̄ contient strictement 0,1 (seule H2.2).
  - H2.1 ne rend jamais une cellule indécise : une position non servie est un échec constaté.
  - H2.3 non plus, comme H1.3 depuis la règle du chevauchement (2026-12-03).
  - Une cellule déjà en échec sur H2.1 n'est jamais indécise : elle est conclue, le coût H2.2 reste mesuré sur 200 passations (décidé le 2026-12-10, C1).
- **Passations pour conclure** (2026-12-12) : pour une cellule indécise, nombre de paires où l'IC de d̄ ne contiendrait plus 0,1, estimé sur les résultats obtenus (même coût moyen, même dispersion, demi-largeur en 1/√n) ; par pas de 100, « hors de portée » au-delà de 50 000 ; dans `resultats.json` (`passationsToDecide`) et dans le rapport (bandeau sous la décision, colonne des cellules en échec).
- **Sorties**, déposées sur le bucket :
  - les cellules de la famille 2 à compléter ;
  - les cellules de la famille 1 (même paramétrage, même θ) à compléter pour garder l'appariement, si elles sont restées à 200.

## 6. Livrables

- **Résultats en JSON** (`analyses/<analysisId>/resultats.json`, rangés sous l'UUID de l'analyse finale), déposés sur le bucket :
  - une entrée par cellule : I1 (global et par position), d̄ et son IC, couverture et son IC, I4, I5 par cause, réussite par hypothèse ;
  - une entrée par profil : acceptable ou non, plage tenue, critère limitant.
- **Page des résultats** (`analyses/<analysisId>/rapport.html`), organisée comme celle de la famille 1 (2026-12-11) : onglets Résumé (paramètres fixes et paramètres qui varient, ce qui a été fait, décision détaillée par profil, comment lire, hypothèses, indicateurs ; bandeau si l'analyse a été calculée avec d'anciennes règles), Synthèse et contrôles (profils, cellules en échec, appariement), Cellules, Graphiques ; chaque graphique a ses clés de lecture ; θ en abscisse, une couleur par profil :
  - I1 : % de positions servies, une courbe par position ;
  - I2 : d̄ avec son IC, ligne à 0,1 ;
  - I3 : couverture avec son IC, bande 90–98 %, à côté de la famille 1 ;
  - I4 : acquis du profil vus (médiane et quantiles) ;
  - I5 : positions non servies par cause, en barres empilées ;
  - difficulté des questions imposées comparée à θ.
- **Synthèse** dans la section 9 de la fiche de la famille 2.

## 7. Points d'interprétation

- **H2.1 à 100 %** : une seule position non servie fait échouer la cellule. Les causes (I5) disent si le problème vient de l'écart entre compétences (positions espacées de 5 pour un écart de 6) ou du profil lui-même.
- **Coût négatif possible** : d̄ < 0 si les questions imposées améliorent l'estimation (questions bien ciblées) ; la non-infériorité est alors largement acquise.
- **Appariement partiel** : les tirages sont les mêmes que la famille 1, mais les questions divergent à partir de la 4e ; plus le profil est éloigné du niveau du candidat, plus les passations divergent.
- **Plage de la référence** : en famille 1, le paramétrage actuel ne tient les seuils que de θ = −4 à 4,5 ; au-dessus, la banque limite déjà l'estimation.
  - Les résultats de la famille 2 se lisent d'abord sur cette plage ; au-dessus, un échec peut venir de la banque et non des positions imposées.

## 8. Questions ouvertes

- **Forme du profil** : liste d'acquis dans le plan (décidé le 2026-12-10) ; S_P = cette liste.

---

## Changelog

- **2026-12-12** : passations pour conclure de chaque cellule indécise, estimées sur les résultats obtenus, dans `resultats.json` et le rapport.
- **2026-12-11** : grille de paramétrages (décidé le 2026-12-11) : départs −3, 0 et 3, `variationPercent` 0,5, au lieu du seul paramétrage actuel ; une décision par profil et par départ, sur la bande de la famille 1 du même départ.
- **2026-12-11** : graphiques : agrandissement au clic, export PNG et SVG, lisibles en thème sombre ; légendes et axes avec leur unité.
- **2026-12-11** : page des résultats : paramètres du lancement en tête du résumé ; décision détaillée (bande de la famille 1, échecs dans et hors de la bande, hypothèses nommées, plage tenue) ; bandeau des anciennes règles.
- **2026-12-11** : profil jugé sur la bande de validité de la famille 1 pour le même paramétrage (décidé le 2026-12-11) : acceptable si toutes ses cellules y réussissent ; les échecs hors de cette bande sont listés, hors verdict.
- **2026-12-11** : page des résultats organisée comme celle de la famille 1 : onglets (résumé de ce qui a été fait, décision, comment lire, hypothèses, indicateurs ; synthèse et contrôles ; cellules ; graphiques avec clés de lecture), graphiques de taille fixe, sans facette (le graphique I5 ne s'affichait pas).
- **2026-12-10** : cellule déjà en échec sur H2.1 jamais envoyée au temps 2, même si H2.2 y est indécise (décidé le 2026-12-10, principe C1).
- **2026-12-10** : I4 avec la médiane (section 6) ; comparaison descriptive avec la famille 1 sur les passations appariées, couverture comprise.
- **2026-12-10** : H2.3 alignée sur la règle de H1.3 du 2026-12-03 : échec seulement si l'IC de la couverture est entièrement hors de [90 % ; 98 %], et H2.3 ne rend pas une cellule indécise (seule H2.2 le peut).
- **2026-12-10** : référence = famille 1, paramétrage actuel (−3, 0,5) ; grille de θ de la famille 1 (−4 à 8) ; plage de la référence (−4 à 4,5) pour lire les résultats ; S_P = liste d'acquis du plan.
- **2026-12-02** : « seau » remplacé par « bucket ».
- **2026-12-01** : livrables rangés sous l'UUID de l'analyse ; références de la famille 1 désignées par UUID (voir le plan de code).
- **2026-11-30** : création.
