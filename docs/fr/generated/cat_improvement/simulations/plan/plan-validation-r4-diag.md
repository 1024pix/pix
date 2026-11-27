# Plan de validation de la règle R4 en diagnostic

Ce plan définit les simulations, les paramètres et les tests statistiques qui permettent de conclure que la règle d'arrêt anticipé **R4** fonctionne correctement dans le **diagnostic next-gen** (branche `pix-25233-poc-diag-next-gen`).

- Il porte sur **R4 seule**, sans questions imposées du profil cible.
- Les questions imposées (`questionNumberToPickFromSkillList`), seules puis avec R4, font l'objet d'un plan séparé : [plan-validation-questions-imposees.md](./plan-validation-questions-imposees.md).
- Les deux plans **partagent des simulations**. Le socle commun (définitions, tirages appariés, variantes, séries de simulation, principes de minimisation) est décrit ici, au §2 et au §3.
- L'ordre d'exécution recommandé des deux plans est au [§5](#5-ordre-dexécution-des-deux-plans).
- Le cadre et les scénarios sont décrits dans [scenarios-simulation-diag.md](../scenario/scenarios-simulation-diag.md) ; le code dans [plan-code-simulation-r4.md](./plan-code-simulation-r4.md).

## Sommaire

1. [Décisions](#1-décisions)
2. [Définitions](#2-définitions)
3. [Cadre de simulation (socle commun)](#3-cadre-de-simulation-socle-commun)
4. [Validation de R4](#4-validation-de-r4)
5. [Ordre d'exécution des deux plans](#5-ordre-dexécution-des-deux-plans)
6. [Outillage](#6-outillage)
7. [Limites](#7-limites)
8. [Questions ouvertes](#8-questions-ouvertes)
9. [Références](#9-références)

---

## 1. Décisions

| Sujet | Décision |
|---|---|
| Contexte | Diagnostic next-gen |
| Erreur prioritaire | **Arrêter à tort** un candidat qui avait le niveau |
| Vérité de référence | θ réel simulé |
| Données | Simulation uniquement, avec réponses 2PL |
| Écarts au modèle | **Aucun** : ni incidents, ni erreur de calibration, ni réponses au hasard (voir §7) |
| θ_seuil | Calculé par version : capacité où la réussite moyenne **par épreuve** aux épreuves de niveau 1 vaut 15 % |
| Seuil de R4 | `earlyStopCapacityThreshold` = θ_seuil (pas de réglage séparé) |
| Zone d'indifférence | δ = 0,3 × σ, où σ est l'écart-type de la capacité en certification v3 |
| Arrêts à tort | Borne haute unilatérale à 95 % ≤ **1 %** à θ_seuil + δ |
| Efficacité | Borne basse unilatérale à 95 % ≥ **80 %** d'arrêts à θ_seuil − δ |
| Sélection sur le réglage | Arrêts à tort observés ≤ 0,5 % et arrêts observés ≥ 85 % sur **les 4 variantes**, puis la configuration **la plus sûre** |
| Variantes de version | Longueur fixée à **20 questions** ; **une seule configuration de R4 doit passer sur les 4 variantes** |
| Repli | Confiance 0,995, évaluée sans coût mais prise en compte seulement si aucune configuration ne passe |
| Questions imposées | **Hors de ce plan** : désactivées ici (`questionNumberToPickFromSkillList` = `null`), validées dans [plan-validation-questions-imposees.md](./plan-validation-questions-imposees.md) |

---

## 2. Définitions

Ces définitions sont **communes aux deux plans**.

### 2.1 θ_seuil

- C₁ est l'ensemble des épreuves actives et compatibles avec l'algorithme flash de la version, en `fr-fr`, dont l'acquis est de **niveau 1**.
  - Le niveau est porté par l'acquis, la difficulté par l'épreuve : un acquis peut avoir plusieurs épreuves de difficultés différentes.
- p(θ) = (1 / |C₁|) × Σ_{c ∈ C₁} 1 / (1 + exp(−a_c (θ − b_c))), en pondérant **chaque épreuve** de la même façon.
- θ_seuil est la solution de p(θ) = 0,15. Comme p augmente avec θ, cette solution est unique ; on la calcule par dichotomie sur [−9, 9].
- θ_seuil ne dépend que de la version et de la langue : il est **le même pour les 4 variantes** (§3.2), qui partagent la banque.

### 2.2 Zone d'indifférence

- σ est l'écart-type des capacités finales des certifications v3 terminées.
- δ = 0,3 σ. La littérature des tests de classification adaptatifs utilise une demi-largeur de 0,1 à 0,3 sur une échelle où la population est de moyenne 0 et d'écart-type 1 ; on la ramène à l'échelle Pix avec σ.
- θ₊ = θ_seuil + δ : un candidat qui **ne doit pas** être arrêté.
- θ₋ = θ_seuil − δ : un candidat qui **doit** être arrêté.
- Entre θ₋ et θ₊, la règle n'est pas jugée.

### 2.3 Indicateurs

- **Taux d'arrêts à tort** FA(θ₊) : part des passations de candidats à θ₊ arrêtées par R4 **avant la dernière question**.
- **Taux d'arrêt** AR(θ₋) : part des passations de candidats à θ₋ arrêtées par R4 avant la dernière question.
- Un arrêt à la dernière question ne fait rien gagner : il ne compte ni comme arrêt, ni comme arrêt à tort.

### 2.4 Faisabilité

Pour arrêter au moins 80 % des candidats à θ₋ et au plus 1 % de ceux à θ₊, il faut, avec une approximation normale, une erreur de mesure au moment de l'arrêt d'environ :

SE ≤ 2δ / (z₀,₉₉ + z₀,₈₀) = 0,6 σ / 3,17 ≈ **0,19 σ**

C'est une condition nécessaire, pas suffisante. La faisabilité est vérifiée avant toute validation (§5, étape 2).

---

## 3. Cadre de simulation (socle commun)

### 3.1 Candidats

- Réponses tirées selon le modèle 2PL avec les paramètres de la banque : P(réussite) = 1 / (1 + exp(−a (θ − b))).
- **Tirages appariés** : pour chaque candidat simulé, on tire à l'avance un nombre uniforme U_c pour chaque épreuve c de la banque. Il réussit l'épreuve c si U_c < P(réussite).
  - Le même candidat répond donc toujours de la même façon à une même épreuve, quelles que soient la variante, la règle ou la configuration.
  - Les comparaisons entre conditions sont appariées : les écarts viennent des règles, pas du hasard.
- Le choix entre les 5 meilleures épreuves (`defaultProbabilityToPickChallenge`) utilise un générateur à graine fixe, propre à chaque candidat **et à chaque question**.
- Les graines ne dépendent que de la série, du θ réel, du numéro du candidat et du numéro de question. Une condition simulée **plus tard** (par exemple « avec règle des acquis ») reste donc appariée avec celles déjà simulées.

### 3.2 Variantes de version

Paramètres communs :

| Paramètre | Valeur |
|---|---|
| `maximumAssessmentLength` | **20** |
| `challengesBetweenSameCompetence` | 5 |
| `limitToOneQuestionPerTube` | `false` |
| `enablePassageByAllCompetences` | `false` |
| `defaultProbabilityToPickChallenge` | 51 (valeur actuelle, non modifiée) |
| `questionNumberToPickFromSkillList` | `null` dans ce plan ; [4, 9, 14, 19] dans le plan des questions imposées |

4 variantes = 2 × 2 :

| Paramètre | Valeurs |
|---|---|
| `defaultCandidateCapacity` | −6, −3 |
| `variationPercent` | 0 (sans capage), 0,5 |

**Point de vigilance** : θ_seuil est sans doute proche de −6. Avec un départ à −6, R3 est vraie très tôt, même pour un candidat à θ₊, et seule R1 le protège. C'est la variante la plus risquée pour les arrêts à tort.

### 3.3 Configurations de R4

| Paramètre | Valeurs |
|---|---|
| k (`earlyStopConsecutiveFailures`) | 3, 4, 5 |
| n_min (`earlyStopMinimumLength`) | 4, 6, 8, 10 |
| Confiance (`earlyStopConfidence`) | 0,80 ; 0,90 ; 0,95 ; 0,99 |
| Contrôle | à chaque question ; aux questions 6, 8, 10, 12, 14, 16, 18 |
| `earlyStopCapacityThreshold` | θ_seuil |

- 96 configurations, dont 84 distinctes : avec un contrôle aux questions 6, 8, 10, 12, 14, 16, 18, n_min = 4 et n_min = 6 donnent le même résultat.
- **Repli** : confiance 0,995 (24 configurations de plus). Elle est **évaluée a posteriori sur les mêmes passations**, donc sans simulation supplémentaire, mais elle n'est **prise en compte** que si aucune configuration de la grille principale ne passe la sélection (§4.3). Cette règle est fixée à l'avance.

### 3.4 Minimiser les simulations

On ne simule que ce qui ne peut pas être déduit d'une autre simulation. Six principes, tous exacts (pas d'approximation, sauf l'écart assumé de M2 décrit dans le plan des questions imposées) :

| # | Principe | Pourquoi c'est exact | Ce qu'on ne simule plus |
|---|---|---|---|
| M1 | **R4 évaluée a posteriori** | R4 est évaluée avant les règles de sélection et ne change pas les questions posées avant l'arrêt : une passation arrêtée au pas t est identique, jusqu'à t, à la même passation menée à son terme | Une simulation par configuration de R4 : les 96 configurations, le repli à 0,995, et tout futur réglage (k, n_min, confiance, contrôles, `earlyStopCapacityThreshold`) |
| M2 | **Une passation de 20 questions contient celle de 16** (et toute longueur ≤ 20) | Dans la sélection, `maximumAssessmentLength` ne sert qu'à décider si le test est fini (`FlashAssessmentAlgorithm.#hasAnsweredToAllChallenges`). Capacité, `errorRate` et règles n'en dépendent pas. Sans questions imposées, c'est exact. Avec, les positions dépendent de la longueur : voir l'écart assumé dans le plan des questions imposées | Une simulation par longueur : la longueur 16 (ou 12, 18…) s'obtient en tronquant les historiques de 20. La validation reste à 20 questions |
| M3 | **La faisabilité est le début du réglage** | Les candidats sont numérotés et simulés dans l'ordre ; les 200 premiers d'un point forment un échantillon comme un autre | La simulation de faisabilité : on analyse les 200 premiers candidats de la série R à θ₋ et θ₊ |
| M4 | **Une seule série de validation pour les deux plans** | Les historiques ne dépendent pas de la configuration de R4 (M1). Avec les tirages appariés, un même candidat est simulé sans règle des acquis et avec chacun des 3 profils | Une série de validation propre à chaque plan : la condition « sans règle » sert à la validation de R4 et de référence au plan des questions imposées ; les conditions « avec règle » servent aux deux parties de ce plan |
| M5 | **La condition « sans règle » ne dépend pas du profil** | Sans `questionNumberToPickFromSkillList`, les acquis du profil ne sont jamais lus | 2 simulations « sans règle » sur 3 : une seule par variante, partagée par les 3 profils |
| M6 | **Embranchement pour `variationPercent`** (gain de calcul, pas de passations) | Le capage est un **plafond** (`Math.min` / `Math.max` dans `_limitCapacityVariation`), pas un amortissement : tant que la variation brute reste sous l'écart autorisé, la capacité est identique, et donc l'a priori, l'`errorRate` et la question suivante aussi. On simule à 0 (sans capage) puis, à 0,5, on réutilise le début de la passation et on **resimule tout le reste du test** à partir de la première question où \|θ̂ brut − θ̂ précédent\| dépasse l'écart autorisé. À partir de là, tout diverge : l'a priori de la question suivante est recentré sur la capacité plafonnée, l'`errorRate` est calculé autour d'elle (il est donc plus grand, ce qui rend R3 plus difficile à remplir), et les questions suivantes changent. `variationPercent` n'intervient dans aucun autre calcul (`flash.js`, `_computeCapacity` seulement) | Le recalcul des passations à 0,5 où le capage n'intervient pas (§3.5) |

**Ce qui doit être simulé séparément** : chaque capacité de départ (le test diverge dès la 1re question), chaque θ réel, chaque profil quand la règle des acquis est active, et les séries R et V, qui doivent rester indépendantes.

**Garde-fou** : la série V peut être simulée à tout moment, puisque ses historiques ne dépendent d'aucune décision. Mais **l'évaluation de R4** sur la série V (arrêts, arrêts à tort) n'est possible qu'une fois `selection.json` figé (§4.3) ; l'outil refuse de la faire avant. Les analyses de la série V qui n'évaluent pas R4 (capacité estimée, par exemple pour le plan des questions imposées) restent possibles à tout moment.

### 3.5 Le capage n'intervient pas autour du seuil

Mesure faite pour vérifier M6, avec la réimplémentation de `flash.js` vérifiée identique au vrai code (banque synthétique, 1 000 passations de 20 questions par ligne, simulées sans capage). On compte les passations où le capage à 0,5 aurait modifié la capacité :

| Départ | θ réel | Passations où le capage n'intervient jamais | 1re question où il intervient (médiane) |
|---|---|---|---|
| −6 ou −3 | −7, −6, −5, −4 | **100 %** | — |
| −6 ou −3 | −3 | ≈ 100 % | 6 ou 3 (rares cas) |
| −6 ou −3 | −1 | 39 à 40 % | 6 ou 3 |
| −6 ou −3 | 1, 3 | **0 %** | 6 (départ −6) ou 3 (départ −3) |

- **Vers le bas, le capage ne freine pas** : depuis −3, l'écart autorisé est d'au moins 1,5, alors que l'a priori recentré limite déjà chaque pas à environ 0,9. Vers le haut, il intervient dès les premières questions.
- **Conséquence pour la validation de R4** : aux points θ₋ et θ₊, probablement entre −6 et −4, les variantes `variationPercent` = 0 et 0,5 donnent des passations **identiques**. Les 4 variantes se réduisent en pratique à 2 (les 2 capacités de départ), et 4 des 8 tests sont en double.
  - C'est sans danger pour le test d'intersection-union : des tests en double n'augmentent pas le risque d'erreur.
  - Mais il faut l'écrire dans les conclusions : **`variationPercent` n'a pas d'effet sur R4** dans cette zone.
- **Réserve** : mesure sur banque synthétique. Avec M6, la simulation réelle compte d'elle-même les passations où le capage intervient, ce qui confirme ou infirme ce résultat sur la vraie banque.
- Le gain de M6 aux points élevés, utiles au plan des questions imposées, est donné dans ce plan.

### 3.6 Séries de simulation et répartition entre les deux plans

| Série | Condition | Points θ | Passations par point | Total | Simulée pour | Lue par |
|---|---|---|---|---|---|---|
| R | Sans règle des acquis | 13 points de réglage (§4.1) | 1 000 à θ₋ et θ₊, 500 ailleurs | 30 000 | Ce plan | Ce plan |
| V | Sans règle des acquis | θ₋, θ₊ | 2 000 | 16 000 | Ce plan | Ce plan (validation) ; plan des questions imposées (référence « sans ») |
| V | Sans règle des acquis | θ_seuil ; −4 ; −2 ; 0 ; 2 ; 4 | 500 | 12 000 | Plan des questions imposées | Plan des questions imposées |
| V | Avec règle, × 3 profils | θ₋, θ₊ et les 6 points ci-dessus | 2 000 à θ±, 500 ailleurs | 84 000 | Plan des questions imposées | Plan des questions imposées (parties A et B) |

- Totaux sur les 4 variantes. **Ce plan : 46 000 passations.** Plan des questions imposées : 96 000. Ensemble : **142 000**.
- Le candidat n° i d'un point θ de la série V est le même dans toutes les conditions (tirages appariés), même si les conditions sont simulées à des moments différents.

---

## 4. Validation de R4

### 4.1 Simulation de réglage (série R)

- Pour les 4 variantes, et pour θ ∈ θ_seuil + {−3δ ; −2δ ; −δ ; −0,5δ ; 0 ; +0,5δ ; +δ ; +2δ ; +3δ}, plus θ ∈ {θ_seuil + 2 ; θ_seuil + 4 ; 0 ; 3}.
- Nombre de passations : **1 000** à θ₋ et à θ₊ ; **500** aux autres points, qui servent à décrire la règle.
- Sans règle des acquis. Soit 4 × (2 × 1 000 + 11 × 500) = **30 000 passations**, qui servent à la fois au réglage, à la faisabilité (M3) et à l'analyse de sensibilité à la longueur (M2).

### 4.2 Vérification de la monotonie

On ne teste les arrêts à tort qu'à θ₊. Cela suppose que FA(θ) diminue quand θ augmente au-dessus de θ₊.

- On le vérifie sur la série R, pour chaque variante et pour la configuration retenue : FA(θ₊) ≥ FA(θ₊ + δ) ≥ FA(θ₊ + 2δ) ≥ …, aux fluctuations d'échantillonnage près (intervalles à 95 % qui se recouvrent).
- Si ce n'est pas le cas en un point, ce point est **ajouté** aux tests de validation (§4.5), avec la même exigence de 1 %, et simulé dans la série V.

### 4.3 Sélection de la configuration

1. **Éligibles** : configurations dont, sur **chacune des 4 variantes**, FA(θ₊) observé ≤ 0,5 % et AR(θ₋) observé ≥ 85 %.
2. **Choix** : parmi les éligibles, celle dont le plus haut FA(θ₊) sur les 4 variantes est le plus faible (« la plus sûre »).
   - En cas d'égalité : celle dont le plus bas AR(θ₋) sur les 4 variantes est le plus élevé.
3. **Si aucune configuration n'est éligible** : on prend en compte le repli à 0,995, déjà évalué sur les mêmes passations (M1), puis on reprend aux étapes 1 et 2.
4. **Si le repli échoue aussi** : la conclusion est « R4 n'est pas validable avec ces réglages ». On publie alors le front de Pareto (FA contre AR) pour éclairer une décision produit.

La configuration retenue est figée dans `selection.json`. Elle sert aussi à la partie B du plan des questions imposées.

### 4.4 Simulation de validation (série V, condition « sans règle »)

- Nouvelles graines (série « V »), indépendantes de la série R.
- **2 000** passations à θ₋ et 2 000 à θ₊, par variante : **16 000 passations**.
- On applique la seule configuration retenue.

### 4.5 Tests statistiques

Pour chaque variante v :

| Test | Hypothèse nulle | On la rejette si | Avec n = 2 000 |
|---|---|---|---|
| Arrêts à tort | FA_v(θ₊) ≥ 1 % | borne haute de Clopper-Pearson unilatérale à 95 % < 1 % | au plus 12 arrêts à tort |
| Efficacité | AR_v(θ₋) ≤ 80 % | borne basse de Clopper-Pearson unilatérale à 95 % > 80 % | au moins 1 630 arrêts (81,5 %) |

- **R4 est validée si les 8 hypothèses nulles sont toutes rejetées** (2 tests × 4 variantes), plus les éventuels points ajoutés au §4.2.
- **Pas de correction pour tests multiples** : on exige que tous les tests passent, ce qui garde le risque global sous 5 % avec un niveau de 95 % par test (test d'intersection-union, Berger 1982).
- **Puissance** (calculée exactement avec la loi binomiale) :

| Vrai FA | Puissance d'un test (n = 2 000) | Puissance des 4 tests d'arrêts à tort ensemble |
|---|---|---|
| 0,1 % | ≈ 100 % | ≈ 100 % |
| 0,3 % | 99,1 % | 96,6 % |
| 0,5 % | 79,2 % | 39,4 % |

- D'où la marge de 0,5 % au réglage : si le vrai taux est proche de 0,5 %, la validation échouera environ 6 fois sur 10. Mieux vaut le savoir au réglage.

---

## 5. Ordre d'exécution des deux plans

### 5.1 Recommandation

```mermaid
flowchart LR
  S[Étape 1<br/>Socle commun] --> F[Étape 2<br/>R4 : faisabilité]
  F --> T[Étape 3<br/>R4 : réglage et sélection]
  T --> V[Étape 4<br/>R4 : validation]
  S --> A[Étape 3 bis<br/>Questions imposées :<br/>partie A, effet sur l'estimation]
  V --> B[Étape 5<br/>Questions imposées :<br/>partie B, interaction avec R4]
  A --> B
```

| Étape | Plan | Contenu | Condition pour continuer |
|---|---|---|---|
| 1 | Commun | Export de la banque ; θ_seuil, σ, δ ; noyau de simulation et statistiques communes ; correctif P2 | — |
| 2 | R4 | Faisabilité : 200 premiers candidats de la série R à θ₋ et θ₊ (M3) | Au moins une configuration proche des cibles ; sinon, revoir les cibles avec le produit |
| 3 | R4 | Série R complète ; monotonie et sélection (§4.2, §4.3) | Une configuration retenue (`selection.json`) |
| 3 bis | Questions imposées | En parallèle des étapes 2 à 4 : correctif P1, profils synthétiques, simulation des conditions « avec règle » de la série V, partie A (effet sur l'estimation) | Partie A réussie |
| 4 | R4 | Série V « sans règle » à θ±, tests du §4.5 | Les 8 tests passent : R4 validée seule |
| 5 | Questions imposées | Partie B : R4 retenue appliquée aux conditions « avec règle » | Les 24 tests passent : R4 validée avec les questions imposées |

### 5.2 Pourquoi cet ordre

- **R4 d'abord, parce que c'est le plus risqué.** La faisabilité (§2.4) peut montrer qu'aucune configuration ne tient à la fois 1 % d'arrêts à tort et 80 % d'arrêts. Elle coûte presque rien (M3) et décide si la suite a un sens : sans R4 validée, la partie B du plan des questions imposées n'a pas lieu d'être.
- **R4 ne demande pas de modification du code de production** hormis le correctif P2 des tests ; la partie A des questions imposées demande en plus P1 (transmettre les acquis au simulateur). Commencer par R4 permet de lancer les simulations plus tôt.
- **La partie A des questions imposées ne dépend pas de R4** : elle mesure l'effet des questions imposées sur la capacité estimée, sans arrêt. Elle peut donc avancer **en parallèle**, dès que le socle et P1 sont prêts. Les tirages appariés garantissent que ses passations, même simulées plus tard, restent comparables aux passations « sans règle » de R4.
- **La partie B vient en dernier**, parce qu'elle a besoin des deux résultats :
  - la configuration de R4 validée (elle ne la règle pas à nouveau) ;
  - la partie A réussie : si les questions imposées biaisent déjà l'estimation, il faut d'abord corriger la règle, et tester R4 par-dessus n'aurait pas de sens.
- **Si la règle des acquis change après la partie A**, seules les conditions « avec règle » de la série V sont à resimuler ; les séries R et V « sans règle » de ce plan restent valables.

---

## 6. Outillage

Décrit dans [plan-code-simulation-r4.md](./plan-code-simulation-r4.md) (socle commun et R4) et [plan-code-questions-imposees.md](./plan-code-questions-imposees.md).

| Besoin | Pourquoi | Solution |
|---|---|---|
| Script de simulation dédié | Le simulateur actuel ne permet pas d'apparier les tirages et ne prend pas de graine | Script qui instancie `FlashAssessmentAlgorithm` avec le **vrai code** (`flash.js`, règles, `early-stop.js`) et un générateur à graine injecté |
| Aléatoire injectable | `pick-challenge-service` utilise `Math.random` | Passer le générateur en paramètre dans le script, sans modifier le code de production |
| Banque de la version | θ_seuil, simulation | Export des épreuves calibrées (`findActiveFlashCompatible`, `fr-fr`) avec leur acquis et son niveau |
| σ | δ | Requête sur les capacités finales des certifications v3 terminées |
| Correctif préalable P2 | Rendre les tests de la branche fiables | `build-version.js` met `questionNumberToPickFromSkillList: null`, refusé par le schéma Joi |

---

## 7. Limites

- **Raisonnement circulaire** : les réponses sont générées avec le modèle 2PL qui sert aussi à estimer la capacité, et la banque est supposée **parfaitement calibrée**. Il n'y a ni incidents, ni réponses au hasard.
  - La validation prouve que R4 fonctionne **si le modèle est exact**. Elle ne garantit pas son comportement face à de vrais candidats.
  - Le risque le plus direct qui n'est pas couvert : des épreuves faciles plus dures en réalité que dans la banque, qui augmentent les arrêts à tort.
  - **Recommandation** : refaire les tests du §4.5 sur de vraies passations de diagnostic dès qu'il y en aura.
- **σ vient de la certification v3** : ce public est déjà sélectionné, donc sa dispersion est probablement plus faible qu'en diagnostic. δ est alors trop étroit et la validation plus sévère que nécessaire.
- **Langue unique** : θ_seuil est calculé en `fr-fr`. Les autres langues ont une autre banque, donc un autre θ_seuil, et ne sont pas validées.
- **Questions passées et incidents** : non simulés. Avec le choix actuel, `SKIPPED`, `TIMEDOUT` et `FOCUSEDOUT` comptent comme des échecs dans R1 et dans l'estimation de la capacité.
- **Sans questions imposées** : ce plan valide R4 seule. Avec les questions imposées, voir la partie B du plan dédié.

---

## 8. Questions ouvertes

- **Qui fournit σ et l'export de la banque**, et sur quelle période de certifications v3 ?
- **Valeur exacte de θ_seuil** : si elle est proche de −6, faut-il garder le départ à −6 ?

---

## 9. Références

- Berger, R. L. (1982). Multiparameter hypothesis testing and acceptance sampling. *Technometrics*, 24(4), 295-300. Test d'intersection-union.
- Clopper, C. J. et Pearson, E. S. (1934). The use of confidence or fiducial limits illustrated in the case of the binomial. *Biometrika*, 26(4), 404-413.
- Eggen, T. J. H. M. (1999). Item selection in adaptive testing with the sequential probability ratio test. *Applied Psychological Measurement*, 23(3), 249-261. Zone d'indifférence de 0,1 à 0,2 ; lu via des citations secondaires.
- Reckase, M. D. (1983). A procedure for decision making using tailored testing. Dans D. J. Weiss (dir.), *New horizons in testing*. Academic Press.
- Spray, J. A. et Reckase, M. D. Rapports ACT sur la taille de la zone d'indifférence : [ACT RR 93-7](https://www.act.org/content/dam/act/unsecured/documents/ACT_RR93-07.pdf).
- Thompson, N. A. Termination criteria for computerized classification testing. *Practical Assessment, Research & Evaluation* : [article](https://openpublishing.library.umass.edu/pare/article/1450/galley/1401/view/).
- Synthèse des valeurs usuelles de δ (0,2 le plus souvent, 0,3 chez Weissman 2007) : [Computerized Classification Testing Under the Generalized Graded Unfolding Model](https://www.researchgate.net/publication/254089388_Computerized_Classification_Testing_Under_the_Generalized_Graded_Unfolding_Model).

---

## Changelog

- **2026-11-27** : document déplacé dans `simulations/plan/`, avec les autres plans ; liens vers le document de scénarios mis à jour (`../scenario/`).
- **2026-11-27** : lien vers le document de scénarios mis à jour (`scenarios-simulation-diag.md`).
- **2026-11-27** : découpage en deux plans. Celui-ci ne garde que **R4 seule** et le **socle commun** ; les anciennes phases 2 (questions imposées seules) et 3 (questions imposées avec R4) passent dans [plan-validation-questions-imposees.md](./plan-validation-questions-imposees.md), en parties A et B.
  - §3.4 : M4 devient « une seule série de validation pour les deux plans ».
  - §3.4 : le garde-fou ne verrouille plus que l'évaluation de R4 sur la série V ; les analyses de capacité restent possibles avant la sélection.
  - §3.5 : le tableau du gain de M6 aux points élevés passe dans le plan des questions imposées.
  - Nouveau §3.6 : répartition des séries entre les deux plans (46 000 passations ici, 96 000 dans l'autre, 142 000 en tout).
  - Nouveau §5 : ordre d'exécution recommandé et sa justification.
- **2026-11-27** : positions imposées : arrondi inférieur, écart de 5 conservé ; M2 étendu aux phases 2 et 3 avec un écart assumé (passations tronquées à 16 avec les positions [4, 9, 14], résultats descriptifs). Questions ouvertes mises à jour.
- **2026-11-27** : positions imposées remplacées par la formule [L/4 − 1 ; 2L/4 − 1 ; 3L/4 − 1 ; L − 1], soit [4, 9, 14, 19] pour 20 questions.
- **2026-11-27** : §3.2, origine des positions imposées [1, 2, 3, 4] précisée : valeur choisie pour la simulation, à confirmer par l'équipe du diagnostic.
- **2026-11-27** : §6 et questions ouvertes, PS-difficile reformulé ; retrait de la prédiction « échouera probablement », qui n'était pas justifiée.
- **2026-11-27** : §3.5, reformulation : le tableau de M6 en phase 2 mesure le calcul économisé, pas la validité.
- **2026-11-27** : §3.5, ajout du gain de M6 aux points de la phase 2.
- **2026-11-27** : M6 précisé : une fois le capage intervenu, tout le reste du test est resimulé ; `variationPercent` n'intervient dans aucun autre calcul.
- **2026-11-27** : M6 précisé (le capage est un plafond, pas un amortissement) et nouveau §3.5 : mesure de la fréquence à laquelle le capage intervient.
- **2026-11-27** : nouveau §3.4 « Minimiser les simulations » : six principes exacts. Volume : 142 000 passations au lieu d'environ 180 000.
- **2026-11-27** : `maximumAssessmentLength` fixé à **20** : 4 variantes de version au lieu de 8.
- **2026-11-27** : liens d'introduction mis à jour vers le document de scénarios.
- **2026-11-27** : création du document, construit de façon itérative (décisions, définitions, cadre de simulation, phases 1 à 3, tests Clopper-Pearson, intersection-union et TOST, outillage, exécution, limites, références).
