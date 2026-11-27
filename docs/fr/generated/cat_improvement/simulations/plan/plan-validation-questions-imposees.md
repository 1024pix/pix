# Plan de validation des questions imposées du profil cible en diagnostic

Ce plan définit les simulations et les tests statistiques qui permettent de conclure que les **questions imposées dans les acquis du profil cible** (`questionNumberToPickFromSkillList`) fonctionnent correctement dans le **diagnostic next-gen** (branche `pix-25233-poc-diag-next-gen`), seules puis avec la règle d'arrêt anticipé R4.

- **Partie A** : effet des questions imposées sur l'estimation de la capacité, **sans R4**.
- **Partie B** : interaction avec R4, avec la configuration retenue dans le plan de R4.
- Ce plan s'appuie sur le **socle commun** décrit dans [plan-validation-r4-diag.md](./plan-validation-r4-diag.md) : définitions de θ_seuil, δ, θ₊ et θ₋ (§2), tirages appariés et variantes de version (§3.1, §3.2), principes de minimisation des simulations (§3.4), répartition des séries (§3.6), ordre d'exécution des deux plans (§5).
- Code : [plan-code-questions-imposees.md](./plan-code-questions-imposees.md).

## Sommaire

1. [Décisions](#1-décisions)
2. [La règle et ses positions](#2-la-règle-et-ses-positions)
3. [Profils cibles synthétiques](#3-profils-cibles-synthétiques)
4. [Simulations](#4-simulations)
5. [Partie A : effet sur l'estimation](#5-partie-a--effet-sur-lestimation)
6. [Partie B : interaction avec R4](#6-partie-b--interaction-avec-r4)
7. [Place dans l'ordre d'exécution](#7-place-dans-lordre-dexécution)
8. [Limites](#8-limites)
9. [Questions ouvertes](#9-questions-ouvertes)
10. [Références](#10-références)

---

## 1. Décisions

| Sujet | Décision |
|---|---|
| Positions imposées | [⌊L/4⌋ − 1 ; ⌊2L/4⌋ − 1 ; ⌊3L/4⌋ − 1 ; L − 1], soit **[4, 9, 14, 19]** pour L = 20 (arrondi inférieur si L n'est pas multiple de 4). Valeur choisie pour la simulation, **à confirmer par l'équipe du diagnostic** (aucune valeur réelle sur la branche) |
| Écart entre positions | **5**, conservé : un profil d'une seule compétence n'est servi qu'à 2 positions sur 4 (§2.2) |
| Profils cibles | **Synthétiques** : PS-facile, PS-difficile, PS-étroit |
| Variantes de version | Les 4 du socle (départ −6 ou −3, `variationPercent` 0 ou 0,5), 20 questions |
| Partie A | Équivalence de \|θ̂ − θ\| avec et sans questions imposées, à **±0,1** près (TOST) |
| Partie B | Critères de la validation de R4 (arrêts à tort ≤ 1 % à θ₊, arrêts ≥ 80 % à θ₋), avec la configuration retenue pour R4, **sans la régler à nouveau** |
| Autres longueurs | Troncature des passations de 20 autorisée (écart assumé, §4.3) ; résultats descriptifs |

---

## 2. La règle et ses positions

### 2.1 Fonctionnement

- Aux positions listées dans `questionNumberToPickFromSkillList`, l'algorithme ne garde que les questions dont l'acquis appartient au profil cible. Une position est un numéro de question compté à partir de 1 (`assessmentAnswers.length + 1`).
- Si aucune question ne correspond, il revient à toutes les questions disponibles et écrit un avertissement (`logger.warn`).
- Elle s'applique **en dernier** (`FlashAssessmentAlgorithm.js`, `availableRules`) : une question par sujet → acquis non répondus → passage par toutes les compétences → écart entre deux questions d'une même compétence → **acquis du profil cible**.
- R4 est évaluée **avant** toutes les règles de sélection.

### 2.2 Interaction avec la règle d'écart entre compétences

- La règle d'écart exclut les compétences des 5 dernières réponses. Pour qu'une même compétence redevienne disponible, deux positions doivent être espacées d'**au moins 6**.
- Avec [4, 9, 14, 19], espacées de 5 :
  - **profil d'une seule compétence** : seules les questions 4 et 14 viennent du profil. Avant la question 9, les 5 dernières réponses sont les questions 4 à 8, et la compétence du profil est encore exclue. Aux questions 9 et 19, la règle des acquis revient à toutes les questions, avec un simple avertissement ;
  - **profil de 2 compétences ou plus** : les 4 positions sont servies, en alternant.
- Une position imposée ne garantit donc pas une question du profil. Les simulations distinguent les deux : **position imposée** et **question servie par le profil**.

### 2.3 Interaction avec R1

- Espacées de 5, les positions imposées ne peuvent pas remplir R1 à elles seules : une série de k ≤ 5 échecs contient au plus une question imposée.
- Elles peuvent en revanche **compléter** une série d'échecs en cours.
- La question 19, dernière imposée, peut déclencher un arrêt à la question 19 : il compte comme un arrêt (1 question gagnée), donc comme un arrêt à tort s'il touche un candidat à θ₊.

---

## 3. Profils cibles synthétiques

Construits à partir des acquis de la version qui ont au moins une épreuve calibrée :

| Profil | Composition | Ce qu'il teste |
|---|---|---|
| **PS-facile** | Acquis de niveaux 1 et 2, sur au moins 6 compétences | Cas favorable |
| **PS-difficile** | Acquis de niveaux 5 à 8 | Questions imposées trop dures pour les candidats faibles |
| **PS-étroit** | Tous les acquis de 1 ou 2 compétences | Interaction avec la règle d'écart (§2.2) : 2 positions sur 4 servies avec 1 compétence, 4 sur 4 avec 2 |

Pour chaque profil, on mesure avant de simuler :

- le nombre d'acquis du profil qui ont au moins une question calibrée dans la version ;
- la distribution des difficultés des questions de ces acquis (histogramme par tranche de 1) ;
- le nombre de questions de difficulté < θ_seuil + 1 dans ces acquis ;
- le nombre de compétences couvertes par le profil.

---

## 4. Simulations

### 4.1 Séries utilisées

Toutes les passations viennent de la série V du socle ([plan-validation-r4-diag.md](./plan-validation-r4-diag.md) §3.6). Aucune série propre à ce plan.

| Condition | Points θ | Passations par point | Total (4 variantes) | Simulée pour |
|---|---|---|---|---|
| Sans règle des acquis | θ₋, θ₊ | 2 000 | 16 000 | Plan de R4 (réutilisée ici comme référence) |
| Sans règle des acquis | θ_seuil ; −4 ; −2 ; 0 ; 2 ; 4 | 500 | 12 000 | Ce plan |
| Avec règle, × 3 profils | θ₋, θ₊ | 2 000 | 48 000 | Ce plan |
| Avec règle, × 3 profils | θ_seuil ; −4 ; −2 ; 0 ; 2 ; 4 | 500 | 36 000 | Ce plan |

- **Ce plan simule 96 000 passations** et réutilise les 16 000 du plan de R4.
- Tirages appariés : le candidat n° i d'un point θ est le même avec et sans règle, et pour les 3 profils (M5 : la condition « sans règle » est commune aux 3 profils).
- Les conditions « avec règle » peuvent être simulées après celles du plan de R4 : les graines ne dépendent pas de la date de simulation.
- **Partie B** : aucune simulation propre. Elle évalue R4 a posteriori (M1) sur les conditions « avec règle » à θ₋ et θ₊.

### 4.2 Gain de l'embranchement M6 aux points de ce plan

M6 ne change que le **temps de calcul**, jamais les résultats : à tous les points, les passations à `variationPercent` = 0,5 sont identiques à une simulation directe, et donc **exploitables de la même façon**. Part du **calcul économisé** (questions reprises de la passation à 0 au lieu d'être recalculées), mesurée sans questions imposées :

| θ réel | Calcul économisé, départ −6 | Calcul économisé, départ −3 |
|---|---|---|
| −5, −4 (et θ_seuil, θ₋, θ₊) | 100 % | 100 % |
| −2 | 91 % | 93 % |
| 0 | 30 % | 15 % |
| 2 | 25 % | 10 % |
| 4 | 25 % | 10 % |

- Aux points 0, 2 et 4, l'économie est faible : le capage intervient dès la 3e à la 6e question, et le reste du test est simulé normalement.
- La partie A compare, à `variationPercent` égal, les passations avec et sans questions imposées : le capage est présent des deux côtés, et l'écart mesuré est bien l'effet des questions imposées.
- Les questions imposées peuvent déclencher le capage plus tôt. Le gain réel sera mesuré par la simulation.

### 4.3 Autres longueurs : écart assumé

- Les positions dépendent de la longueur : pour 16 questions, la formule donne [3, 7, 11, 15].
- Tronquer une passation de 20 à 16 donne les positions [4, 9, 14], et non celles de la formule.
- **Décision du 2026-11-27** : on tronque quand même, pour ne pas refaire de simulations. Les résultats à 16 sont étiquetés « positions [4, 9, 14] » et restent descriptifs. La validation se fait à 20 questions.

---

## 5. Partie A : effet sur l'estimation

### 5.1 But

Vérifier que les questions imposées aux positions [4, 9, 14, 19] ne dégradent pas l'estimation de la capacité. R4 est désactivée.

### 5.2 Test

- Pour chaque candidat : D = |θ̂_avec − θ| − |θ̂_sans − θ| en fin de test (20 questions).
- **Test d'équivalence TOST** (Schuirmann 1987) : l'intervalle de confiance à 90 % de la moyenne de D doit être entièrement dans [−0,1 ; +0,1].
- Combinaisons testées : 3 profils × 4 variantes × 7 points θ (θ_seuil ; θ₊ ; −4 ; −2 ; 0 ; 2 ; 4) = **84 tests**.
- La partie A est réussie si **tous** passent (intersection-union, pas de correction).

### 5.3 Indicateurs rapportés

- Biais signé : moyenne de (θ̂_avec − θ̂_sans), pour savoir dans quel sens la règle déplace l'estimation.
- **Part des positions imposées réellement servies par le profil**, par profil (attendu : 2 sur 4 pour un profil d'une seule compétence, 4 sur 4 sinon).
- Nombre de retours à toutes les questions (`logger.warn`).
- Écart D aux points intermédiaires de la trajectoire (questions 5, 10, 15), pour voir si l'effet s'estompe en fin de test.

### 5.4 Si la partie A échoue

- On identifie le profil et les points θ concernés.
- Pistes : changer les positions, l'ordre des règles, ou la composition des profils.
- Toute modification de la règle oblige à resimuler les conditions « avec règle » de la série V (96 000 passations moins les 12 000 « sans règle », qui restent valables). Le plan de R4 n'est pas touché.

---

## 6. Partie B : interaction avec R4

### 6.1 Conditions

- Configuration de R4 retenue dans le plan de R4 (`selection.json`), **sans nouveau réglage**.
- Questions imposées aux positions [4, 9, 14, 19], pour les 3 profils × 4 variantes.
- Passations de la série V, conditions « avec règle », à θ₋ et θ₊ : 2 000 par point et par combinaison.

### 6.2 Tests

Pour chaque profil p et chaque variante v :

| Test | Hypothèse nulle | On la rejette si | Avec n = 2 000 |
|---|---|---|---|
| Arrêts à tort | FA_{p,v}(θ₊) ≥ 1 % | borne haute de Clopper-Pearson unilatérale à 95 % < 1 % | au plus 12 arrêts à tort |
| Efficacité | AR_{p,v}(θ₋) ≤ 80 % | borne basse de Clopper-Pearson unilatérale à 95 % > 80 % | au moins 1 630 arrêts |

- **24 tests** (2 × 3 profils × 4 variantes), qui doivent tous passer (intersection-union, pas de correction).
- Indicateurs complémentaires : part des arrêts dont la série de k échecs contient une question imposée ; part des arrêts à la question 19.

### 6.3 Point critique : PS-difficile

- Un candidat faible rate presque toutes les questions imposées.
- Elles ne remplissent pas R1 à elles seules (§2.3), mais peuvent compléter une série.
- R3 devrait souvent le protéger : en 2PL, rater une question très au-dessus de son niveau apporte peu d'information, la capacité estimée bouge peu et l'`errorRate` reste élevé. Le cas à risque est le départ à −6, où l'estimation part déjà près de θ_seuil.
- Si PS-difficile échoue, la piste principale est de ne pas compter les questions imposées dans R1.

---

## 7. Place dans l'ordre d'exécution

Détail et justification dans [plan-validation-r4-diag.md](./plan-validation-r4-diag.md) §5. En résumé :

| Étape | Ce plan | Prérequis |
|---|---|---|
| 1 | Socle commun (partagé avec R4) | — |
| 3 bis | Correctif P1, profils synthétiques, simulation des conditions « avec règle » et « sans règle » aux 6 points intermédiaires, **partie A** | Socle commun ; **ne dépend pas de R4** : en parallèle des étapes 2 à 4 du plan de R4 |
| 5 | **Partie B** | R4 validée seule (étape 4 du plan de R4) **et** partie A réussie |

- La partie A peut commencer dès que le socle et P1 sont prêts.
- La partie B attend les deux résultats : sans R4 validée, il n'y a pas de configuration à tester ; si la partie A échoue, la règle doit être corrigée avant de tester R4 par-dessus.

---

## 8. Limites

- **Raisonnement circulaire** : comme pour R4, les réponses sont générées avec le modèle qui sert à estimer la capacité, et la banque est supposée parfaitement calibrée.
- **Profils synthétiques** : les profils réels peuvent combiner les difficultés et les compétences autrement.
- **Positions à confirmer** : la formule a été choisie pour la simulation ; d'autres positions changeraient les résultats, en particulier l'interaction avec la règle d'écart.
- **Autres longueurs** : descriptives seulement, avec des positions qui ne suivent pas la formule (§4.3).

---

## 9. Questions ouvertes

- **PS-difficile est-il un critère de la partie B, ou un cas descriptif ?**
  - **Critère** : si un vrai diagnostic peut associer un profil très difficile à des candidats faibles, R4 doit le supporter ; en cas d'échec, il faut changer la règle (ne pas compter les questions imposées dans R1).
  - **Descriptif** : c'est un cas extrême, rapporté sans bloquer la validation.
- **Positions imposées** : la formule [⌊L/4⌋ − 1 ; … ; L − 1] est-elle celle prévue par l'équipe du diagnostic ?
- **Un profil cible = une version** : faut-il une version par profil, ou une version commune à plusieurs profils ? Cela détermine le nombre de configurations à valider.

---

## 10. Références

- Berger, R. L. (1982). Multiparameter hypothesis testing and acceptance sampling. *Technometrics*, 24(4), 295-300. Test d'intersection-union.
- Clopper, C. J. et Pearson, E. S. (1934). The use of confidence or fiducial limits illustrated in the case of the binomial. *Biometrika*, 26(4), 404-413.
- Schuirmann, D. J. (1987). A comparison of the two one-sided tests procedure and the power approach for assessing the equivalence of average bioavailability. *Journal of Pharmacokinetics and Biopharmaceutics*, 15(6), 657-680.

---

## Changelog

- **2026-11-27** : document déplacé dans `simulations/plan/`, avec les autres plans.
- **2026-11-27** : création du document, par découpage de [plan-validation-r4-diag.md](./plan-validation-r4-diag.md).
  - Reprend les anciennes phases 2 (partie A) et 3 (partie B), les positions [4, 9, 14, 19] et leurs interactions avec la règle d'écart et avec R1, les profils synthétiques, le gain de M6 aux points élevés et l'écart assumé sur la troncature.
  - Partie A : 84 tests TOST nommés explicitement, nouveaux indicateurs (positions servies par le profil, D en cours de test).
  - Partie B : 24 tests ; la piste « n_min ≥ 4 + k », devenue sans objet avec des positions réparties, est retirée.
  - Ce plan simule 96 000 passations et réutilise les 16 000 « sans règle » du plan de R4.
