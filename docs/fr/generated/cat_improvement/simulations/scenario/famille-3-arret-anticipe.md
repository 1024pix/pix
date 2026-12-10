# Famille 3 : paramétrage de l'arrêt anticipé

Statut : **conception validée, plans rédigés ; codée le 2026-12-11 (testée sur un faux bucket) ; lancement après la campagne de la famille 2**

- **But :** trouver le paramétrage de l'arrêt anticipé (règle R4) qui arrête tôt les candidats en difficulté sans arrêter à tort les autres.
- **Méthode :** R4 appliquée **a posteriori** sur des passations déjà simulées (C2, C13), avec les fonctions de `early-stop.js` ; pas de nouvelle simulation pour explorer la grille.
- **Outil :** le script d'analyse des familles 1 et 2, avec un jeu d'indicateurs propre ; mêmes principes d'exécution (review app, bucket S3, UUID, rapport) ; enchaînement par le script de campagne (décidé le 2026-12-11).

Documents liés :

- [Famille 1 : estimation de la capacité](famille-1-estimation-capacite.md)
- [Famille 2 : passage par des acquis à des positions précises](famille-2-acquis-positions-imposees.md)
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
- **Grille de θ** : celle de la famille 2, tirée de la banque (−4 à 8, pas de 0,5, 25 θ ; mise à jour le 2026-12-11), N = 200 à 500 par point : sert aux courbes d'arrêt selon θ.
- **Paramétrages de la famille 2** (2026-12-11) : départs −3, 0 et 3, `variationPercent` 0,5, positions [4, 9, 14, 19], profil `profil-1`.
- **Analyse et choix par départ** (décidé le 2026-12-11) : chaque départ est analysé sur ses seules passations (série au seuil et grille de la famille 2) ; une configuration de R4 retenue par départ, validée sur les passations neuves du même départ.
  - R4 dépend de θ̂ et de la série d'échecs, que le départ change : une configuration commune mélangerait des comportements différents.
- **Points au seuil (décidé le 2026-12-01)** : θ_seuil − δ, θ_seuil et θ_seuil + δ ne tombent pas sur la grille (θ_seuil est calculé à partir de la banque). Ils sont simulés exprès, avec le paramétrage et le profil de la famille 2 :
  - **série de réglage** : 2 000 passations par point ;
  - **série de validation** : 2 000 passations **neuves** par point (numéros de passation jamais utilisés, nouveaux UUID), pour éviter de retenir une configuration chanceuse parmi 48 (H3.3).
  - Soit 12 000 passations par profil et par départ, 36 000 avec les trois départs ; seules simulations nouvelles de la famille 3.
  - Avec 2 000 passations, le critère de 1 % de faux arrêts tolère jusqu'à 12 faux arrêts (0 sur 500 ne donnait qu'une marge d'un seul).
  - Volume réglable dans le plan (`earlyStop.rounds`, 2026-12-12) : le réglage du 2026-12-12 n'a pu conclure faute de passations pour le départ −3 ; relance à 5 000 passations par point en réglage, 5 000 neuves en validation.

## 4. Paramètres de R4

### 4.1 θ_seuil

