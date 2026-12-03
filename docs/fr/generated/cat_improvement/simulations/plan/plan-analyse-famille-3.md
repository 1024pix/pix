# Plan d'analyse : famille 3 (arrêt anticipé, R4)

Statut : **rédigé ; décisions validées le 2026-12-01**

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

- **Fidélité** : sur quelques passations, simuler avec R4 **activée** (une configuration) et vérifier que l'arrêt observé est celui calculé a posteriori.
- **θ_seuil** : réussite moyenne, à θ_seuil, des 10 % de questions les plus faciles (difficulté calibrée) = 15 % (à 0,001 près) ; nombre de questions retenues et difficulté maximale parmi elles.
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
- **Tests multiples** : 48 configurations testées sur la série de réglage ; la configuration retenue est **vérifiée une seule fois** sur la série de validation (H3.3) : pas de correction nécessaire.

## 5. Règles de décision

- **Réglage** : configurations qui passent H3.1 et H3.2 sur la série de réglage.
- **Choix** (décidé le 2026-12-01) : celle qui épargne le plus d'échecs à θ₋ (I3) ; à égalité, celle qui a le moins de faux arrêts à θ₊.
- **Validation (H3.3)** : la configuration retenue passe H3.1 et H3.2 sur la série de validation.
  - Si elle échoue : pas de second choix sur la série de validation (elle serait alors utilisée pour choisir) ; le résultat est rapporté tel quel.
- **Aucune configuration au réglage** : R4 n'est pas recommandée en l'état.
- **Plusieurs profils** : une décision par profil, tant que la question « une configuration par profil ou une seule » n'est pas tranchée.

## 6. Livrables

- **Analyse de réglage** (`analyses/<analysisId>/`) :
  - `resultats.json` : une entrée par configuration (I1 à I4, réussite de H3.1 et H3.2), configuration retenue ;
  - `rapport.html` : courbes d'arrêt selon θ (une par configuration, filtre par k, n_min, 1 − α) ; carte des 48 configurations (faux arrêts en abscisse, arrêts utiles en ordonnée, seuils dessinés) ; I3 et I4.
- **Analyse de validation** (`analyses/<analysisId>/`) : `resultats.json` et `rapport.html` pour la configuration retenue ; le manifeste cite l'analyse de réglage.
- **Synthèse** dans la section 8 de la fiche de la famille 3, avec les UUID.

## 7. Points d'interprétation

- **Échecs imposés** : un échec à une position imposée (4, 9, 14, 19) peut compléter une série ; détail des arrêts dont la série contient une position imposée.
- **Confiance non calibrée** : l'a priori recentré (C14) rend `errorRate` trop optimiste ; 1 − α est donc un réglage, pas une probabilité réelle (voir H1.3 de la famille 1).
- **Monotonie** : le taux d'arrêt doit décroître avec θ ; une courbe non monotone signale un problème (banque, positions imposées).

---

## Changelog

- **2026-12-01** : **correction** : contrôle de θ_seuil sur les 10 % de questions les plus faciles (difficulté calibrée), sans le niveau des acquis.
- **2026-12-01** : création.
