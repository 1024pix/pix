# Simulations de la règle R4 : paramétrages et scénarios

Ce document décrit le plan de simulation pour calibrer la règle d'arrêt anticipé **R4** dans deux contextes :

- la **certification v3**, avec un test de 20 questions ;
- le **diagnostic next-gen** : sur la branche `pix-25233-poc-diag-next-gen`, l'algorithme CAT de certification est branché sur des campagnes.

La règle : une fois `n_min` réponses données, le test s'arrête si les `k` dernières réponses sont des échecs (**R1**) **et** si P(θ < θ_seuil | réponses) ≥ 1 − α (**R3**).

Documents liés :

- [regle-r4-echecs-capacite.md](../rules/regle-r4-echecs-capacite.md) : étude de faisabilité, en particulier la section 3.3.4 sur les simulations synthétiques ;
- [implementation-r4-suivi.md](../rules/implementation-r4-suivi.md) : état de l'implémentation ;
- [plan-validation-r4-diag.md](../plan/plan-validation-r4-diag.md) : **critères et tests statistiques de validation de R4** pour le diagnostic, et socle commun des simulations ;
- [plan-validation-questions-imposees.md](../plan/plan-validation-questions-imposees.md) : **critères et tests des questions imposées** du profil cible, seules puis avec R4. Ce document-ci décrit le cadre et les scénarios ; les deux plans de validation fixent ce qu'il faut prouver.

## Sommaire

