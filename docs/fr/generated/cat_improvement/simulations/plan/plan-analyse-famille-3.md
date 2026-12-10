# Plan d'analyse : famille 3 (arrêt anticipé, R4)

Statut : **rédigé ; décisions validées le 2026-12-01 ; codé le 2026-12-11**

- **But :** pour chaque configuration de R4, mesurer les faux arrêts et les arrêts utiles, choisir une configuration sur la série de réglage, et la vérifier sur la série de validation.
- **Données :** passations de la famille 2 (grille de θ) et passations aux points au seuil du [plan de simulation](plan-simulation-famille-3.md).
- Tout ce qui n'est pas précisé ici reprend le [plan d'analyse de la famille 1](plan-analyse-famille-1.md).

Documents liés :

- [Plan de simulation](plan-simulation-famille-3.md)
- [Plan de code](plan-code-famille-3.md)
- [Fiche de la famille 3](../scenario/famille-3-arret-anticipe.md)

## Sommaire

1. [Notations](#1-notations)
2. [Application de R4 a posteriori](#2-application-de-r4-a-posteriori)
3. [Contrôles préalables](#3-contrôles-préalables)
4. [Indicateurs et tests](#4-indicateurs-et-tests)
5. [Règles de décision](#5-règles-de-décision)
6. [Livrables](#6-livrables)
7. [Points d'interprétation](#7-points-dinterprétation)

---

## 1. Notations

- **Configuration** r = (k, n_min, 1 − α), θ_seuil fixe : 48 configurations.
- Pour la passation i : réponses r₁…r₂₀, capacité θ̂ₜ et `errorRate` sₜ après la réponse t.
- **Pas d'arrêt** Tᵢ(r) : premier t < 20 où R4 est vraie ; aucun si R4 n'est jamais vraie avant la 20e réponse.
- **θ₋** = θ_seuil − 1 ; **θ₊** = θ_seuil + 1.

## 2. Application de R4 a posteriori

- Pour t de n_min à 19 : R4 est vraie si les k dernières réponses (jusqu'à t) sont des échecs **et** P(θ < θ_seuil) ≥ 1 − α, avec la loi normale de moyenne θ̂ₜ et d'écart-type sₜ.
- Calcul fait avec **les fonctions de `early-stop.js`** (`shouldStopEarly`), pas une réécriture : même code qu'en production.
- θ̂ₜ et sₜ enregistrés après la réponse t sont exactement ce que l'algorithme calcule avant de choisir la question t + 1 : l'arrêt à t est fidèle.
- Un arrêt à t = 20 ne fait rien gagner : non compté.

## 3. Contrôles préalables

- **Fidélité** : vérifiée par un test (2026-12-11), pas à chaque analyse : des passations simulées avec R4 **activée** s'arrêtent au pas calculé a posteriori sur les mêmes passations simulées sans R4 (même graine).
- **θ_seuil** : réussite moyenne, à θ_seuil, des 10 % de questions les plus faciles (difficulté calibrée) = 15 % (à 0,001 près) ; nombre de questions retenues et difficulté maximale parmi elles ; même valeur que celle enregistrée par la série de réglage (2026-12-11).
- **Séries disjointes** : aucun numéro de passation commun entre réglage (0–1 999) et validation (2 000–3 999).

## 4. Indicateurs et tests

| Indicateur | Calcul | Intervalle | Test |
|---|---|---|---|
| **I1. Faux arrêts** | % des passations à θ₊ avec un arrêt | Borne haute unilatérale à 95 % (Clopper-Pearson) | H3.1 réussie si borne ≤ 1 % |
| **I2. Arrêts utiles** | % des passations à θ₋ avec un arrêt | Borne basse unilatérale à 95 % (Clopper-Pearson) | H3.2 réussie si borne ≥ 80 % |
| **I3. Gain** | À θ₋ : nombre moyen de réponses fausses après l'arrêt (échecs épargnés) ; nombre moyen de questions économisées (20 − T) | IC à 95 % | Descriptif ; sert au choix |
| **I4. Perte d'information** | Pour les passations arrêtées : θ̂_T − θ̂₂₀ | Moyenne, quantiles | Descriptif |
| **Courbe d'arrêt** | % d'arrêts selon θ (grille de la famille 2 et points au seuil) | — | Descriptif |

- **Repères avec 2 000 passations** : H3.1 passe avec au plus 12 faux arrêts ; H3.2 demande au moins 1 630 arrêts.
- **Tests multiples** : pour chaque départ, 48 configurations testées sur la série de réglage ; la configuration retenue du départ est **vérifiée une seule fois** sur la série de validation (H3.3) : pas de correction nécessaire, chaque départ ayant sa propre décision.

## 5. Règles de décision

- **Par départ** (décidé le 2026-12-11) : chaque départ de la famille 2 (−3, 0, 3) est jugé sur ses seules passations, et a sa propre configuration retenue et sa propre validation.
- **Réglage** : configurations qui passent H3.1 et H3.2 sur la série de réglage.
- **Choix** (décidé le 2026-12-01) : celle qui épargne le plus d'échecs à θ₋ (I3) ; à égalité, celle qui a le moins de faux arrêts à θ₊.
- **Validation (H3.3)** : la configuration retenue d'un départ passe H3.1 et H3.2 sur la série de validation de ce départ ; un départ sans configuration retenue n'est pas validé.
  - Si elle échoue : pas de second choix sur la série de validation (elle serait alors utilisée pour choisir) ; le résultat est rapporté tel quel.
- **Aucune configuration au réglage** pour un départ : R4 n'est pas recommandée en l'état pour ce départ ; la validation n'a lieu que si au moins un départ a une configuration retenue.
- **Plusieurs profils** : sans objet pour l'instant (un seul profil, 2026-12-11).

## 6. Livrables

- **Analyse de réglage** (`analyses/<analysisId>/`) :
  - `resultats.json` : un bloc par départ (`settings`) : une entrée par configuration (I1 à I4, réussite de H3.1 et H3.2), configuration retenue ;
  - `rapport.html` : décision par départ ; valeurs retenues de chaque départ parmi les paramètres à estimer ; tableaux et graphiques groupés par départ ; courbes d'arrêt selon θ (une par configuration, la configuration retenue en évidence, sans filtre) ; carte des 48 configurations (faux arrêts en abscisse, arrêts utiles en ordonnée, seuils dessinés) ; tableau avec I3, I4 et la décroissance de chaque courbe ;
    - résumé : paramètres fixes et paramètres de la simulation qui varient, puis **paramètres à estimer** (k, n_min, 1 − α : rôle et valeurs testées ; θ_seuil calculé, pas estimé) ;
    - couleurs : configuration retenue en vert, celles qui réussissent H3.1 et H3.2 en bleu, les autres en gris ; légendes et axes avec leur unité ;
    - **ce qui manque pour conclure** (départ sans configuration retenue, ou validation échouée) : configurations dont les taux observés tiennent les seuils mais pas les bornes à 95 %, critère non tenu, taux et bornes, passations par θ nécessaires si les taux se maintiennent (par pas de 100, au plus 50 000) ; aussi dans un bandeau en haut de page (pour chaque départ sans configuration retenue : la plus proche et ses passations, ou « plus de passations n'y changeraient rien »), dans la phrase de décision et dans `resultats.json` (`undecidedConfigurations`) ;
    - repères de H3.1 et H3.2 (faux arrêts au plus, arrêts au moins) calculés pour le nombre réel de passations ;
    - tableaux : configuration retenue en tête et mise en évidence ; **matrice de confusion** (un arrêt = positif ; VP et FN à θ_seuil − δ, FP et VN à θ_seuil + δ, θ_seuil exclu), sensibilité, spécificité, précision (dépend de la part de candidats faibles, ici celle des deux séries) ; I4 nommé « différence avec θ̂ du test complet ».
- **Analyse de validation** (`analyses/<analysisId>/`) : `resultats.json` et `rapport.html` pour la configuration retenue de chaque départ ; le manifeste cite l'analyse de réglage.
- **Synthèse** dans la section 8 de la fiche de la famille 3, avec les UUID.

## 7. Points d'interprétation

- **Échecs imposés** : un échec à une position imposée (4, 9, 14, 19) peut compléter une série ; détail des arrêts dont la série contient une position imposée.
- **Confiance non calibrée** : l'a priori recentré (C14) rend `errorRate` trop optimiste ; 1 − α est donc un réglage, pas une probabilité réelle (voir H1.3 de la famille 1).
- **Monotonie** : le taux d'arrêt doit décroître avec θ ; une courbe non monotone signale un problème (banque, positions imposées).

---

## Changelog

- **2026-12-12** : rapport : bandeau et section « Ce qui manque pour conclure » (configurations indécises faute de passations, passations nécessaires) ; repères de H3.1 et H3.2 selon le nombre réel de passations.
- **2026-12-11** : analyse et choix **par départ** (décidé le 2026-12-11) : la famille 2 tourne sur les départs −3, 0 et 3 ; pour chacun, les 48 configurations sont jugées sur ses seules passations, une configuration est retenue, puis validée sur ses passations neuves.
- **2026-12-11** : page : paramètres de la simulation et paramètres à estimer en tête du résumé ; couleurs (retenue en vert) ; matrice de confusion, sensibilité, spécificité et précision dans les tableaux ; I4 renommé « différence avec θ̂ du test complet » ; configuration de la simulation enregistrée dans `resultats.json`.
- **2026-12-11** : relecture après le code : statut « codée », noms des fonctions réelles, `--tuningAnalysisId`, étape E0 retirée, fidélité vérifiée par un test, page sans filtre (configuration retenue en évidence).
- **2026-12-11** : décisions de lancement : base = passations de la famille 2 (paramétrage actuel, `profil-1`, grille −4 à 8) ; enchaînement par la campagne ; θ_seuil calculé à partir de `banque.json` (au lancement de la série de réglage pour placer les points au seuil, puis recalculé et vérifié par l'analyse de réglage) ; un seul profil, la question « une configuration par profil » ne se pose plus.
- **2026-12-01** : **correction** : contrôle de θ_seuil sur les 10 % de questions les plus faciles (difficulté calibrée), sans le niveau des acquis.
- **2026-12-01** : création.
