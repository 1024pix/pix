# Plan de validation de la règle R4 en diagnostic

Ce plan définit les simulations, les paramètres et les tests statistiques qui permettent de conclure que la règle d'arrêt anticipé R4 fonctionne correctement dans le **diagnostic next-gen** (branche `pix-25233-poc-diag-next-gen`).

Il a été construit de façon itérative ; chaque décision est reprise au §1. Le cadre, les scénarios et les paramétrages de référence sont décrits dans [scenarios-simulation-r4-diag.md](./scenario/scenarios-simulation-r4-diag.md) ; ce plan fixe les critères et les tests du diagnostic.

## Sommaire

1. [Décisions](#1-décisions)
2. [Définitions](#2-définitions)
3. [Cadre de simulation](#3-cadre-de-simulation)
4. [Phase 1 : R4 seule](#4-phase-1--r4-seule)
5. [Phase 2 : règle des acquis seule](#5-phase-2--règle-des-acquis-seule)
6. [Phase 3 : R4 et règle des acquis](#6-phase-3--r4-et-règle-des-acquis)
7. [Outillage](#7-outillage)
8. [Plan d'exécution](#8-plan-dexécution)
9. [Limites](#9-limites)
10. [Questions ouvertes](#10-questions-ouvertes)
11. [Références](#11-références)

---

## 1. Décisions

| Sujet | Décision |
|---|---|
| Contexte | Diagnostic next-gen |
| Erreur prioritaire | **Arrêter à tort** un candidat qui avait le niveau |
| Vérité de référence | θ réel simulé |
| Données | Simulation uniquement, avec réponses 2PL |
| Écarts au modèle | **Aucun** : ni incidents, ni erreur de calibration, ni réponses au hasard (voir §9) |
| θ_seuil | Calculé par version : capacité où la réussite moyenne **par épreuve** aux épreuves de niveau 1 vaut 15 % |
| Seuil de R4 | `earlyStopCapacityThreshold` = θ_seuil (pas de réglage séparé) |
| Zone d'indifférence | δ = 0,3 × σ, où σ est l'écart-type de la capacité en certification v3 |
| Arrêts à tort | Borne haute unilatérale à 95 % ≤ **1 %** à θ_seuil + δ |
| Efficacité | Borne basse unilatérale à 95 % ≥ **80 %** d'arrêts à θ_seuil − δ |
| Sélection sur le réglage | Arrêts à tort observés ≤ 0,5 % et arrêts observés ≥ 85 % sur **les 4 variantes**, puis la configuration **la plus sûre** |
| Variantes de version | Longueur fixée à **20 questions** ; **une seule configuration de R4 doit passer sur les 4 variantes** |
| Repli | Confiance 0,995 simulée seulement si aucune configuration ne passe |
| Phases | 1 : R4 seule ; 2 : règle des acquis seule ; 3 : les deux ensemble |
| Phase 2 | Équivalence de \|θ̂ − θ\| avec et sans la règle des acquis, à ±0,1 près (TOST) |
| Phase 3 | Critères de la phase 1, avec la configuration de la phase 1, sans la régler à nouveau |
| Profils cibles | Synthétiques |

---

## 2. Définitions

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

C'est une condition nécessaire, pas suffisante. L'étape 1 du plan d'exécution (§8) vérifie la faisabilité avant toute validation.

---

## 3. Cadre de simulation

### 3.1 Candidats

- Réponses tirées selon le modèle 2PL avec les paramètres de la banque : P(réussite) = 1 / (1 + exp(−a (θ − b))).
- **Tirages appariés** : pour chaque candidat simulé, on tire à l'avance un nombre uniforme U_c pour chaque épreuve c de la banque. Il réussit l'épreuve c si U_c < P(réussite).
  - Le même candidat répond donc toujours de la même façon à une même épreuve, quelles que soient la variante, la règle ou la configuration.
  - Les comparaisons entre conditions sont appariées : les écarts viennent des règles, pas du hasard.
- Le choix entre les 5 meilleures épreuves (`defaultProbabilityToPickChallenge`) utilise un générateur à graine fixe, propre à chaque candidat.

### 3.2 Variantes de version

Paramètres communs :

| Paramètre | Valeur |
|---|---|
| `challengesBetweenSameCompetence` | 5 |
| `limitToOneQuestionPerTube` | `false` |
| `enablePassageByAllCompetences` | `false` |
| `defaultProbabilityToPickChallenge` | 51 (valeur actuelle, non modifiée) |
| `questionNumberToPickFromSkillList` | phase 1 : `null` ; phases 2 et 3 : [L/4 − 1 ; 2L/4 − 1 ; 3L/4 − 1 ; L − 1], soit **[4, 9, 14, 19]** pour L = 20 ; arrondi inférieur si L n'est pas multiple de 4 ; écart de 5 entre positions conservé. Valeur choisie pour la simulation, **à confirmer par l'équipe du diagnostic** (aucune valeur réelle sur la branche) |

`maximumAssessmentLength` = **20** pour toutes les variantes.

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

On ne simule que ce qui ne peut pas être déduit d'une autre simulation. Six principes, tous exacts (pas d'approximation) :

| # | Principe | Pourquoi c'est exact | Ce qu'on ne simule plus |
|---|---|---|---|
| M1 | **R4 évaluée a posteriori** | R4 est évaluée avant les règles de sélection et ne change pas les questions posées avant l'arrêt : une passation arrêtée au pas t est identique, jusqu'à t, à la même passation menée à son terme | Une simulation par configuration de R4 : les 96 configurations, le repli à 0,995, et tout futur réglage (k, n_min, confiance, contrôles, `earlyStopCapacityThreshold`) |
| M2 | **Une passation de 20 questions contient celle de 16** (et toute longueur ≤ 20) | Dans la sélection, `maximumAssessmentLength` ne sert qu'à décider si le test est fini (`FlashAssessmentAlgorithm.#hasAnsweredToAllChallenges`). Capacité, `errorRate` et règles n'en dépendent pas. Les 16 premières questions d'une passation de 20 sont donc celles d'une passation de 16. **Avec la règle des acquis**, les positions dépendent de la longueur ([3, 7, 11, 15] pour 16) : la troncature n'est plus exacte au sens de la formule, mais elle reste exacte pour une configuration dont les positions sont celles de 20 qui tiennent dans le test ([4, 9, 14] pour 16). **Écart assumé** (décision du 2026-11-27) : en phases 2 et 3, on tronque quand même, résultats étiquetés « positions [4, 9, 14] » et descriptifs | Toute simulation à une autre longueur : la longueur 16 (ou 12, 18…) s'obtient en tronquant les historiques de 20, dans les 3 phases. La validation reste à 20 questions |
| M3 | **La faisabilité est le début du réglage** | Les candidats sont numérotés et simulés dans l'ordre ; les 200 premiers d'un point forment un échantillon comme un autre | La simulation de faisabilité : on analyse les 200 premiers candidats de la série R à θ₋ et θ₊ |
| M4 | **Une seule série de validation pour les phases 1, 2 et 3** | Les historiques ne dépendent pas de la configuration de R4 (M1). Avec les tirages appariés, un même candidat est simulé sans règle des acquis et avec chacun des 3 profils. Phase 1 : condition « sans règle » ; phase 2 : paires « sans / avec » ; phase 3 : conditions « avec » | La série « V3 » de la phase 3 et la moitié « sans règle » de la phase 2, qui sont en fait les mêmes passations |
| M5 | **La condition « sans règle » ne dépend pas du profil** | Sans `questionNumberToPickFromSkillList`, les acquis du profil ne sont jamais lus | 2 simulations « sans règle » sur 3 : une seule par variante, partagée par les 3 profils |
| M6 | **Embranchement pour `variationPercent`** (gain de calcul, pas de passations) | Le capage est un **plafond** (`Math.min` / `Math.max` dans `_limitCapacityVariation`), pas un amortissement : tant que la variation brute reste sous l'écart autorisé, la capacité est identique à l'identique, et donc l'a priori, l'`errorRate` et la question suivante aussi. Avec des graines par candidat **et par question**, on simule à 0 (sans capage) puis, à 0,5, on réutilise le début de la passation et on **resimule tout le reste du test** à partir de la première question où \|θ̂ brut − θ̂ précédent\| dépasse l'écart autorisé. À partir de là, tout diverge : l'a priori de la question suivante est recentré sur la capacité plafonnée, l'`errorRate` est calculé autour d'elle (il est donc plus grand, ce qui rend R3 plus difficile à remplir), et les questions suivantes changent. `variationPercent` n'intervient dans aucun autre calcul (`flash.js`, `_computeCapacity` seulement) | Le recalcul des passations à 0,5 où le capage n'intervient pas (§3.5) |

**Ce qui doit être simulé séparément** : chaque capacité de départ (le test diverge dès la 1re question), chaque θ réel, chaque profil quand la règle des acquis est active (elle agit dès la 1re question), et les séries R et V, qui doivent rester indépendantes.

**Garde-fou** : la série V peut être simulée en même temps que la série R, puisque ses historiques ne dépendent d'aucune décision. Mais elle n'est **lue** qu'une fois `selection.json` figé (§4.3), et l'outil refuse de l'analyser avant.

### 3.5 Le capage n'intervient pas autour du seuil

Mesure faite pour vérifier M6, avec la réimplémentation de `flash.js` vérifiée identique au vrai code (banque synthétique, 1 000 passations de 20 questions par ligne, simulées sans capage). On compte les passations où le capage à 0,5 aurait modifié la capacité :

| Départ | θ réel | Passations où le capage n'intervient jamais | 1re question où il intervient (médiane) |
|---|---|---|---|
| −6 ou −3 | −7, −6, −5, −4 | **100 %** | — |
| −6 ou −3 | −3 | ≈ 100 % | 6 ou 3 (rares cas) |
| −6 ou −3 | −1 | 39 à 40 % | 6 ou 3 |
| −6 ou −3 | 1, 3 | **0 %** | 6 (départ −6) ou 3 (départ −3) |

- **Vers le bas, le capage ne freine pas** : depuis −3, l'écart autorisé est d'au moins 1,5, alors que l'a priori recentré limite déjà chaque pas à environ 0,9. Vers le haut, il intervient dès les premières questions.
- **Conséquence pour la validation** : aux points θ₋ et θ₊, probablement entre −6 et −4, les variantes `variationPercent` = 0 et 0,5 donnent des passations **identiques**. Les 4 variantes se réduisent en pratique à 2 (les 2 capacités de départ), et 4 des 8 tests de la phase 1 sont en double.
  - C'est sans danger pour le test d'intersection-union : des tests en double n'augmentent pas le risque d'erreur.
  - Mais il faut l'écrire dans les conclusions : **`variationPercent` n'a pas d'effet sur R4** dans cette zone. Il n'agit que sur les points élevés de la phase 2.
- **Réserve** : mesure sur banque synthétique. Avec M6, la simulation réelle compte d'elle-même les passations où le capage intervient, ce qui confirme ou infirme ce résultat sur la vraie banque.

**M6 en phase 2.** M6 ne change que le **temps de calcul**, jamais les résultats : à tous les points, les passations à 0,5 sont identiques à une simulation directe, et donc **exploitables de la même façon**. Au pire, le capage intervient dès la 1re question et la passation est entièrement simulée, comme sans M6. Part du **calcul économisé** (questions reprises de la passation à 0 au lieu d'être recalculées), même mesure, points de la phase 2 :

| θ réel | Calcul économisé, départ −6 | Calcul économisé, départ −3 |
|---|---|---|
| −5, −4 (et θ_seuil, θ₋, θ₊) | 100 % | 100 % |
| −2 | 91 % | 93 % |
| 0 | 30 % | 15 % |
| 2 | 25 % | 10 % |
| 4 | 25 % | 10 % |

- Aux points 0, 2 et 4, l'économie est faible : le capage intervient dès la 3e à la 6e question, et le reste du test est simulé normalement. Les résultats y sont aussi valables qu'ailleurs.
- La phase 2 compare, à `variationPercent` égal, les passations avec et sans règle des acquis : le capage est présent des deux côtés, et l'écart D mesure bien l'effet de la règle.
- Sur l'ensemble des conditions à 0,5 de la série V (surtout faites de passations à θ₋ et θ₊), environ 80 % du calcul est économisé.
- Mesure faite sans la règle des acquis : les questions imposées peuvent déclencher le capage plus tôt. Le gain réel sera mesuré par la simulation.

---

## 4. Phase 1 : R4 seule

### 4.1 Simulation de réglage

- Pour les 4 variantes, et pour θ ∈ θ_seuil + {−3δ ; −2δ ; −δ ; −0,5δ ; 0 ; +0,5δ ; +δ ; +2δ ; +3δ}, plus θ ∈ {θ_seuil + 2 ; θ_seuil + 4 ; 0 ; 3}.
- Nombre de passations :
  - **1 000** à θ₋ et à θ₊ ;
  - **500** aux autres points, qui servent à décrire la règle.
- Graines de la simulation de réglage : série « R ». Sans règle des acquis.
- Soit 4 × (2 × 1 000 + 11 × 500) = **30 000 passations**, qui servent à la fois au réglage, à la faisabilité (M3) et à l'analyse de sensibilité à la longueur (M2).

### 4.2 Vérification de la monotonie

On ne teste les arrêts à tort qu'à θ₊. Cela suppose que FA(θ) diminue quand θ augmente au-dessus de θ₊.

- On le vérifie sur la simulation de réglage, pour chaque variante et pour la configuration retenue : FA(θ₊) ≥ FA(θ₊ + δ) ≥ FA(θ₊ + 2δ) ≥ …, aux fluctuations d'échantillonnage près (intervalles à 95 % qui se recouvrent).
- Si ce n'est pas le cas en un point, ce point est **ajouté** aux tests de validation (§4.4), avec la même exigence de 1 %.

### 4.3 Sélection de la configuration

1. **Éligibles** : configurations dont, sur **chacune des 4 variantes**, FA(θ₊) observé ≤ 0,5 % et AR(θ₋) observé ≥ 85 %.
2. **Choix** : parmi les éligibles, celle dont le plus haut FA(θ₊) sur les 4 variantes est le plus faible (« la plus sûre »).
   - En cas d'égalité : celle dont le plus bas AR(θ₋) sur les 4 variantes est le plus élevé.
3. **Si aucune configuration n'est éligible** : on prend en compte le repli à 0,995, déjà évalué sur les mêmes passations (M1), puis on reprend aux étapes 1 et 2.
4. **Si le repli échoue aussi** : la conclusion est « R4 n'est pas validable avec ces réglages ». On publie alors le front de Pareto (FA contre AR) pour éclairer une décision produit.

### 4.4 Simulation de validation (série V, commune aux 3 phases)

Une seule série, avec de **nouvelles graines** (série « V »), indépendante de la série R.

| Condition | Points θ | Passations par point | Utilisée par |
|---|---|---|---|
| Sans règle des acquis (1 par variante, M5) | θ₋, θ₊ | 2 000 | Phase 1 (§4.5), phase 2 (§5.3) |
| Sans règle des acquis | θ_seuil ; −4 ; −2 ; 0 ; 2 ; 4 | 500 | Phase 2 |
| Avec règle, un profil (× 3 profils) | θ₋, θ₊ | 2 000 | Phase 2, phase 3 (§6) |
| Avec règle, un profil (× 3 profils) | θ_seuil ; −4 ; −2 ; 0 ; 2 ; 4 | 500 | Phase 2 |

- Par condition : 2 × 2 000 + 6 × 500 = 7 000 passations ; 4 conditions par variante ; 4 variantes : **112 000 passations**.
- Les tirages sont appariés : le candidat n° i d'un point θ est le même dans les 4 conditions.
- En phase 1, on applique la seule configuration retenue à la condition « sans règle », à θ₋ et θ₊.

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

## 5. Phase 2 : règle des acquis seule

### 5.1 But

Vérifier que les questions imposées aux positions 1 à 4 ne dégradent pas l'estimation de la capacité. R4 est désactivée.

### 5.2 Profils cibles synthétiques

Construits à partir des acquis de la version qui ont au moins une épreuve calibrée :

| Profil | Composition | Ce qu'il teste |
|---|---|---|
| **PS-facile** | Acquis de niveaux 1 et 2, sur au moins 6 compétences | Cas favorable |
| **PS-difficile** | Acquis de niveaux 5 à 8 | Questions imposées trop dures pour les candidats faibles |
| **PS-étroit** | Tous les acquis de 1 ou 2 compétences | Interaction avec l'écart de 5 questions entre deux questions d'une même compétence |

### 5.3 Simulation et test

- Passations de la série V (§4.4) : pour chaque profil × variante, et pour θ ∈ {θ_seuil ; θ₊ ; −4 ; −2 ; 0 ; 2 ; 4}, au moins 500 candidats (2 000 à θ₊).
- Chaque candidat passe le test **avec** et **sans** la règle des acquis, avec les mêmes U_c ; la condition « sans » est commune aux 3 profils (M5). Aucune simulation propre à la phase 2.
- Pour chaque candidat : D = |θ̂_avec − θ| − |θ̂_sans − θ| en fin de test.
- **Test d'équivalence TOST** (Schuirmann 1987) : l'intervalle de confiance à 90 % de la moyenne de D doit être entièrement dans [−0,1 ; +0,1].
- La phase 2 est réussie si **toutes** les combinaisons profil × variante × θ passent (intersection-union, pas de correction).
- On rapporte aussi le biais signé, moyenne de (θ̂_avec − θ̂_sans), pour savoir dans quel sens la règle déplace l'estimation.

---

## 6. Phase 3 : R4 et règle des acquis

- Configuration de R4 retenue en phase 1, **sans nouveau réglage**.
- Questions imposées aux positions [4, 9, 14, 19], pour les 3 profils synthétiques × 4 variantes.
- Passations de la série V (§4.4), conditions « avec règle », à θ₋ et θ₊ : 2 000 par point et par combinaison. Aucune simulation propre à la phase 3 (M4).
- Mêmes tests qu'au §4.5 sur les 12 combinaisons, soit 24 tests qui doivent tous passer.
- **Point critique** : avec PS-difficile (acquis de niveaux 5 à 8), un candidat faible rate presque toutes les questions imposées.
  - Espacées de 5, les positions [4, 9, 14, 19] ne peuvent pas remplir R1 à elles seules : une série de k ≤ 5 échecs contient au plus une question imposée. Elles peuvent en revanche **compléter** une série en cours.
  - R3 devrait souvent protéger le candidat : en 2PL, rater une question très au-dessus de son niveau apporte peu d'information, la capacité estimée bouge peu et l'`errorRate` reste élevé. Le cas à risque est le départ à −6, où l'estimation part déjà près de θ_seuil.
  - La question 19, dernière imposée, peut déclencher un arrêt à la question 19 : il compte comme un arrêt (1 question gagnée), donc comme un arrêt à tort s'il touche un candidat à θ₊.
  - Avec un profil d'une seule compétence (PS-étroit), seules les questions 4 et 14 sont servies par le profil (règle d'écart, voir [scenarios-simulation-r4-diag.md](./scenario/scenarios-simulation-r4-diag.md) §1.3).
  - Si PS-difficile échoue, la règle des acquis dégrade R4 avec ces positions.
  - Pistes, à décider après coup et à valider de nouveau : n_min ≥ 4 + k, ou ne pas compter les questions imposées dans R1.

---

## 7. Outillage

| Besoin | Pourquoi | Solution |
|---|---|---|
| Script de simulation dédié | Le simulateur actuel ne transmet pas les acquis du profil (plantage avec la règle des acquis), ne permet pas d'apparier les tirages et ne prend pas de graine | Script qui instancie `FlashAssessmentAlgorithm` avec le **vrai code** (`flash.js`, règles, `early-stop.js`) et un générateur à graine injecté |
| Aléatoire injectable | `pick-challenge-service` utilise `Math.random` | Passer le générateur en paramètre dans le script, sans modifier le code de production |
| Banque de la version | θ_seuil, simulation | Export des épreuves calibrées (`findActiveFlashCompatible`, `fr-fr`) avec leur acquis et son niveau |
| σ | δ | Requête sur les capacités finales des certifications v3 terminées |
| Correctifs préalables sur la branche | Rendre les tests de la branche fiables | `build-version.js` met `questionNumberToPickFromSkillList: null`, refusé par le schéma Joi |

---

## 8. Plan d'exécution

| Étape | Contenu | Sortie | Condition pour continuer |
|---|---|---|---|
| 0 | Export de la banque ; calcul de θ_seuil ; calcul de σ et de δ | θ_seuil, σ, δ, θ₊, θ₋ | — |
| 1 | Faisabilité : analyse des 200 premiers candidats de la série R à θ₋ et θ₊ (M3), dès qu'ils sont simulés | Erreur de mesure au moment des arrêts ; meilleur compromis FA/AR atteignable | Au moins une configuration proche des cibles ; sinon, revoir les cibles avec le produit avant d'aller plus loin |
| 2 | Simulation des séries R (§4.1) et V (§4.4), 142 000 passations au total ; puis analyse de la série R | Tableau FA/AR × 120 configurations (dont le repli) × 4 variantes ; courbes d'arrêt ; sensibilité à la longueur 16 (M2) | — |
| 3 | Monotonie (§4.2) et sélection (§4.3) | Configuration retenue, ou repli, ou conclusion « non validable » | Une configuration retenue |
| 4 | Lecture de la série V (déverrouillée par `selection.json`) ; phase 1, validation (§4.5) | 8 tests ou plus | Tous passent |
| 5 | Phase 2 (§5), sur la série V | Tests TOST | Tous passent |
| 6 | Phase 3 (§6), sur la série V | 24 tests | Tous passent → R4 validée avec la règle des acquis |

---

## 9. Limites

- **Raisonnement circulaire** : les réponses sont générées avec le modèle 2PL qui sert aussi à estimer la capacité, et la banque est supposée **parfaitement calibrée**. Il n'y a ni incidents, ni réponses au hasard.
  - La validation prouve que R4 fonctionne **si le modèle est exact**. Elle ne garantit pas son comportement face à de vrais candidats.
  - Le risque le plus direct qui n'est pas couvert : des épreuves faciles plus dures en réalité que dans la banque, qui augmentent les arrêts à tort.
  - **Recommandation** : refaire les tests du §4.5 sur de vraies passations de diagnostic dès qu'il y en aura.
- **σ vient de la certification v3** : ce public est déjà sélectionné, donc sa dispersion est probablement plus faible qu'en diagnostic. δ est alors trop étroit et la validation plus sévère que nécessaire.
- **Langue unique** : θ_seuil est calculé en `fr-fr`. Les autres langues ont une autre banque, donc un autre θ_seuil, et ne sont pas validées.
- **Profils synthétiques** : les profils réels peuvent combiner les difficultés autrement.
- **Questions passées et incidents** : non simulés. Avec le choix actuel, `SKIPPED`, `TIMEDOUT` et `FOCUSEDOUT` comptent comme des échecs dans R1 et dans l'estimation de la capacité.

---

## 10. Questions ouvertes

- **PS-difficile (profil synthétique d'acquis de niveaux 5 à 8) est-il un critère de la phase 3, ou un cas descriptif ?**
  - Avec ce profil, un candidat faible rate les questions imposées (4, 9, 14, 19). Espacées de 5, elles ne remplissent pas R1 à elles seules mais peuvent compléter une série ; R3 le protège probablement, sauf peut-être avec un départ à −6 (§6). Le résultat n'est pas prévisible : c'est ce que mesure la phase 3.
  - **Critère** : si un vrai diagnostic peut associer un profil très difficile à des candidats faibles, R4 doit le supporter ; en cas d'échec, il faut changer la règle (ne pas compter les questions imposées dans R1).
  - **Descriptif** : c'est un cas extrême, rapporté sans bloquer la validation.
- **Qui fournit σ et l'export de la banque**, et sur quelle période de certifications v3 ?
- **Valeur exacte de θ_seuil** : si elle est proche de −6, faut-il garder le départ à −6 ?
- **Positions imposées** : la formule [L/4 − 1 ; … ; L − 1] est-elle celle prévue par l'équipe du diagnostic ?

---

## 11. Références

- Berger, R. L. (1982). Multiparameter hypothesis testing and acceptance sampling. *Technometrics*, 24(4), 295-300. Test d'intersection-union.
- Clopper, C. J. et Pearson, E. S. (1934). The use of confidence or fiducial limits illustrated in the case of the binomial. *Biometrika*, 26(4), 404-413.
- Eggen, T. J. H. M. (1999). Item selection in adaptive testing with the sequential probability ratio test. *Applied Psychological Measurement*, 23(3), 249-261. Zone d'indifférence de 0,1 à 0,2 ; lu via des citations secondaires.
- Reckase, M. D. (1983). A procedure for decision making using tailored testing. Dans D. J. Weiss (dir.), *New horizons in testing*. Academic Press.
- Schuirmann, D. J. (1987). A comparison of the two one-sided tests procedure and the power approach for assessing the equivalence of average bioavailability. *Journal of Pharmacokinetics and Biopharmaceutics*, 15(6), 657-680.
- Spray, J. A. et Reckase, M. D. Rapports ACT sur la taille de la zone d'indifférence : [ACT RR 93-7](https://www.act.org/content/dam/act/unsecured/documents/ACT_RR93-07.pdf).
- Thompson, N. A. Termination criteria for computerized classification testing. *Practical Assessment, Research & Evaluation* : [article](https://openpublishing.library.umass.edu/pare/article/1450/galley/1401/view/).
- Synthèse des valeurs usuelles de δ (0,2 le plus souvent, 0,3 chez Weissman 2007) : [Computerized Classification Testing Under the Generalized Graded Unfolding Model](https://www.researchgate.net/publication/254089388_Computerized_Classification_Testing_Under_the_Generalized_Graded_Unfolding_Model).

---

## Changelog

- **2026-11-27** : positions imposées : arrondi inférieur, écart de 5 conservé ; M2 étendu aux phases 2 et 3 avec un écart assumé (passations tronquées à 16 avec les positions [4, 9, 14], résultats descriptifs). Questions ouvertes mises à jour.
- **2026-11-27** : positions imposées remplacées par la formule [L/4 − 1 ; 2L/4 − 1 ; 3L/4 − 1 ; L − 1], soit [4, 9, 14, 19] pour 20 questions.
  - M2 : la troncature n'est plus exacte quand la règle des acquis est active (positions dépendantes de la longueur) ; elle reste exacte pour la phase 1.
  - §6 : point critique réécrit. Les positions réparties ne remplissent plus R1 à elles seules ; un arrêt à la question 19 reste possible ; PS-étroit n'est servi qu'aux questions 4 et 14.
  - Questions ouvertes : formule, arrondi, écart minimal de 6 entre positions.
- **2026-11-27** : §3.2, origine des positions imposées [1, 2, 3, 4] précisée : valeur choisie pour la simulation, à confirmer par l'équipe du diagnostic.
- **2026-11-27** : §6 et questions ouvertes, PS-difficile reformulé : on explique le mécanisme (R1 remplie par les 4 questions imposées, R3 qui protège probablement sauf peut-être avec un départ à −6), et on retire la prédiction « échouera probablement », qui n'était pas justifiée.
- **2026-11-27** : §3.5, reformulation : le tableau de M6 en phase 2 mesure le calcul économisé, pas la validité. Les résultats sont exploitables à tous les points, y compris θ = 2 et 4.
- **2026-11-27** : §3.5, ajout du gain de M6 aux points de la phase 2 : exact partout, mais presque sans gain pour θ ≥ 0 (10 à 30 % des questions réutilisables), entier pour θ ≤ −4 ; environ 80 % sur l'ensemble de la série V.
- **2026-11-27** : M6 précisé : une fois le capage intervenu, tout le reste du test est resimulé (a priori recentré, `errorRate` calculé autour de la capacité plafonnée, questions suivantes) ; `variationPercent` n'intervient dans aucun autre calcul.
- **2026-11-27** : M6 précisé (le capage est un plafond, pas un amortissement) et nouveau §3.5 : mesure de la fréquence à laquelle le capage intervient.
  - Autour du seuil (θ ≤ −3), il n'intervient jamais : les variantes `variationPercent` 0 et 0,5 y sont identiques, et `variationPercent` n'a pas d'effet sur R4.
  - Pour les bons candidats (θ ≥ 1), il intervient dès la 3e ou la 6e question.
- **2026-11-27** : nouveau §3.4 « Minimiser les simulations » : six principes exacts (R4 a posteriori, préfixe de longueur, faisabilité tirée du réglage, série de validation commune aux 3 phases, condition « sans règle » partagée entre profils, embranchement pour `variationPercent`).
  - Le repli à 0,995 est évalué sans simulation supplémentaire, mais n'est pris en compte que selon la règle fixée à l'avance.
  - Les séries V3 et la phase 2 n'ont plus de simulation propre : tout vient de la série V.
  - Volume : **142 000 passations** (30 000 pour R, 112 000 pour V) au lieu d'environ 180 000, avec en plus la longueur 16 et le repli sans coût.
- **2026-11-27** : `maximumAssessmentLength` fixé à **20** : 4 variantes de version au lieu de 8.
  - Validation de la phase 1 : 16 000 passations et 8 tests ; puissance recalculée exactement (96,6 % pour un vrai taux de 0,3 %).
  - Phase 3 : 12 combinaisons, 48 000 passations et 24 tests.
  - Contrôles à points fixes étendus jusqu'à la question 18.
- **2026-11-27** : lien d'introduction mis à jour vers `scenarios-simulation-r4-diag.md`, nouveau nom du document de scénarios.
- **2026-11-27** : lien d'introduction mis à jour vers `scenarios-simulation-r4.md`, qui a absorbé `scenarios-simulation-r4-diag.md`.
- **2026-11-27** : création du document, construit de façon itérative.
  - Il couvre les décisions, les définitions (θ_seuil, zone d'indifférence, indicateurs, faisabilité) et le cadre de simulation (tirages appariés, 8 variantes, 96 configurations).
  - Il détaille les phases 1 à 3 avec leurs tests (Clopper-Pearson, intersection-union, TOST), puis l'outillage, le plan d'exécution, les limites et les références.
