# Plan d'analyse : famille 2 (acquis à des positions imposées)

Statut : **rédigé**

- **But :** dire, pour chaque profil cible et chaque θ réel, si les positions imposées sont servies par le profil, et si elles dégradent l'estimation par rapport à la [famille 1](../scenario/famille-1-estimation-capacite.md).
- **Données :** les passations du [plan de simulation](plan-simulation-famille-2.md), et celles de la famille 1 pour le paramétrage retenu.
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
  - eᵢ = θ̂ᵢ − θ (famille 2) ; e'ᵢ = θ̂'ᵢ − θ (famille 1, même θ, même numéro de passation, paramétrage retenu) ;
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
| **I3. Calibration** | % des \|eᵢ\| ≤ 1,96 × `errorRate` | IC à 95 % (Clopper-Pearson) | H2.3 réussie si IC ⊂ [90 % ; 98 %] |
| **I4. Acquis du profil vus** | Nombre d'acquis distincts de S_P vus dans la passation : moyenne, quantiles 10 % et 90 % | — | Descriptif |
| **I5. Retours à toutes les questions** | Nombre de positions imposées non servies, par cause | — | Descriptif |

- **I1 et I5 mesurent le même événement** : une position n'est pas servie seulement quand aucune question du profil ne restait (la règle filtre sinon). I5 ajoute la **cause**, reconstituée à partir de la banque (`banque.json`) et de l'historique de la passation :
  - **écart** : toutes les compétences du profil figurent dans les 6 dernières réponses ;
  - **acquis épuisés** : tous les acquis du profil qui ont des questions ont déjà été vus (règle des acquis non répondus) ;
  - **autre** : à examiner au cas par cas.
- **Compléments descriptifs** :
  - biais et % à ±1 de la famille 2, à côté des mêmes indicateurs de la famille 1 (paramétrage retenu) ;
  - difficulté moyenne des questions posées aux positions imposées, comparée à θ : montre si le profil impose des questions trop dures ou trop faciles.

## 4. Règles de décision

- **Cellule réussie** : H2.1, H2.2 et H2.3 réussies.
- **Profil acceptable** : toutes ses cellules réussies, de θ = −7 à 7.
- **Sinon**, pour chaque profil :
  - **plage tenue** : le plus grand intervalle de θ contenant 0 où toutes les cellules réussissent ;
  - **critère limitant** : H2.1, H2.2 ou H2.3, selon le θ ;
  - pour H2.1 : positions et causes des échecs (I1 par position, I5).
- Chaque profil est jugé séparément ; pas de choix entre profils.

## 5. Analyse intermédiaire

Après le temps 1 (N = 200).

- **Cellule indécise** : l'IC de d̄ contient 0,1, ou l'IC de la couverture contient 90 % ou 98 %.
  - H2.1 ne rend jamais une cellule indécise : une position non servie est un échec constaté.
- **Sorties**, déposées sur le bucket :
  - les cellules de la famille 2 à compléter ;
  - les cellules de la famille 1 (paramétrage retenu, même θ) à compléter pour garder l'appariement, si elles sont restées à 200.

## 6. Livrables

- **Résultats en JSON** (`analyses/<analysisId>/resultats.json`, rangés sous l'UUID de l'analyse finale), déposés sur le bucket :
  - une entrée par cellule : I1 (global et par position), d̄ et son IC, couverture et son IC, I4, I5 par cause, réussite par hypothèse ;
  - une entrée par profil : acceptable ou non, plage tenue, critère limitant.
- **Courbes interactives** (`analyses/<analysisId>/rapport.html`), construites à partir de ce JSON, θ en abscisse, un filtre par profil :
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
- **Famille 1 non acceptable** : si le paramétrage retenu en famille 1 ne tient les seuils que sur une plage de θ, les résultats de la famille 2 se lisent sur cette même plage.

## 8. Questions ouvertes

- **Forme du profil** : sans effet sur l'analyse, tant que les acquis résolus S_P sont enregistrés dans le plan déposé.

---

## Changelog

- **2026-12-02** : « seau » remplacé par « bucket ».
- **2026-12-01** : livrables rangés sous l'UUID de l'analyse ; références de la famille 1 désignées par UUID (voir le plan de code).
- **2026-11-30** : création.