- **Décision (2026-12-01, corrigée)** : capacité où la réussite moyenne (modèle 2PL) aux **10 % de questions les plus faciles** de la version vaut **15 %** ; la facilité se lit sur la difficulté calibrée (`difficulty` de `certification-frameworks-challenges`), jamais sur le niveau des acquis.
  - Calculée une fois à partir de la banque (`banque.json`), par version du référentiel.
  - **Où (décidé le 2026-12-11)** : au lancement de la série de réglage, pour placer les points au seuil (comme les θ tirés de la banque) ; l'analyse de réglage la recalcule sur la même banque et vérifie qu'elle retrouve la même valeur.
  - `certification-frameworks-challenges` relie chaque question de `learningcontent.challenges` (déclinaison d'un acquis) à sa calibration ; le niveau de l'acquis n'est **pas** pris en compte.
  - Pas de rejet ni de niveau en diagnostic : le seuil se raisonne sur la difficulté des questions les plus simples.

#### Pourquoi 10 % et 15 % (ajouté le 2026-12-12)

- **Aucune source publiée ne fixe ces deux valeurs.** Ce sont des conventions du projet, décidées le 2026-12-01 ; elles sont à faire valider par un psychométricien.
- **Ce que la littérature justifie, c'est la démarche :**
  - arrêter quand le candidat est, avec une confiance fixée, d'un côté d'un seuil de classement : règles de classification des tests adaptatifs ; exemple opérationnel du NCLEX ([regles-arret-cat.md](../rules/regles-arret-cat.md), section 1.4) ;
    - **R3 est un critère par intervalle de confiance sur la capacité** (ACI) : le test s'arrête quand l'intervalle autour de θ estimé est entièrement sous le seuil (Kingsbury & Weiss, 1979, rapport 79-5, pp. 6-7 ; Thompson, 2009, qui le présente comme l'un des trois critères d'arrêt des tests de classement) ;
    - R3 en est la version unilatérale : P(θ < θ_seuil) ≥ 1 − α revient à exiger que la borne haute d'un intervalle bilatéral à 1 − 2α soit sous θ_seuil (1 − α = 0,9 : intervalle bilatéral à 80 %) ;
    - l'autre famille de critères, le test séquentiel du rapport de vraisemblance (Reckase, 1983 ; Eggen, 1999), n'est pas celle de R3 ;
  - juger la règle de part et d'autre d'une **zone d'indifférence** autour du seuil, où les deux décisions sont acceptables (δ, section 4.3) : notion issue du test séquentiel du rapport de vraisemblance (Wald, 1945, p. 160 ; 1947), reprise pour les tests adaptatifs par Reckase (1983) et Eggen (1999) ;
    - les erreurs sont fixées aux deux bornes de la zone, comme H3.2 en θ_seuil − δ et H3.1 en θ_seuil + δ (Reckase, 1983, pp. 241-244 ; Eggen, 1999) ;
    - la largeur de la zone reste un choix de l'utilisateur, reconnu comme arbitraire (Thompson, 2009) ; δ = 1 figure parmi les valeurs testées ou données en exemple (Reckase, 1983, p. 245 ; Thompson, 2009), sans être justifié ;
    - chez ces auteurs, δ définit la règle d'arrêt (SPRT) ; ici, R3 n'utilise pas δ, qui sert seulement à juger R4 ;
  - les règles d'arrêt usuelles (erreur standard) ne raccourcissent pas le test des personnes que la banque couvre mal : elles reçoivent beaucoup de questions, parfois toute la banque, sans gain de précision (Morris et al., 2019, pp. 4-8, sur des questionnaires de santé) : d'où un arrêt défini par rapport au **plancher de la banque**, construction du projet que Morris ne propose pas ;
    - pour un test qui sert à décider, Morris et al. citent l'arrêt dès que la confiance dans le classement est suffisante (p. 21) : c'est le principe de R3 ;
  - il n'existe pas de règle d'arrêt universelle : elle dépend de l'usage du test et de la population, et doit être fixée de façon transparente, sur des données (Chen, Brinchmann & Braeken, 2025, résumé, introduction et discussion) ;
    - arrêter après quelques échecs consécutifs est courant dans les tests progressifs : 2 ou 3 au WISC-V (Chen et al., introduction) ; un seul échec ne suffit pas, car les candidats se trompent parfois sur une question à leur portée ;
    - démarche proposée : comparer une grille de règles candidates sur les mêmes données, avec des critères fixés à l'avance, par exemple un taux de faux positifs acceptable « comme un seuil de signification » (Chen et al., sections « Mapping the Accuracy-Efficiency Trade-Off… » et « Preliminary Screening… ») : c'est la démarche de la famille 3 (grille de R4, H3.1 et H3.2) ;
    - limite : tests progressifs non adaptatifs ; l'article ne donne aucune valeur de k pour un test adaptatif.
- **10 % : définir le plancher de la banque.**
  - Le plancher est représenté par le premier décile des questions par difficulté calibrée, et non par la seule question la plus facile : le seuil ne dépend pas d'une question isolée, mal calibrée ou retirée.
  - Version 23 : 318 questions sur 3 176, de difficulté −4,38 à −1,55.
- **15 % : un candidat qui échoue presque toujours, même aux questions les plus simples.**
  - À θ_seuil, il réussit en moyenne 15 % des questions du premier décile, et 3 % de toute la banque.
  - Le test n'a presque plus rien à mesurer chez lui : à θ_seuil, la banque n'apporte que **15 %** de l'information qu'elle apporte au centre de l'échelle ; à θ_seuil − δ, **6 %** (information de Fisher du modèle 2PL, Birnbaum, 1968, pp. 400 et 416, avec D = 1 comme dans notre code, calculée sur la banque de la version 23) :

| θ | Réussite moyenne, premier décile | Information de la banque (part de celle à θ = 0) | Information du premier décile (part de son maximum) |
|---|---|---|---|
| θ_seuil − δ = −4,83 | 6,7 % | 32,6 (6 %) | 17 % |
| **θ_seuil = −3,83** | **15 %** | 77,7 (15 %) | 39 % |
| θ_seuil + δ = −2,83 | 31,5 % | 170,9 (33 %) | 74 % |
| 0 (centre) | — | 522,9 (100 %) | 31 % |

- **Sensibilité** : selon les deux conventions, θ_seuil varie de −4,7 à −2,7 sur la version 23 ; le choix compte donc autant que le réglage de R4 :

| Part des plus faciles \ réussite visée | 10 % | 15 % | 20 % | 25 % |
|---|---|---|---|---|
| 5 % | −4,74 | −4,23 | −3,86 | −3,55 |
| **10 %** | −4,34 | **−3,83** | −3,46 | −3,16 |
| 20 % | −3,89 | −3,38 | −3,01 | −2,71 |

- **À ne pas confondre** : le « 15 % » des effets plancher et plafond des questionnaires (part des répondants au score minimal ou maximal, Terwee et al., 2007) mesure autre chose ; ce n'est pas une source de cette convention.
- **Sources** (suivi de la vérification : [verification-sources-theta-seuil.md](../rules/verification-sources-theta-seuil.md)) :
  - lues le 2026-12-14 : Reckase (1983, chapitre complet), Eggen (prépublication Cito 98-1, 1998), Thompson (manuscrit d'auteur), Morris et al. (manuscrit d'auteur de 2019) ; revue, volume et pages des versions publiées d'Eggen, de Thompson et de Morris non vérifiés ;
  - Kingsbury & Weiss (1979) : rapport 79-5 lu, source primaire de R3 ; Kingsbury & Weiss (1983) : cité mais non lu, pas accessible gratuitement (référence relevée dans la bibliographie de Thompson) ;
  - Wald (1945) : lu (scan JSTOR), zone d'indifférence p. 160 ; Wald (1947) : cité mais non lu, pas disponible ;
  - Chen et al. (2025) : lu en texte intégral (accès libre, PMC13675533) ; sans pagination, les sections sont citées ;
  - Birnbaum (1968) : chapitre 17 lu ; Terwee et al. (2007) : lu, critère des 15 % p. 37.
  - Birnbaum, A. (1968). Some latent trait models and their use in inferring an examinee's ability. In F. M. Lord & M. R. Novick, *Statistical theories of mental test scores*. Addison-Wesley.
  - Chen, J., Brinchmann, E. I., & Braeken, J. (2025). Setting Discontinue Rules for Progressive Tests: A Practical and Transparent Toolkit. *Assessment*, 33(8), 1255-1265. [doi:10.1177/10731911251385776](https://doi.org/10.1177/10731911251385776).
  - Kingsbury, G. G., & Weiss, D. J. (1979). *An adaptive testing strategy for mastery decisions* (Research Report 79-5). Minneapolis : University of Minnesota, Department of Psychology, Psychometric Methods Program. [ERIC ED209336](https://files.eric.ed.gov/fulltext/ED209336.pdf).
  - Kingsbury, G. G., & Weiss, D. J. (1983). A comparison of IRT-based adaptive mastery testing and a sequential mastery testing procedure. In D. J. Weiss (Ed.), *New horizons in testing: Latent trait test theory and computerized adaptive testing* (pp. 257-283). Academic Press. **Cité mais non lu : pas accessible gratuitement.**
  - Eggen, T. J. H. M. (1999). Item selection in adaptive testing with the sequential probability ratio test. *Applied Psychological Measurement*, 23(3), 249-261.
  - Morris, S. B., Bass, M., Howard, E., & Neapolitan, R. E. (2019). Stopping rules for computer adaptive testing when item banks have nonuniform information. *International Journal of Testing*. [doi:10.1080/15305058.2019.1635604](https://doi.org/10.1080/15305058.2019.1635604). (Volume 20(2), pp. 146-168, en 2020 : à vérifier.)
  - Reckase, M. D. (1983). A procedure for decision making using tailored testing. In D. J. Weiss (Ed.), *New horizons in testing: Latent trait test theory and computerized adaptive testing* (chap. 12, pp. 237-255). New York : Academic Press.
  - Terwee, C. B., et al. (2007). Quality criteria were proposed for measurement properties of health status questionnaires. *Journal of Clinical Epidemiology*, 60(1), 34-42.
  - Thompson, N. A. (2009). Item selection in computerized classification testing. *Educational and Psychological Measurement*, 69(5), 778-793.
  - Wald, A. (1945). Sequential Tests of Statistical Hypotheses. *The Annals of Mathematical Statistics*, 16(2), 117-186. [doi:10.1214/aoms/1177731118](https://doi.org/10.1214/aoms/1177731118).
  - Wald, A. (1947). *Sequential Analysis*. New York : Wiley.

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

- **Campagne** `9352e12c-23e5-457c-805a-ed3052300517` (2026-12-12), plan `plans/20261212-5000/famille-3.json` : 5 000 passations par point en réglage, 5 000 neuves en validation ; θ_seuil = −3,833 (318 questions les plus faciles), points jugés à −4,83 et −2,83.
  - Réglage : série `45a37e9e-d762-4f86-a1b5-bb22a8a30ebd`, analyse **`4419ba0f-ff5b-4cbf-9c37-5fb68853c9f8`** (base des courbes : famille 2, analyse `1dfd623f-…`).
  - Validation : série `3623fd30-7613-40ee-8848-9e451c0edb70`, analyse **`60e0e9ad-f323-4daf-b702-2fcf21aa8289`** ; séries disjointes, θ_seuil recalculé identique.
- **Premier lancement** (2 000 + 2 000, campagne `1d2f2abb-…`, analyse `7b0bc028-…`) : aucune configuration retenue ; au départ −3, 4 configurations indécises faute de passations, d'où la relance à 5 000.

| Départ | Réglage | Validation (H3.3) |
|---|---|---|
| −3 | **Retenue : k = 3, n_min = 10, 1 − α = 0,9** (2 configurations réussissent H3.1 et H3.2) | **Réussie** |
| 0 | Aucune configuration retenue, aucune indécise | Rien à valider |
| 3 | Aucune configuration retenue, aucune indécise | Rien à valider |

- **Configuration retenue au départ −3** (taux observé ; borne à 95 %) :

| Série | Faux arrêts à θ_seuil + δ (borne haute ≤ 1 %) | Arrêts utiles à θ_seuil − δ (borne basse ≥ 80 %) | Échecs épargnés | Questions économisées |
|---|---|---|---|---|
| Réglage | 0,64 % ; 0,86 % | 83,7 % ; 82,8 % | 5,95 | 7,0 |
| Validation | 0,36 % ; 0,53 % | 84,5 % ; 83,6 % | 6,00 | 7,1 |

- Arrêt possible dès la 10e réponse, après 3 échecs de suite, si P(θ < θ_seuil) ≥ 0,9 ; courbe d'arrêt décroissante ; à θ_seuil, environ 28 % des passations arrêtées.
- **Départs 0 et 3** : aucune configuration ne tient les deux seuils, même en observé : le compromis faux arrêts / arrêts utiles reste hors seuils ; R4 n'est pas recommandée pour ces départs.

## 9. Questions ouvertes

Décidé le 2026-12-01 :

- question et hypothèses H3.1 à H3.3 ; base = passations de la famille 2 ;
- θ_seuil à 15 % de réussite aux 10 % de questions les plus faciles (difficulté calibrée ; niveau des acquis non pris en compte) ; pas de candidats hors modèle 2PL ;
- grille de 48 configurations ; δ = 1 ; faux arrêts ≤ 1 % et arrêts utiles ≥ 80 % (bornes à 95 %) ;
- 2 000 passations par point au seuil, en réglage et en validation ;
- choix : le plus d'échecs épargnés, puis le moins de faux arrêts.

- **Dépendances** : passations et profil de la famille 2 ; banque de la version (pour θ_seuil).
- **Plusieurs profils** : sans objet pour l'instant (un seul profil, `profil-1`, 2026-12-11).

---

## Changelog

- **2026-12-14** : liens mis à jour, après le déplacement des documents de règles dans `simulations/rules/`.
- **2026-12-14** : lien vers l'aide-mémoire des contraintes retiré (document local, hors dépôt).
- **2026-12-14** : section 4.1 : R3 rattaché au critère par intervalle de confiance (Kingsbury & Weiss, 1979, rapport lu ; chapitre de 1983 cité mais non lu, pas accessible gratuitement ; Thompson, 2009), et non au test séquentiel (Reckase, Eggen) ; zone d'indifférence précisée (erreurs aux deux bornes, largeur arbitraire, δ = 1 non justifié) ; sources lues listées ; Wald : article de 1945 cité en plus du livre de 1947 ; Morris : lu, portée précisée (questionnaires de santé, pas de plancher), appui à R3 (p. 21), DOI ; Chen : lu, précédents de k, démarche par grille et critères fixés à l'avance, sections citées ; Wald (1945) : lu, zone d'indifférence p. 160 ; Birnbaum et Terwee : lus, pages ajoutées.
- **2026-12-12** : section 4.1 : justification des 10 % et 15 % de θ_seuil (conventions du projet, sans source qui fixe ces valeurs) ; sources de la démarche, information de la banque autour de θ_seuil, sensibilité aux deux conventions.
- **2026-12-12** : section 8 remplie : départ −3, configuration k = 3, n_min = 10, 1 − α = 0,9 retenue et validée (campagne `9352e12c-…`, 5 000 + 5 000 passations par point) ; départs 0 et 3 sans configuration.
- **2026-12-12** : volume au seuil réglable dans le plan (`earlyStop.rounds`) ; relance à 5 000 + 5 000 passations par point décidée après le réglage du 2026-12-12 (départ −3 : 4 configurations indécises faute de passations ; départs 0 et 3 : aucune, plus de passations n'y changeraient rien).
- **2026-12-11** : analyse et choix **par départ** (décidé le 2026-12-11) : la famille 2 tourne sur les départs −3, 0 et 3 ; pour chacun, les 48 configurations sont jugées sur ses seules passations, une configuration est retenue, puis validée sur ses passations neuves.
- **2026-12-11** : relecture après le code : statut « codée », noms des fonctions réelles, `--tuningAnalysisId`, étape E0 retirée, fidélité vérifiée par un test, page sans filtre (configuration retenue en évidence).
- **2026-12-11** : décisions de lancement : base = passations de la famille 2 (paramétrage actuel, `profil-1`, grille −4 à 8) ; enchaînement par la campagne ; θ_seuil calculé à partir de `banque.json` (au lancement de la série de réglage pour placer les points au seuil, puis recalculé et vérifié par l'analyse de réglage) ; un seul profil, la question « une configuration par profil » ne se pose plus.
- **2026-12-02** : « seau » remplacé par « bucket ».
- **2026-12-01** : **correction** : θ_seuil défini sur les 10 % de questions les plus faciles d'après leur difficulté calibrée (`certification-frameworks-challenges`), et non sur le niveau des acquis.
- **2026-12-01** : grille, δ, seuils, volume au seuil (2 000 passations par point, réglage et validation) et règle de choix validés ; statut : conception validée.
- **2026-12-01** : décisions : question et hypothèses H3.1 à H3.3 validées ; base = passations de la famille 2 ; θ_seuil à 15 % de réussite aux questions de niveau 1 ; pas de candidats hors modèle 2PL pour l'instant.
- **2026-12-01** : première version, sur le modèle des familles 1 et 2 : question, fonctionnement de R4 vérifié dans le code, application a posteriori, grille, indicateurs, pistes de seuils ; questions ouvertes Q1 à Q6.
- **2026-11-29** : création du squelette.