1. [Contextes et hypothèses](#1-contextes-et-hypothèses)
2. [Conséquences d'un test de 20 questions](#2-conséquences-dun-test-de-20-questions)
3. [Paramètres existants : à garder, changer ou arbitrer](#3-paramètres-existants--à-garder-changer-ou-arbitrer)
4. [Méthode : simuler une fois, évaluer a posteriori](#4-méthode--simuler-une-fois-évaluer-a-posteriori)
5. [Paramétrages de R4](#5-paramétrages-de-r4)
6. [Scénarios de candidats](#6-scénarios-de-candidats)
7. [Banque et profil cible](#7-banque-et-profil-cible)
8. [Indicateurs et critères d'acceptation](#8-indicateurs-et-critères-dacceptation)
9. [Plan d'exécution](#9-plan-dexécution)
10. [Points relevés dans le code du diagnostic](#10-points-relevés-dans-le-code-du-diagnostic)
11. [Limites](#11-limites)
12. [Questions ouvertes](#12-questions-ouvertes)

---

## 1. Contextes et hypothèses

### 1.1 Ce qui distingue les deux contextes

| Sujet | Certification v3 | Diagnostic next-gen |
|---|---|---|
| Paramètres de l'algorithme | Version de certification | **Version rattachée au profil cible** de la campagne (table `target_profile_version`, au plus une version par profil) |
| Paramètres de R4 | Lus depuis la base sur la branche du diagnostic (`challengesConfiguration` transmise en entier). ⚠️ **Perdus** à la mise à jour d'une version ou à la création d'un brouillon ([section 10](#10-points-relevés-dans-le-code-du-diagnostic)) | Idem |
| Banque de questions | Questions calibrées de la version | Les mêmes (`findActiveFlashCompatible({ locale, version })`) |
| Sélection | Règles existantes | + **questions imposées dans les acquis du profil cible**, aux positions de `questionNumberToPickFromSkillList` |
| Capacité de départ | `defaultCandidateCapacity`, ou capacité connue | **Toujours `defaultCandidateCapacity`** (pas d'`initialCapacity` transmis) |
| Fin du test | `maximumAssessmentLength`, R4, abandon | `maximumAssessmentLength`, R4 |
| Résultat | Score, niveau, **rejet sous −4,67** | **Aucun résultat calculé** : seules les réponses sont enregistrées |
| Minimum de réponses | `minimumAnswersRequiredToValidateACertification` (m) | Pas d'équivalent |
| θ_seuil | −4,67 (borne de rejet) | À définir ([section 5.1](#51-le-seuil-θ_seuil)) |

### 1.2 Certification v3

#### Test

- **20 questions au maximum** (`maximumAssessmentLength` = 20).
- **16 compétences** dans le référentiel cœur. Cette hypothèse est à vérifier sur la version utilisée, car le calcul de la [section 2.1](#21-combien-de-passages-par-compétence-) en dépend.
- **Pas de passage obligatoire par toutes les compétences** : l'algorithme peut ne jamais poser de question sur certaines compétences.
- **5 questions d'écart** entre deux questions d'une même compétence : 6 questions consécutives portent toujours sur 6 compétences différentes.
- Un minimum de réponses pour valider une certification, noté **m**, avec **m < 20**. Sa valeur est à fixer dans la version (voir [section 3](#3-paramètres-existants--à-garder-changer-ou-arbitrer)).

#### Banque de questions

- Les difficultés vont de **−7 à 8**.
- La banque contient donc des questions faciles bien en dessous de la borne basse du premier niveau (−4,67). On est dans le cas de la **banque « large »** de l'étude (section 3.3.4) : les candidats faibles réussissent de temps en temps une question facile, et leurs séries d'échecs restent courtes. La condition « k échecs » **filtre réellement** les faux arrêts.
- ⚠️ Avec 5 questions d'écart, un candidat faible ne reçoit que des questions faciles si celles-ci sont réparties sur **au moins 6 compétences** (voir [section 2](#2-conséquences-dun-test-de-20-questions)). Ce qui compte, c'est donc le **nombre de compétences** qui contiennent des questions faciles.

#### Configuration de l'algorithme

Les paramètres viennent de la version cœur des seeds, avec une longueur ramenée à 20.

| Paramètre | Valeur |
|---|---|
| `maximumAssessmentLength` | **20** |
| `defaultCandidateCapacity` | −3 |
| `variationPercent` | 0,5 |
| `limitToOneQuestionPerTube` | `true` |
| `enablePassageByAllCompetences` | **`false`** |
| `challengesBetweenSameCompetence` | **5** |
| `defaultProbabilityToPickChallenge` | 51 |
| `minimumAnswersRequiredToValidateACertification` | m < 20, à définir |
| Grille du postérieur (`flash.js`) | 80 points de −9 à 8,775, pas de 0,225 |

#### Niveaux (seeds, version cœur)

| Niveau | Borne basse | Borne haute |
|---|---|---|
| 0 | −4,67 | −1,4 |
| 1 | −1,4 | −0,519 |
| 2 | −0,519 | 0,6 |
| 3 | 0,6 | 1,5 |
| 4 | 1,5 | 2,25 |
| 5 | 2,25 | 3,1 |
| 6 | 3,1 | 4 |
| 7 | 4 | 8 |

Sous −4,67, la certification est **rejetée** (`reachedMeshIndex === null`). Les bornes de production peuvent différer : il faut les reprendre de la version réellement utilisée avant de lancer la campagne.

### 1.3 Diagnostic next-gen

#### Ce que la branche ajoute

Commits de `pix-25233-poc-diag-next-gen` ajoutés aux 10 commits de R4 :

| Commit | Contenu |
|---|---|
| `73702e22bd` | Nouvelle règle de sélection `FlashAssessmentAlgorithmSomeQuestionFromSkillListRule` |
| `3649c9c000` | La version transmet toute sa `challengesConfiguration` à `FlashAssessmentAlgorithmConfiguration` |
| `4b58c41acf` | Table `target_profile_version` : un profil cible est rattaché à une version (au plus une) |
| `c7141303b5` | `versionRepository.getByCampaignId` : campagne → profil cible → version |
| `d9fe0e00e7` | Méthode d'évaluation `IRT` : `get-next-challenge-for-campaign-assessment` utilise `FlashAssessmentAlgorithm` |
| `db6f7173a8` | Les acquis du profil cible (`targetSkills`) sont transmis aux règles |
| `a6a51d1e42` | Les réponses d'une évaluation `IRT` sont enregistrées |
| `18027dbdf4` | Retrait du type d'évaluation `DIAG` : seule la méthode `IRT` reste |

#### La règle des acquis du profil cible

- Aux positions listées dans `questionNumberToPickFromSkillList` (par exemple [1, 2, 3]), l'algorithme ne garde que les questions dont l'acquis appartient au profil cible.
- Si aucune question ne correspond, il revient à toutes les questions disponibles et écrit un avertissement (`logger.warn`).
- R4 est évaluée **avant** les règles de sélection.
- **Ordre des règles** (`FlashAssessmentAlgorithm.js`) : une question par sujet → acquis non répondus → passage par toutes les compétences → **écart entre deux questions d'une même compétence** → **acquis du profil cible**.
  - La règle des acquis ne choisit donc que parmi des questions de compétences absentes des 5 dernières réponses.
  - La règle d'écart n'est pas stricte non plus : si elle ne laisse aucune question, elle renvoie toutes les questions disponibles.
  - **Conséquence** : la règle d'écart exclut les compétences des 5 dernières réponses, donc deux positions imposées doivent être espacées d'**au moins 6** pour qu'une même compétence redevienne disponible. Avec les positions [4, 9, 14, 19] (espacées de 5) et un profil d'une seule compétence, seules les questions 4 et 14 viennent du profil : avant la question 9, les 5 dernières réponses sont les questions 4 à 8, et la compétence du profil est encore exclue. Aux questions 9 et 19, la règle des acquis revient à toutes les questions, avec un simple avertissement. Avec 2 compétences ou plus, les 4 positions sont servies, en alternant.
  - Une position « imposée » ne garantit donc pas une question du profil : les simulations doivent distinguer les deux ([section 4](#4-méthode--simuler-une-fois-évaluer-a-posteriori)).

#### Hypothèses de départ

Valeurs à confirmer avec l'équipe du diagnostic et la psychométrie. Les variantes retenues pour la validation sont dans [plan-validation-r4-diag.md](../plan/plan-validation-r4-diag.md).

| Paramètre | Valeur proposée | Pourquoi |
|---|---|---|
| `maximumAssessmentLength` | **20** | Longueur retenue pour le diagnostic |
| `defaultCandidateCapacity` | −3, variante −6 | Seule façon de faire varier le départ |
| `variationPercent` | 0,5, variante 0 (sans capage) | Voir [capage-vs-variance-a-priori.md](../../ideas/capage-vs-variance-a-priori.md) : avec 0,5, il faut 3 à 4 questions de plus aux bons candidats pour être bien estimés |
| `questionNumberToPickFromSkillList` | [L/4 − 1 ; 2L/4 − 1 ; 3L/4 − 1 ; L − 1] avec L = `maximumAssessmentLength`, soit **[4, 9, 14, 19]** pour 20 questions ; variante `null` | Valeur choisie pour la simulation (2026-11-27), **à confirmer par l'équipe du diagnostic** : la branche ne définit aucune valeur réelle, seulement des exemples dans les tests ([1, 4], [2], [3]). Pour une longueur non multiple de 4 : **arrondi inférieur** (⌊L/4⌋ − 1, ⌊2L/4⌋ − 1, ⌊3L/4⌋ − 1, L − 1), par exemple [3, 8, 12, 17] pour 18. Écart de 5 entre positions conservé (décision du 2026-11-27) |
| `challengesBetweenSameCompetence` | 5 | Repris de la certification |
| `limitToOneQuestionPerTube` | `false` | Choix de l'équipe pour le diagnostic. Effet : un même sujet peut revenir dans le test, ce qui laisse plus de questions disponibles à la règle des acquis et aux candidats faibles |
| `enablePassageByAllCompetences` | `false` | Le profil cible couvre souvent peu de compétences |
| Profils cibles | Synthétiques : facile, difficile, étroit ([section 7.3](#73-profils-cibles-diagnostic)) | La règle des acquis dépend directement du profil |

---

## 2. Conséquences d'un test de 20 questions

Cette section vaut pour les deux contextes, avec 16 compétences et 5 questions d'écart. En diagnostic, le profil cible peut réduire le nombre de compétences utiles : voir le scénario SL4 ([section 6.3](#63-scénarios-liés-au-profil-cible-diagnostic)).

- **Pas de tour des compétences imposé.** Sans `enablePassageByAllCompetences`, l'algorithme choisit les questions les plus informatives au niveau de θ̂, sous deux contraintes seulement :
  - une question par sujet (`limitToOneQuestionPerTube`), en certification ;
  - **5 questions d'écart** entre deux questions d'une même compétence.
- **Le ciblage est meilleur pour les candidats faibles.** L'algorithme n'est plus obligé de poser une question dans une compétence sans question facile. Les échecs « artificiels » liés à une compétence imposée disparaissent largement, et une série d'échecs reflète mieux le niveau réel du candidat : R1 devient un déclencheur plus fiable.
- **Mais il faut au moins 6 compétences avec des questions faciles.** Avec 5 questions d'écart, 6 questions consécutives portent toujours sur 6 compétences différentes. Si les questions faciles sont concentrées dans c compétences, un candidat faible reçoit au plus c questions faciles sur 6 consécutives quand c < 6. Les autres sont trop dures, ce qui recrée des échecs artificiels. La règle n'est contournée que si **toutes** les questions restantes de la banque appartiennent aux 5 dernières compétences : en pratique, jamais.
- **Il faut aussi assez de sujets faciles.** Une même compétence peut revenir jusqu'à 4 fois (voir [section 2.1](#21-combien-de-passages-par-compétence-)), à condition d'avoir 4 sujets différents adaptés au niveau du candidat. Pour qu'un candidat faible reçoive 20 questions faciles, il faut au moins 20 sujets faciles répartis sur au moins 6 compétences.
- **La couverture du référentiel n'est plus garantie.** Plusieurs compétences ne sont jamais évaluées (voir [section 2.1](#21-combien-de-passages-par-compétence-)). C'est un choix de conception à assumer, indépendant de R4, à valider avec la psychométrie.
- **Le gain maximal de R4 est de 20 − n_min questions.** Avec n_min = 8, on économise au plus 12 questions ; avec n_min = 12, au plus 8. R4 n'a d'intérêt que si n_min reste nettement sous 20.
- **θ̂ est peu précis.** Avec peu de réponses, `errorRate` reste élevé : R3 atteint plus difficilement le niveau de confiance. C'est elle, plus que k, qui limitera les arrêts.
- **Les contrôles sont peu nombreux.** Entre n_min et 20, il y a peu de contrôles, donc peu d'inflation des faux arrêts due aux contrôles répétés. En revanche, l'a priori recentré rend toujours le postérieur trop confiant.
- **Le départ pèse lourd.** Il y a peu de réponses pour s'éloigner de la capacité de départ : la variante de départ ([section 6.4](#64-variantes-de-départ)) a un effet sensible.

### 2.1 Combien de passages par compétence ?

**Hypothèses :** 16 compétences, 20 questions, 5 questions d'écart entre deux questions d'une même compétence, pas de passage obligatoire par toutes les compétences.

#### Résultats exacts

| Grandeur | Valeur | Raison |
|---|---|---|
| Passages moyens par compétence | **exactement 1,25** | 20 questions réparties sur 16 compétences, quel que soit le mode de sélection |
| Passages maximum sur une compétence | **4** | Au plus une question toutes les 6 positions : par exemple aux questions 1, 7, 13 et 19. Un 5e passage demanderait 25 questions |
| Compétences distinctes vues, au minimum | **6** | 6 questions consécutives portent toujours sur 6 compétences différentes |
| Compétences distinctes vues, au maximum | **16** | Toutes les compétences : 20 questions suffisent à les couvrir |

La moyenne de 1,25 ne dit rien de la répartition : tout dépend de la façon dont l'algorithme choisit les compétences.

#### Simulation de la répartition

Méthode : 200 000 tirages de Monte-Carlo. À chaque question, on tire une compétence parmi celles qui ne figurent pas dans les 5 dernières, selon trois modèles de préférence :

- **uniforme** : toutes les compétences ont le même poids, ce qui correspond à des questions informatives réparties également ;
- **hétérogène** : des poids décroissants (0,8ⁱ), car certaines compétences offrent plus de questions proches du niveau du candidat ;
- **concentré** : 4 compétences ont un poids 10 fois plus élevé, par exemple parce qu'elles concentrent les questions faciles et que le candidat est faible.

| Modèle | Compétences distinctes vues (moyenne, P5 à P95) | Compétences jamais vues | Maximum de passages sur une compétence (moyenne) |
|---|---|---|---|
| Uniforme | 13,4 (12 à 15) | 2,6 | 2,6 |
| Hétérogène | 11,3 (10 à 13) | 4,7 | 3,0 |
| Concentré | 11,2 (10 à 13) | 4,8 | 3,2 |

Répartition du nombre de passages par compétence :

| Modèle | 0 passage | 1 passage | 2 passages | 3 passages | 4 passages |
|---|---|---|---|---|---|
| Uniforme | 16,5 % | 46,6 % | 32,4 % | 4,5 % | 0,0 % |
| Hétérogène | 29,3 % | 30,8 % | 26,1 % | 13,4 % | 0,4 % |
| Concentré | 29,9 % | 34,9 % | 16,7 % | 17,2 % | 1,2 % |

#### Lecture

- **En moyenne, on passe 1,25 fois par compétence.** Mais même dans le cas le plus favorable (modèle uniforme), **environ 17 % des compétences ne sont jamais évaluées**, soit 2 à 3 compétences sur 16, et plus d'un tiers sont vues 2 fois ou plus.
- **Plus l'algorithme a de préférences, plus la couverture se dégrade.** Pour un candidat faible, dont les questions faciles se trouvent dans quelques compétences, on peut s'attendre à 5 compétences jamais vues et à quelques compétences vues 3 ou 4 fois.
- **Conséquence pour R4 :** les séries d'échecs d'un candidat faible se concentrent sur les compétences où il existe des questions à son niveau. Si moins de 6 compétences en contiennent, la règle des 5 questions d'écart impose régulièrement des questions trop dures. C'est le cas du modèle concentré, où seules 4 compétences sont favorisées : au moins 2 questions sur 6 tombent alors dans des compétences moins adaptées. La mesure de couverture de la [section 7](#7-banque-et-profil-cible) doit vérifier ce point.
- **Limite du calcul :** ce modèle ignore deux contraintes qui réduisent encore les répétitions possibles. Une compétence ne peut revenir que si elle a encore des sujets non utilisés, et le choix réel se fait parmi les 5 questions les plus informatives, avec une probabilité de 51 % pour la première. La répartition réelle doit être mesurée sur les passations simulées (indicateur de couverture, [section 8.1](#81-indicateurs)).

---

## 3. Paramètres existants : à garder, changer ou arbitrer

| Paramètre | Valeur | Décision | Pourquoi |
|---|---|---|---|
| `maximumAssessmentLength` | 20 | Hypothèse | Dans le simulateur, `stopAtChallenge: 20` permet de simuler 20 questions à partir d'une version existante, sans en créer une nouvelle |
| `minimumAnswersRequiredToValidateACertification` (certification) | m < 20 | **À arbitrer** | Avec la valeur actuelle de 20, seul un test complet serait valide : aucun abandon et aucun arrêt par R4 ne le seraient. m doit être < 20. C'est aussi la valeur de référence pour n_min. Un test arrêté par R4 avec moins de m réponses serait valide, alors qu'un abandon avec moins de m réponses est rejeté. Il faut une décision de la psychométrie et du juridique : soit n_min ≥ m, soit une justification écrite de l'écart. Sans objet en diagnostic |
| `enablePassageByAllCompetences` | `false` | **Hypothèse, à valider** | Le ciblage est meilleur et les échecs dus à une compétence imposée disparaissent. En contrepartie, environ 24 à 37 % des compétences ne sont jamais évaluées ([section 2.1](#21-combien-de-passages-par-compétence-)). La psychométrie doit valider ce choix pour la validité du contenu |
| `challengesBetweenSameCompetence` | 5 | **Garder** | C'est la seule contrainte de diversité qui reste : elle limite une compétence à 3 passages au maximum et améliore un peu la couverture. Il faut au moins 6 compétences avec des questions faciles pour qu'elle ne pénalise pas les candidats faibles |
| `limitToOneQuestionPerTube` | `true` en certification, `false` en diagnostic | **Garder** en certification | Il assure la diversité des questions. Il intervient peu, puisqu'on ne revient presque jamais sur une compétence |
| `defaultCandidateCapacity` | −3 | **Garder, tester les variantes** | Un départ plus bas accélère l'arrivée de θ̂ dans la zone de R4, mais allonge le test des autres candidats. En diagnostic, c'est la seule façon de faire varier le départ |
| `variationPercent` | 0,5 | **Garder** pour R4 | Il ne freine pas θ̂ dans les zones basses : la marge dépasse 1,5 à θ̂ = −3. Il freine en revanche les bons candidats ([capage-vs-variance-a-priori.md](../../ideas/capage-vs-variance-a-priori.md)) |
| `defaultProbabilityToPickChallenge` | 51 | **Garder** | Le tirage se fait parmi les 5 questions les plus informatives : effet négligeable sur les séries d'échecs |
| `questionNumberToPickFromSkillList` (diagnostic) | [4, 9, 14, 19] (formule en L/4) | **À simuler** | Impose des questions du profil cible, potentiellement trop dures pour un candidat faible : source d'échecs « imposés » ([section 6.3](#63-scénarios-liés-au-profil-cible-diagnostic)) |
| A priori recentré, variance 1,5 (`flash.js`, codé en dur) | — | **Ne pas toucher dans le cadre de R4** | C'est la cause du postérieur trop confiant. Le corriger changerait la capacité de tous les candidats, donc le scoring et les bornes de niveaux. On fixe plutôt `earlyStopConfidence` par simulation |
| `ERROR_RATE_CLASS_INTERVAL` (`flash.js`) | 9/80 | **À signaler dans un ticket** | La correction de Sheppard utilise la moitié du pas de la grille (18/80) : elle est 4 fois trop faible. L'effet sur `errorRate` est négligeable, mais c'est incohérent avec la grille |

---

## 4. Méthode : simuler une fois, évaluer a posteriori

R4 ne modifie pas la sélection des questions avant le pas où elle se déclenche. Une passation arrêtée au pas t est donc **identique**, jusqu'à t, à la même passation menée jusqu'au bout. C'est vrai aussi avec la règle des acquis du profil cible, puisque R4 est évaluée avant les règles de sélection.

On procède en deux temps :

1. **Simuler des passations complètes**, avec R4 désactivée. À chaque question, on enregistre `answerStatus`, `capacity` et `errorRate`. En diagnostic, on note aussi si la question a été **imposée** par la règle des acquis.
2. **Appliquer chaque paramétrage a posteriori** sur ces historiques, avec les fonctions pures de `early-stop.js`. Pour chaque passation et chaque paramétrage, on cherche le premier pas t où `shouldStopEarly` renvoie `true`.

Avantages :

- **une seule campagne de simulation** pour toute la grille de paramètres ;
- les paramétrages sont comparés **sur les mêmes passations**, ce qui donne des comparaisons appariées, sans bruit entre configurations ;
- on connaît, pour chaque passation arrêtée, la capacité qu'aurait obtenue le candidat en allant jusqu'au bout. Cela mesure directement les **rattrapages**.
- **une passation de 20 questions contient celle de 16** : dans la sélection, `maximumAssessmentLength` ne sert qu'à décider si le test est fini. **Écart assumé** : quand la règle des acquis est active, ses positions dépendent de la longueur (formule en L/4) ; une passation de 16 questions imposerait [3, 7, 11, 15]. Pour ne pas refaire de simulations, on tronque quand même les passations de 20 : une passation tronquée à 16 a les positions imposées [4, 9, 14], et non celles de la formule. Les résultats à 16 sont étiquetés ainsi et restent descriptifs ; la validation se fait à 20. On simule donc à 20, et toute longueur inférieure s'obtient en tronquant les historiques, y compris pour les passations obtenues par la route (`stopAtChallenge: 20`).

Le détail des réductions (série de validation commune aux phases, condition « sans règle » partagée entre profils, embranchement pour `variationPercent`) est dans [plan-validation-r4-diag.md](../plan/plan-validation-r4-diag.md) §3.4.

### 4.1 Appel du simulateur (certification)

L'appel est réservé aux super-admins. La réponse est au format NDJSON : une ligne par passation.

```json
POST /api/scenario-simulator
{
  "versionId": <id de la version cœur>,
  "locale": "fr-fr",
  "capacity": -5,
  "numberOfIterations": 500,
  "stopAtChallenge": 20,
  "accessibilityAdjustmentNeeded": false
}
```

Chaque ligne contient `simulationReport[]`, avec pour chaque question : `difficulty`, `discriminant`, `answerStatus`, `capacity` et `errorRate`.

### 4.2 Ce que le simulateur ne sait pas faire (diagnostic)

| Manque | Détail | Effet |
|---|---|---|
| **Pas d'acquis transmis** | `AssessmentSimulatorSingleMeasureStrategy` appelle `getPossibleNextChallenges` sans `skills` | Si `questionNumberToPickFromSkillList` est renseigné, la règle fait `skills.map` sur `undefined` : **la simulation plante** |
| **Pas de profil cible** | La route prend un `versionId`, pas une campagne ni un profil cible | Il faut lui donner la version et la liste des acquis du profil séparément |
| **Pas de configuration surchargée** | On ne peut pas changer `maximumAssessmentLength`, `questionNumberToPickFromSkillList` ou `variationPercent` sans créer une version | Seul `stopAtChallenge` permet de raccourcir le test |
| **Aléa non initialisable** | `Math.random` dans le choix des questions et des réponses | Pas de tirages appariés entre conditions, pas de rejeu à l'identique |

Deux options :

- **Option A : étendre la route** avec `targetProfileId` (ou `skillIds`) et une surcharge partielle de `challengesConfiguration`.
- **Option B : script dédié** qui instancie `FlashAssessmentAlgorithm` directement, avec le vrai code (`flash.js`, règles, `early-stop.js`), les questions calibrées de la version, les acquis du profil et un générateur à graine.
  - **C'est l'option recommandée** : un seul outil pour les deux contextes et pour les scénarios comportementaux ([section 6.2](#62-candidats-comportementaux)), que la route ne sait pas générer non plus.

### 4.3 Évaluation a posteriori (esquisse)

```js
import { shouldStopEarly } from '../src/certification/evaluation/domain/services/algorithm-methods/early-stop.js';

// report : historique d'une passation ; config : un paramétrage de la section 5
function findStopStep(report, config) {
  const answers = report.map(({ answerStatus }) => ({ isOk: () => answerStatus === 'ok' }));
  for (let t = 1; t < report.length; t++) {
    if (config.checkpoints && !config.checkpoints.includes(t)) continue;
    const { capacity, errorRate } = report[t - 1];
    if (shouldStopEarly({ answers: answers.slice(0, t), capacity, errorRate, ...config })) return t;
  }
  return null; // pas d'arrêt : passation complète
}
```

Le simulateur renvoie `capacity` et `errorRate` **après** la réponse t. C'est exactement ce que `getPossibleNextChallenges` calcule avant de choisir la question t + 1. Un arrêt à la dernière question ne fait rien gagner : on ne retient que les pas t inférieurs à la longueur du test.

---

## 5. Paramétrages de R4

### 5.1 Le seuil θ_seuil

| Contexte | θ_seuil | Justification |
|---|---|---|
| Certification | −4,67 | Borne de rejet : on n'arrête que des candidats qui seraient rejetés. Variantes −3 et −1,4 pour mesurer la sensibilité |
| Diagnostic | Capacité où la réussite moyenne, **par épreuve**, aux épreuves de niveau 1 de la version vaut **15 %** | Pas de rejet ni de niveau en diagnostic. Le seuil se raisonne par version de référentiel, pas par profil cible. Définition précise dans [plan-validation-r4-diag.md](../plan/plan-validation-r4-diag.md) §2.1 |

En diagnostic, n_min n'est plus contraint par un minimum de réponses.

### 5.2 Grille d'exploration

| Paramètre | Certification | Diagnostic |
|---|---|---|
| k (`earlyStopConsecutiveFailures`) | 2, 3, 4, 5 | 3, 4, 5 |
| n_min (`earlyStopMinimumLength`) | 6, 8, 10, 12, et m s'il n'en fait pas partie | 4, 6, 8, 10 |
| θ_seuil (`earlyStopCapacityThreshold`) | −4,67 ; −3 ; −1,4 | θ_seuil du diagnostic, fixe |
| 1 − α (`earlyStopConfidence`) | 0,80 ; 0,90 ; 0,95 ; 0,99 ; 0,995 | 0,80 ; 0,90 ; 0,95 ; 0,99 (repli : 0,995) |
| Fréquence de contrôle | à chaque question ; points fixes 8, 10, 12, 14, 16, 18 ; points fixes 8, 12, 16 | à chaque question ; points fixes 6, 8, 10, 12, 14, 16, 18 |
| Combinaisons | 4 × 4 × 3 × 5 × 3 = **720** (hors m) | 3 × 4 × 4 × 2 = **96**, dont 84 distinctes |

- Au-delà de k = 5, R1 ne se déclenche presque jamais avant 20 questions.
- En dessous de n_min = 6 en certification, θ̂ n'a pas le temps de quitter la zone de départ. En diagnostic, n_min descend à 4 : arrêter tôt un candidat clairement en difficulté est l'objectif principal.
- Le niveau de confiance nominal n'est pas calibré, à cause de l'a priori recentré : il faut le fixer empiriquement.
- En diagnostic, avec un contrôle aux points 6, 8, 10, 12, 14, 16, 18, n_min = 4 et n_min = 6 donnent le même résultat.

### 5.3 Paramétrages de référence

Configurations nommées, à présenter dans les comparaisons et les graphiques. En diagnostic, θ_seuil = −4,67 est remplacé par le θ_seuil du diagnostic.

| Id | Description | k | n_min | θ_seuil | 1 − α | Contrôle | Positions imposées (diagnostic) |
|---|---|---|---|---|---|---|---|
| **P0** | Référence : pas d'arrêt anticipé | — | — | — | — | — | — |
| **P1** | R1 seule | 4 | 8 | −4,67 | 10⁻⁶ ¹ | chaque question | — |
| **P2** | R3 seule (approchée) | 1 ² | 8 | −4,67 | 0,95 | chaque question | — |
| **P3** | R4 nominale | 3 | 8 | −4,67 | 0,95 | chaque question | — |
| **P4** | R4 prudente | 4 | 10 | −4,67 | 0,99 | chaque question | — |
| **P5** | R4 agressive | 2 | 6 | −4,67 | 0,90 | chaque question | — |
| **P6** | R4 alignée sur le minimum de réponses (certification) | 3 | m | −4,67 | 0,95 | chaque question | — |
| **P7** | R4 à points fixes | 3 | 8 | −4,67 | 0,95 | 8, 10, 12, 14, 16, 18 | — |
| **P8** | R4 à seuil haut (niveau 0 non atteint, certification) | 3 | 8 | −1,4 | 0,99 | chaque question | — |
| **PD1** | R4 nominale, sans questions imposées | 3 | 6 | θ_seuil diag | 0,95 | chaque question | `null` |
| **PD2** | R4 nominale, questions imposées réparties (formule) | 3 | 6 | θ_seuil diag | 0,95 | chaque question | [4, 9, 14, 19] |
| **PD3** | R4 nominale, questions imposées regroupées au début, pour comparaison | 3 | 6 | θ_seuil diag | 0,95 | chaque question | [1, 2, 3, 4] |

¹ Avec une confiance quasi nulle, la condition R3 est toujours vraie : on obtient R1 seule sans modifier le code.
² Avec k = 1, il suffit que la dernière réponse soit un échec : c'est une approximation de R3 seule, car R3 n'est vérifiée qu'après un échec.

---

## 6. Scénarios de candidats

### 6.1 Candidats « modèle » (réponses tirées selon le 2PL)

Chaque réponse est tirée avec P(réussite) = 1 / (1 + exp(−a(θ − b))) (`pickAnswerStatusForCapacity`). Le paramètre `capacity` de la route fixe le θ réel du candidat.

| Id | θ réel | Résultat attendu sur 20 questions (certification) | Ce qu'on attend de R4 |
|---|---|---|---|
| C1 | −8 | rejeté | arrêt quasi systématique, dès n_min |
| C2 | −7 | rejeté | arrêt quasi systématique |
| C3 | −6 | rejeté | arrêt fréquent (≥ 60 %) |
| C4 | −5,5 | rejeté | arrêt majoritaire |
| C5 | −5 | rejeté | arrêt possible, mais pas exigé |
| C6 | **−4,67** | **au seuil** | **faux arrêts à mesurer : c'est le point critique** |
| C7 | −4,3 | niveau 0 | arrêt = faux arrêt |
| C8 | −4 | niveau 0 | arrêt = faux arrêt |
| C9 | −3,5 | niveau 0 | quasiment jamais d'arrêt |
| C10 | −3 | niveau 0 | jamais d'arrêt |
| C11 | −2 | niveau 0 | jamais d'arrêt |
| C12 | −1,4 | seuil niveau 0/1 | jamais, sauf avec P8 |
| C13 | 0 | niveau 2 | jamais |
| C14 | 2 | niveau 4 | jamais |
| C15 | 4 | niveau 7 | jamais |

- La route accepte `capacity` entre −8 et 8.
- **En diagnostic**, la colonne « résultat attendu » se lit par rapport au θ_seuil du diagnostic, et non par rapport au rejet et aux niveaux. Le plan de validation remplace cette grille de θ par des points placés autour de θ_seuil (θ_seuil ± multiples de δ).
- **Volume :** 500 passations par θ réel, soit 7 500 passations. Près du seuil (−5, −4,67 et −4,3 en certification), on monte à **2 000 passations** :
  - l'intervalle de confiance d'un taux de faux arrêts d'environ 5 % fait alors ± 1 point ;
  - avec seulement 20 réponses, les écarts entre paramétrages sont bruités.

### 6.2 Candidats « comportementaux »

Ces scénarios ne suivent pas le modèle 2PL. Ce sont les situations où R4 risque d'être injuste. La route actuelle ne sait générer que des réponses 2PL : ils demandent le script dédié ([section 4.2](#42-ce-que-le-simulateur-ne-sait-pas-faire-diagnostic)).

| Id | Scénario | Modèle de réponse | Risque testé |
|---|---|---|---|
| S1 | **Démarrage difficile** (stress, prise en main) | θ = −2, mais les 4 premières réponses sont forcées en échec | Arrêt d'un candidat de niveau 0 sur un faux départ : quel n_min minimum ? |
| S2 | **Série malchanceuse en cours de test** | θ = −4, puis 3 échecs forcés aux questions 7 à 9 | Robustesse de la condition sur la capacité face à une série isolée |
| S3 | **Décrochage** (abandon moral) | θ = 0 jusqu'à la question 6, puis échecs systématiques | Faut-il arrêter ? Un bon candidat qui décroche serait arrêté. En diagnostic, son résultat serait sous-estimé. C'est une question métier |
| S4 | **Réponses au hasard** | P(réussite) = 0,25, quelle que soit la question | Comportement face à un candidat qui ne lit pas les questions |
| S5 | **Questions passées** (`SKIPPED`) | θ = −3, et 30 % de réponses remplacées par `SKIPPED` | Impact du choix « `SKIPPED` = échec » (voir le suivi, section 3) |
| S6 | **Incident technique** | θ = −3, et 3 réponses consécutives `TIMEDOUT` ou `FOCUSEDOUT` aux questions 6 à 8 | Faut-il exclure ces statuts du compteur ? |
| S7 | **Questions faciles concentrées** (certification) | θ = −5, avec une banque où les questions de difficulté < −3 ne sont conservées que dans 4, puis 5, puis 6 compétences (filtre dans le script) | Effet de la règle des 5 questions d'écart : en dessous de 6 compétences faciles, des questions trop dures sont imposées et les séries d'échecs s'allongent |

En diagnostic, S7 est remplacé par SL2 et SL4 ci-dessous. Le plan de validation du diagnostic n'inclut aucun de ces scénarios : ils restent descriptifs.

### 6.3 Scénarios liés au profil cible (diagnostic)

| Id | Scénario | Mise en place | Risque testé |
|---|---|---|---|
| **SL1** | Questions imposées difficiles | Profil cible dont les acquis n'ont que des questions de difficulté > 0 ; positions [4, 9, 14, 19] ; θ = −2 | Espacées de 5, les positions imposées ne peuvent pas remplir R1 à elles seules : une série de k ≤ 5 échecs en contient au plus une. Mais chaque échec imposé peut **compléter** une série en cours. Cas particulier : la question 19, dernière imposée, peut déclencher un arrêt à la question 19, compté comme arrêt (1 question gagnée) |
| **SL2** | Profil cible sans question facile | Profil cible dont aucun acquis n'a de question sous −3 ; θ ∈ {−5, −3, −1} | Les échecs viennent du profil, pas du candidat : taux de faux arrêts comparé à PD1 |
| **SL3** | Acquis du profil absents de la banque de la version | Profil cible dont une partie des acquis n'a aucune question calibrée | La règle revient à toutes les questions (`logger.warn`) : vérifier qu'il n'y a pas d'effet sur R4, et compter les retours |
| **SL4** | Profil cible très étroit | Profil de 1 ou 2 compétences ; positions [4, 9, 14, 19] | La règle d'écart s'applique avant celle des acquis. Attendu : avec 1 compétence, 2 positions sur 4 servies par le profil (4 et 14) ; avec 2 compétences, les 4, en alternant. Mesurer la part des positions imposées réellement servies par le profil |

### 6.4 Variantes de départ

| Id | Capacité de départ | Intérêt |
|---|---|---|
| D1 | −3 (défaut) | Référence |
| D2 | −5 (certification), −6 (diagnostic) | Départ bas : θ̂ arrive plus vite dans la zone de R4. Vérifier qu'il n'y a pas plus de faux arrêts. En diagnostic, −6 est probablement très proche de θ_seuil : c'est la variante la plus risquée |
| D3 | 0 (certification) | Départ haut : θ̂ met plus de temps à descendre, et R4 peut ne jamais avoir le temps de se déclencher en 20 questions |

- En certification, la route n'accepte que des entiers pour `initialCapacity`.
- En diagnostic, le départ ne se change que par `defaultCandidateCapacity` dans la version.

---

## 7. Banque et profil cible

### 7.1 Variantes de banque

| Id | Banque | Comment l'obtenir | Intérêt |
|---|---|---|---|
| B1 | Complète, difficultés de −7 à 8 | Version cœur, locale `fr-fr` | Cas nominal |
| B2 | Accessibilité | `accessibilityAdjustmentNeeded: true` | Banque réduite : les questions faciles sont-elles toujours disponibles dans chaque compétence ? Il faut s'assurer que R4 ne traite pas les candidats avec aménagement différemment |
| B3 | Pauvre en questions faciles | Ne garder que les difficultés ≥ −3,5 (filtre dans le script) | Cas « banque pauvre » de l'étude : vérifier que k devient redondant et que les faux arrêts augmentent |
| B4 | Autre locale | `fr`, `en`, `nl`… | La couverture en questions faciles peut varier d'une langue à l'autre. En diagnostic, θ_seuil change aussi avec la langue |

### 7.2 Couverture de la banque

**Cette mesure est critique** et doit être faite avant la campagne. Avec 5 questions d'écart, ce qui compte est la **répartition des questions faciles entre les compétences** :

- pour chacune des 16 compétences et chaque banque (B1, B2, B4) : le nombre de questions **et de sujets** de difficulté < −4,67 et < −3 ;
- le **nombre de compétences** qui contiennent des questions sous −3. En dessous de 6, la règle des 5 questions d'écart impose des questions trop dures aux candidats faibles (scénario S7) ;
- le **nombre total de sujets faciles** : il en faut au moins 20 pour qu'un candidat faible ne reçoive que des questions à son niveau ;
- l'histogramme des difficultés par tranche de 1, de −7 à 8, par compétence ;
- dans les passations simulées : la difficulté moyenne des questions posées aux candidats C3 à C6.

### 7.3 Profils cibles (diagnostic)

Profils **synthétiques**, construits à partir des acquis de la version qui ont au moins une épreuve calibrée :

| Profil | Composition | Ce qu'il teste |
|---|---|---|
| **PS-facile** | Acquis de niveaux 1 et 2, sur au moins 6 compétences | Cas favorable |
| **PS-difficile** | Acquis de niveaux 5 à 8 | Questions imposées trop dures pour les candidats faibles |
| **PS-étroit** | Tous les acquis de 1 ou 2 compétences | Interaction avec l'écart de 5 questions entre deux questions d'une même compétence |

Pour chaque profil, mesurer :

- le nombre d'acquis du profil qui ont au moins une question calibrée dans la version ;
- la distribution des difficultés des questions de ces acquis (histogramme par tranche de 1) ;
- le nombre de questions de difficulté < θ_seuil + 1 dans ces acquis. S'il est nul, les questions imposées seront toujours trop dures pour un candidat faible (SL2) ;
- le nombre de compétences couvertes par le profil (SL4).

---

## 8. Indicateurs et critères d'acceptation

### 8.1 Indicateurs

Par paramétrage et par scénario :

| Famille | Indicateur |
|---|---|
| Efficacité | % de passations arrêtées ; longueur médiane et distribution ; questions économisées (au plus longueur − n_min) |
| Précision | **taux de faux arrêts** : arrêt d'un candidat dont le θ réel est ≥ θ_seuil |
| Précision | **taux de rattrapage** : parmi les passations arrêtées, part de celles dont la capacité **en fin de test** est ≥ θ_seuil |
| Précision | changement de résultat entre l'arrêt et la fin du test : rejeté ↔ niveau 0 en certification ; en diagnostic, \|Δθ̂\| tant que le résultat affiché n'est pas défini |
| Dynamique | distribution du pas d'arrêt t ; part des arrêts au premier contrôle possible (n_min) |
| Couverture | nombre de compétences distinctes vues par passation, et nombre de passages par compétence, à comparer à la [section 2.1](#21-combien-de-passages-par-compétence-) ; part des arrêts dont la série d'échecs contient une question beaucoup plus dure que θ̂ (par exemple difficulté > θ̂ + 2) |
| Équité | les mêmes indicateurs pour B2 (accessibilité) par rapport à B1 |
| **Questions imposées** (diagnostic) | part des arrêts dont la série de k échecs contient au moins une question imposée par la règle des acquis |
| **Couverture du profil** (diagnostic) | nombre d'acquis du profil cible vus avant l'arrêt, comparé à une passation complète |
| **Retours à toutes les questions** (diagnostic) | nombre de fois où la règle des acquis ne trouve aucune question (SL3) |

### 8.2 Courbes à produire

- **Courbe d'arrêt** : % d'arrêts en fonction du θ réel, une courbe par paramétrage de référence. C'est l'équivalent d'une courbe caractéristique d'opération.
- **Compromis** : questions économisées en moyenne sous le seuil en fonction du taux de faux arrêts au-dessus, un point par combinaison de la grille. On retient les configurations situées sur la frontière de Pareto.
- **Sensibilité** : effet de k et de 1 − α, à n_min et θ_seuil fixés (carte de chaleur des faux arrêts au seuil).

### 8.3 Critères d'acceptation : certification (à valider par la psychométrie)

| Critère | Seuil proposé |
|---|---|
| Faux arrêts au seuil (C6, θ = −4,67) | ≤ 5 % |
| Faux arrêts en niveau 0 (C7 à C9, θ ≥ −4,3) | ≤ 1 % |
| Arrêts pour θ ≤ −6 (C1 à C3) | ≥ 60 % |
| Rattrapage parmi les arrêts | ≤ 2 % |
| Écart de faux arrêts entre B2 et B1 | ≤ 1 point |
| Gain médian pour les candidats arrêtés | ≥ 4 questions |

- Si aucune combinaison ne remplit tous les critères, c'est le critère de **faux arrêts** qui prime sur le gain.
- **Critère de pertinence :** si la meilleure configuration conforme économise moins de 3 questions en moyenne aux candidats C1 à C5, R4 n'apporte pas assez sur un test de 20 questions. Il vaut mieux alors ne pas l'activer, ce qui évite d'avoir à expliquer un arrêt anticipé aux candidats.

### 8.4 Critères d'acceptation : diagnostic

Les critères du diagnostic sont formalisés, avec leurs tests statistiques, dans [plan-validation-r4-diag.md](../plan/plan-validation-r4-diag.md) pour R4 et dans [plan-validation-questions-imposees.md](../plan/plan-validation-questions-imposees.md) pour les questions imposées :

- borne haute unilatérale à 95 % (Clopper-Pearson) des faux arrêts ≤ **1 %** à θ_seuil + δ ;
- borne basse unilatérale à 95 % des arrêts ≥ **80 %** à θ_seuil − δ ;
- une seule configuration qui passe sur toutes les variantes de version (test d'intersection-union) ;
- sélection sur une simulation de réglage, validation sur une simulation séparée.

Indicateurs complémentaires, descriptifs :

- arrêts dus aux questions imposées : au-delà de 10 % des arrêts, exclure ces questions du compteur de R1 ;
- en diagnostic, le gain recherché est surtout **d'épargner une série d'échecs** au candidat faible, plus que de gagner du temps.

### 8.5 Repères de l'étude

Ces repères ont été obtenus sur un test de **32 questions** (banque large synthétique, contrôle à chaque question, n_min = 8, 1 − α = 0,95). Ils ne sont pas transposables tels quels : sur 20 questions, on attend des taux d'arrêt **plus faibles**, car il y a moins de contrôles et un `errorRate` plus élevé.

| θ réel | R3 seule | R4, k = 3 | R4, k = 6 |
|---|---|---|---|
| −6 | 100 % | 97 % | 24 % |
| −5 | 63 % | 40 % | 3 % |
| −4,67 | 12 % | 4 % | 1 % |

---

## 9. Plan d'exécution

### 9.1 Certification

| Étape | Contenu | Sortie |
|---|---|---|
| 0 | Vérifier le nombre de compétences, fixer m et valider l'absence de passage obligatoire par toutes les compétences avec la psychométrie | Hypothèses de la section 1.2 confirmées |
| 1 | Mesurer la couverture de la banque ([section 7.2](#72-couverture-de-la-banque)) | Questions et sujets faciles par compétence ; nombre de compétences avec des questions faciles (≥ 6 ?) |
| 2 | Campagne 2PL : C1 à C15 × B1, départ D1, `stopAtChallenge: 20` | ≈ 12 000 passations complètes en NDJSON |
| 3 | Évaluation a posteriori de la grille ([section 5.2](#52-grille-dexploration)) | Tableau des 720 combinaisons × 15 θ |
| 4 | Sélection : frontière de Pareto, puis critères de la section 8.3 et critère de pertinence | 2 ou 3 configurations candidates, ou décision de ne pas activer R4 |
| 5 | Robustesse des candidates : B2, B3, B4, D2, D3 | Indicateurs par variante |
| 6 | Scénarios comportementaux S1 à S7 (script dédié) | Taux d'arrêt par scénario ; questions métier à trancher (S3, S5, S6) |
| 7 | Rejeu sur les passations réelles (section 3.5 de l'étude) | Validation finale : seule cette étape fait foi |

Un script qui lit le NDJSON du simulateur et applique `findStopStep` ([section 4.3](#43-évaluation-a-posteriori-esquisse)) à chaque combinaison suffit pour les étapes 2 à 4.

### 9.2 Diagnostic

La validation est découpée en deux plans, qui partagent leurs simulations. L'ordre d'exécution détaillé et sa justification sont dans [plan-validation-r4-diag.md](../plan/plan-validation-r4-diag.md) §5. En résumé :

| Étape | Plan | Contenu | Sortie |
|---|---|---|---|
| 1 | Commun | Export de la banque ; θ_seuil, σ, δ ; socle de simulation ; correction des points bloquants de la [section 10](#10-points-relevés-dans-le-code-du-diagnostic) | θ_seuil, δ ; simulation reproductible et appariée |
| 2 | R4 | Faisabilité, sur le début de la série de réglage | Décision de continuer |
| 3 | R4 | Réglage et sélection | Configuration retenue |
| 3 bis | Questions imposées | En parallèle : profils synthétiques, partie A (effet sur l'estimation) | Tests d'équivalence |
| 4 | R4 | Validation de R4 seule | 8 tests |
| 5 | Questions imposées | Partie B : R4 retenue avec les questions imposées | 24 tests |
| 6 | Descriptif | Scénarios SL1 à SL4, puis S1 à S6 | Taux d'arrêt par scénario, décisions métier |

---

## 10. Points relevés dans le code du diagnostic

| Point | Où | Effet | Gravité |
|---|---|---|---|
| Le builder de test met `questionNumberToPickFromSkillList: null`, mais le schéma Joi n'accepte pas `null` (`Joi.array()` sans `.allow(null)`) | `build-version.js` et `FlashAssessmentAlgorithmConfiguration.js` | `"questionNumberToPickFromSkillList" must be an array` : vérifié avec Joi. Tout `domainBuilder.buildVersion()` sans surcharge devrait lever une erreur | **À vérifier en lançant les tests** |
| Le simulateur ne transmet pas `skills` | `AssessmentSimulatorSingleMeasureStrategy.js` | Plantage si `questionNumberToPickFromSkillList` est renseigné | Bloquant pour la simulation |
| `new FlashAssessmentAlgorithmConfiguration(challengesConfiguration)` reçoit tout le JSON de la base, avec `allowUnknown: false` | `version-repository.js` (`_toDomain`) | Une clé inconnue dans la `challengesConfiguration` d'une version existante ferait échouer la lecture de cette version, y compris en certification | À vérifier sur les données de production |
| La règle des acquis ne vérifie pas que `questionNumberToPickFromSkillList` est compatible avec `maximumAssessmentLength` | `FlashAssessmentAlgorithmConfiguration.js` | Une position supérieure à la longueur du test est ignorée sans message | Mineur |
| Pas d'`initialCapacity` en diagnostic | `get-next-challenge-for-campaign-assessment.js` | Tous les candidats partent de `defaultCandidateCapacity` | Choix à confirmer |
| Le type `DIAG` a été retiré (`18027dbdf4`) et **aucun code n'attribue plus la méthode `IRT`** | `Assessment.js` (`computeMethodFromType`) | Le chemin `IRT` de `get-next-challenge-for-campaign-assessment` n'est atteint que si l'évaluation a `method = 'IRT'` en base, mis à la main. Sans incidence sur la simulation, qui n'utilise pas ce chemin | À suivre |
| `Version.update()` et `Version.buildDraftFromActiveVersion()` reconstruisent la configuration avec les 7 paramètres historiques seulement | `certification/configuration/domain/models/Version.js` | Les paramètres de R4 et `questionNumberToPickFromSkillList` sont **perdus** quand on met à jour une version depuis l'admin ou qu'on crée un brouillon à partir de la version active. Il faut les écrire directement en base pour les simulations, et corriger avant tout usage réel | Important |
| La règle des acquis s'applique après la règle d'écart entre compétences | `FlashAssessmentAlgorithm.js` (`availableRules`) | Avec un profil étroit, les positions imposées ne sont pas servies par le profil, avec un simple avertissement ([section 1.3](#13-diagnostic-next-gen)) | À décider : changer l'ordre des règles, ou l'accepter |

---

## 11. Limites

- **Réponses idéales** : en mode 2PL, les réponses sont générées avec le modèle qui sert aussi à les estimer. Les vrais candidats s'en écartent (fatigue, hasard, stress), d'où les scénarios comportementaux et, en certification, le rejeu sur données réelles. En diagnostic, il n'existe pas encore de passations réelles : la validation suppose le modèle exact et la banque parfaitement calibrée.
- **Aléa non reproductible avec la route** : `Math.random` n'est pas initialisable. Les campagnes ne sont pas rejouables à l'identique, mais l'évaluation a posteriori garde des comparaisons appariées entre paramétrages. Le script dédié corrige ce point.
- **Calibration** : les paramètres des questions sont supposés exacts. Une erreur de calibration sur les questions faciles fausse directement R3.
- **Bornes de niveaux** : les valeurs de certification viennent des seeds. Il faut reprendre celles de la version de production.
- **Simulation par `stopAtChallenge`** : la route simule 20 questions à partir d'une version prévue pour 32. Si la version réelle de 20 questions a d'autres paramètres (bornes, capacité de départ, minimum de réponses), il faut les reporter dans la simulation.
- **Profils synthétiques** (diagnostic) : les profils réels peuvent combiner les difficultés autrement.

---

## 12. Questions ouvertes

### Certification

- Valeur de m et articulation avec n_min (psychométrie et juridique).
- Validation de l'absence de passage obligatoire par toutes les compétences.

### Diagnostic

- **Que montre le diagnostic au candidat ?** Une capacité, des paliers, des acquis, des recommandations ? Cela fixe la définition d'un « changement de résultat ».
- **Faut-il arrêter un diagnostic ?** Un arrêt anticipé donne aussi moins d'information pour recommander des contenus.
- **Les questions imposées doivent-elles compter dans R1 ?** Avec des positions réparties, elles ne peuvent plus remplir R1 à elles seules, mais peuvent compléter une série (SL1, SL2). Si c'est fréquent, les exclure du compteur.
- **Un profil cible = une version** : faut-il une version par profil, ou une version commune à plusieurs profils ? Cela détermine le nombre de configurations de R4 à calibrer.

---

## Changelog

- **2026-12-14** : liens mis à jour, après le déplacement des documents de règles dans `simulations/rules/`.
- **2026-11-27** : liens vers les plans mis à jour, après leur déplacement dans `simulations/plan/`.
- **2026-11-27** : document renommé en `scenarios-simulation-diag.md` (anciennement `scenarios-simulation-r4-diag.md`), puisqu'il couvre R4 et les questions imposées.
- **2026-11-27** : liens et §9.2 mis à jour après le découpage de la validation en deux plans (R4, et questions imposées) ; nouvel ordre d'exécution.
- **2026-11-27** : décisions sur les positions imposées : arrondi inférieur pour les longueurs non multiples de 4 ; écart de 5 conservé (un profil d'une seule compétence n'est servi qu'à 2 positions sur 4) ; troncature des passations de 20 autorisée en phases 2 et 3, avec les positions [4, 9, 14] pour 16 questions, résultats étiquetés et descriptifs.
- **2026-11-27** : positions imposées remplacées par la formule [L/4 − 1 ; 2L/4 − 1 ; 3L/4 − 1 ; L − 1], soit [4, 9, 14, 19] pour 20 questions.
  - §1.3 : il faut un écart d'au moins 6 entre deux positions pour qu'une même compétence redevienne disponible. Avec 1 seule compétence, seules les questions 4 et 14 sont servies par le profil. **Correction** : l'entrée précédente affirmait que [1, 6, 11, 16], espacées de 5, étaient compatibles avec la règle d'écart ; c'était faux, pour la même raison.
  - §5.3 : PD2 utilise la formule, PD3 garde [1, 2, 3, 4] pour comparaison, PD4 est supprimé (n_min après la dernière position imposée dépasserait la longueur du test).
  - §6.3 : SL1 et SL4 réécrits. Les positions réparties ne peuvent plus remplir R1 à elles seules.
  - §4 : la troncature 20 → 16 ne s'applique pas quand la règle des acquis est active.
- **2026-11-27** : §1.3, origine des positions imposées [1, 2, 3, 4] précisée : valeur choisie pour la simulation, à confirmer par l'équipe du diagnostic.
- **2026-11-27** : §4, ajout de la troncature (une passation de 20 questions donne celle de 16) et renvoi aux principes de minimisation des simulations du plan de validation.
- **2026-11-27** : `maximumAssessmentLength` passé à **20** (au lieu de 16, et de la variante 16/20 en diagnostic).
  - §2 : gain maximal 20 − n_min, jusqu'à 4 passages par compétence, au moins 20 sujets faciles.
  - §2.1 : résultats exacts recalculés (1,25 passage en moyenne, 4 au maximum) et simulation de Monte-Carlo relancée pour 20 questions (200 000 tirages ; le même script retrouve les valeurs à 16 questions). 17 à 30 % des compétences jamais vues, au lieu de 24 à 37 %.
  - §3 : m < 20 ; avec m = 20, aucun arrêt par R4 ne serait valide.
  - §5 : contrôles à points fixes étendus jusqu'à la question 18 ; positions imposées réparties de PD3 passées à [1, 6, 11, 16], espacées de 5 questions, donc compatibles avec la règle d'écart entre compétences.
  - Simulateur : `stopAtChallenge: 20`.
- **2026-11-27** : vérification sur la branche `poc-diag-simulation-r4` (`18027dbdf4`). Le contenu reste valable, avec ces corrections :
  - §1.3 : ajout de l'ordre des règles de sélection, et de sa conséquence : avec un profil étroit, les positions imposées ne sont pas servies par le profil ;
  - §1.3 : justification de `limitToOneQuestionPerTube: false` corrigée (choix de l'équipe, et non une contrainte technique) ;
  - §1.1 et §10 : les paramètres de R4 et `questionNumberToPickFromSkillList` sont perdus par `Version.update()` et `Version.buildDraftFromActiveVersion()` ;
  - §6.3 : SL4 réécrit avec le comportement réel attendu ;
  - §10 : plus aucun code n'attribue la méthode `IRT` depuis le retrait du type `DIAG`.
- **2026-11-27** : document renommé en `scenarios-simulation-r4-diag.md` : c'est désormais le seul document de scénarios, pour la certification comme pour le diagnostic. `scenarios-simulation-r4.md` n'existe plus.
- **2026-11-27** : fusion avec `scenarios-simulation-r4-diag.md`, pour n'avoir qu'un document qui se suffit à lui-même.
  - Tronc commun, avec des sous-sections « certification » et « diagnostic » là où les deux diffèrent.
  - Ajout de la comparaison des contextes (1.1), de la branche du diagnostic (1.3), des limites du simulateur (4.2), de θ_seuil par contexte (5.1), de la grille et des paramétrages PD1 à PD4, des scénarios SL1 à SL4, des profils synthétiques (7.3), des indicateurs propres au diagnostic, des points relevés dans le code (10) et des questions ouvertes (12).
  - Alignement sur les décisions du plan de validation du diagnostic : grille (k ∈ {3, 4, 5}, n_min ∈ {4, 6, 8, 10}), positions imposées [1, 2, 3, 4], départ −6, profils synthétiques, critères renvoyés à [plan-validation-r4-diag.md](../plan/plan-validation-r4-diag.md).
  - Mise à jour pour la branche réécrite : nouveaux identifiants de commits, retrait du type `DIAG` (`18027dbdf4`).
- **2026-11-23** : configuration passée à `enablePassageByAllCompetences: false` et `challengesBetweenSameCompetence: 5`.
  - Section 2 réécrite : plus de tour des compétences imposé, il faut au moins 6 compétences avec des questions faciles.
  - Ajout de la section 2.1 : passages par compétence (1 en moyenne, 3 au maximum, au moins 6 compétences vues, 24 à 37 % des compétences jamais vues selon la simulation de Monte-Carlo).
  - Scénario S7, couverture de la banque, indicateur de couverture et plan d'exécution adaptés.
- **2026-11-23** : document refondu pour un test de **16 questions** comme hypothèse de base, et non plus comme une variante d'un test de 32 questions.
- **2026-11-23** : création du document (hypothèses, méthode de simulation unique avec évaluation a posteriori, grille de paramétrages, candidats 2PL, scénarios comportementaux, départs, variantes de banque, indicateurs, critères d'acceptation et plan d'exécution).
