# Vérification des sources : θ_seuil et règle d'arrêt R4 (famille 3)

- **But :** vérifier, élément par élément, que chaque source citée dans la fiche famille 3 ([scenario/famille-3-arret-anticipe.md](../scenario/famille-3-arret-anticipe.md), section 4.1) dit bien ce qu'on lui fait dire.
- **Deux cases par ligne :**
  - **Contenu validé** : la source contient bien l'élément décrit (colonne « Ce qu'il faut y trouver ») ;
  - **Référence validée** : auteurs, année, titre, revue ou éditeur, volume, pages et DOI sont exacts.
- Cocher en remplaçant `[ ]` par `[x]`.
- Références citées de mémoire au départ ; lectures et constats en section 3 ; les liens Google Scholar cherchent le titre exact.

## 1. Éléments appuyés sur une source

| Élément de décision | Hypothèses (annexe) | Référence | Ce qu'il faut y trouver | Contenu validé | Référence validée |
|---|---|---|---|---|---|
| R3 : arrêter quand θ est sous θ_seuil avec une confiance 1 − α | H:δ, H:δ=1, H:simulation ; ne valide pas (H:R3) | Reckase, M. D. (1983). A procedure for decision making using tailored testing. In D. J. Weiss (Ed.), *New horizons in testing* (chap. 12, pp. 237-255). Academic Press. [Scholar](https://scholar.google.com/scholar?q=%22A+procedure+for+decision+making+using+tailored+testing%22) | Règle de classement : arrêter dès que le candidat est d'un côté d'un seuil, avec des erreurs fixées. **Lu** : oui, mais par rapport de vraisemblance, pas par intervalle de confiance comme R3 (section 3) | [x] | [x] |
| R3 (suite) | H:δ, H:δ=1, H:2PL ; ne valide pas (H:R3) | Eggen, T. J. H. M. (1999). Item selection in adaptive testing with the sequential probability ratio test. *Applied Psychological Measurement*, 23(3), 249-261. [Scholar](https://scholar.google.com/scholar?q=%22Item+selection+in+adaptive+testing+with+the+sequential+probability+ratio+test%22) ; prépublication lue : Cito, *Measurement and Research Department Reports* 98-1, 1998, [PDF](https://cito.nl/media/j5tczwrk/1998-item-selection-in-adaptive-testing-with-the-sequential-probability-ratio-test.pdf) | Test adaptatif de classement arrêté par un test séquentiel autour d'un seuil. **Lu** : oui, mais par rapport de vraisemblance, pas par intervalle de confiance comme R3 (section 3) | [x] | [x] |
| R3 (suite) | H:R3, H:δ, H:δ=1, H:plancher | Thompson, N. A. (2009). Item selection in computerized classification testing. *Educational and Psychological Measurement*, 69(5), 778-793. [Scholar](https://scholar.google.com/scholar?q=%22Item+selection+in+computerized+classification+testing%22) ; manuscrit d'auteur lu (Prometric, 12 pages numérotées) | Méthode de l'intervalle de confiance sur θ (arrêt quand l'intervalle exclut le seuil) : la plus proche de R3. **Lu** : oui, critère ACI, pp. 1 et 5 (section 3) | [x] | [x] |
| R3 : source peut-être plus exacte (à évaluer) | H:R3 | Kingsbury, G. G., & Weiss, D. J. (1983). A comparison of IRT-based adaptive mastery testing and a sequential mastery testing procedure. In D. J. Weiss (Ed.), *New horizons in testing: Latent trait test theory and computerized adaptive testing* (pp. 257-283). Academic Press. (Titre et pages relevés dans la bibliographie de Thompson, p. 8.) **Cité mais non lu : pas accessible gratuitement.** Contenu vérifié sur le rapport 79-5 de 1979 (section 3). [Scholar](https://scholar.google.com/scholar?q=Kingsbury+Weiss+1983+adaptive+mastery+testing) | Méthode de l'intervalle de confiance (adaptive mastery testing), équivalente à P(θ < θ_seuil) ≥ 1 − α | [ ] | [x] |
| δ : juger la règle à θ_seuil ± δ (zone d'indifférence) | H:δ | Wald, A. (1945). Sequential Tests of Statistical Hypotheses. *The Annals of Mathematical Statistics*, 16(2), 117-186. [doi:10.1214/aoms/1177731118](https://doi.org/10.1214/aoms/1177731118) ; publication primaire du SPRT ; lu sur le scan JSTOR (70 pages, pp. 117-186 confirmées ; texte obtenu par reconnaissance de caractères, symboles à relire sur le PDF) | Zone d'indifférence entre deux hypothèses, erreurs fixées à ses bornes (équivalent de (H:3.1) et (H:3.2)) ; bornes A = (1 − β)/α et B = β/(1 − α) | [x] | [x] |
| δ (suite) | H:δ | Wald, A. (1947). *Sequential Analysis*. New York : Wiley ; Londres : Chapman & Hall, xii + 212 p. **Cité mais non lu : pas disponible** (seul un scan de 494 Mo existe, sur [Internet Archive](https://archive.org/details/in.ernet.dli.2015.90255)) ; contenu connu de seconde main : Reckase (pp. 239-241) et Thompson (p. 5) | Même contenu que l'article de 1945 | [ ] | [x] |
| δ (suite) | H:δ | Reckase (1983) et Eggen (1999), ci-dessus | Reprise de la zone d'indifférence (θ_seuil − δ, θ_seuil + δ) pour les tests adaptatifs. **Lu dans Reckase** : oui, pp. 241-244 ; zone ±1 testée p. 245. **Lu dans Eggen** : oui, pp. 4-5 et 7 du rapport (section 3) | [x] | voir plus haut |
| Arrêt défini par rapport au **plancher de la banque**, pas par l'erreur standard (argument central) | H:plancher, H:R3 | Morris, S. B., Bass, M., Howard, E., & Neapolitan, R. E. (2020). Stopping rules for computer adaptive testing when item banks have nonuniform information. *International Journal of Testing*, 20(2), 146-168. [Scholar](https://scholar.google.com/scholar?q=%22Stopping+rules+for+computer+adaptive+testing+when+item+banks+have+nonuniform+information%22) ; manuscrit d'auteur lu (31 mai 2019), version publiée : [doi:10.1080/15305058.2019.1635604](https://doi.org/10.1080/15305058.2019.1635604) | Avec une banque pauvre aux extrémités, les règles à erreur standard ne raccourcissent pas le test des candidats faibles. **Lu** : oui, pour les questionnaires de santé ; ne définit pas de plancher (section 3) | [x] | [x] |
| R1 : k échecs consécutifs ; règle choisie selon le contexte, de façon transparente | H:R1, H:contexte, H:grille, H:critères | Chen, J., Brinchmann, E. I., & Braeken, J. (2025). Setting Discontinue Rules for Progressive Tests: A Practical and Transparent Toolkit. *Assessment*, 33(8), 1255-1265. [doi:10.1177/10731911251385776](https://doi.org/10.1177/10731911251385776) ; texte intégral lu sur [PMC13675533](https://pmc.ncbi.nlm.nih.gov/articles/PMC13675533/) (accès libre, CC BY 4.0) | Règles « arrêt après k échecs » ; pas de valeur universelle ; méthode pour choisir k (peut appuyer la grille {3, 4, 5}). **Lu** : oui pour les trois, sur des tests progressifs non adaptatifs ; pas de valeur de k pour un test adaptatif (section 3) | [x] | [x] |
| Tableau d'information de la banque (15 % à θ_seuil, 6 % à θ_seuil − δ) | H:information | Birnbaum, A. (1968). Some latent trait models and their use in inferring an examinee's ability. In F. M. Lord & M. R. Novick, *Statistical theories of mental test scores*. Addison-Wesley. [Scholar](https://scholar.google.com/scholar?q=%22Some+latent+trait+models+and+their+use+in+inferring+an+examinee%27s+ability%22) ; lu : chapitre 17 « Some latent trait models », pp. 397-433 (le titre cité couvre les chapitres 17 à 20) | Information de Fisher du 2PL : a² · P · (1 − P) (avec ou sans la constante 1,7), identique à notre calcul | [x] | [x] |
| « Le 15 % des effets plancher n'est pas notre source » | H:15 % | Terwee, C. B., et al. (2007). Quality criteria were proposed for measurement properties of health status questionnaires. *Journal of Clinical Epidemiology*, 60(1), 34-42. [Scholar](https://scholar.google.com/scholar?q=%22Quality+criteria+were+proposed+for+measurement+properties+of+health+status+questionnaires%22) ; lu : volume 60, pp. 34-42 confirmés, numéro (1) absent du PDF | Critère « plus de 15 % des répondants au score minimal ou maximal » : bien autre chose que notre 15 % | [x] | [x] |

## 2. Éléments sans source (conventions du projet, à faire valider par un psychométricien)

| Élément de décision | Valeur | Justification actuelle | Validé |
|---|---|---|---|
| Plancher de la banque | **10 %** des questions les plus faciles | Ne pas dépendre d'une seule question | [ ] |
| Candidat sous le plancher | **15 %** de réussite moyenne au plancher | Appuyé (pas fixé) par l'information de la banque | [ ] |
| Zone d'indifférence | δ = 1 | La notion est publiée, pas la valeur | [ ] |
| Fausses alertes tolérées à θ_seuil + δ (H:3.1) | ≤ **1 %** | Choix du projet | [ ] |
| Arrêts utiles exigés à θ_seuil − δ (H:3.2) | ≥ **80 %** | Choix du projet | [ ] |
| Bornes des critères | 95 % unilatérales | Convention statistique courante | [ ] |
| Grilles de réglage | k ∈ {3, 4, 5} ; n_min ∈ {4, 6, 8, 10} ; 1 − α ∈ {0,8 ; 0,9 ; 0,95 ; 0,99} | Choix du projet ; Chen 2025 : précédents k = 2 et 3 (WISC-V), démarche « grille de règles + critères fixés à l'avance », pas de valeur pour un test adaptatif | [ ] |

## 3. Constats de lecture : nos hypothèses et les extraits qui les valident

### H:R3 : arrêter quand P(θ < θ_seuil) ≥ 1 − α (intervalle de confiance sous le seuil)

- Kingsbury & Weiss (1979), p. 7 : « If, on the other hand, the upper limit of the confidence interval falls below θm, the student is declared a nonmaster. »
- Kingsbury & Weiss (1979), p. 7 : « the probability that the true value of the achievement level parameter, θ, is within the bounds of the confidence interval is .95 » ; « Confidence intervals at differing confidence levels can be constructed using appropriate z-values from a normal distribution in place of the 1.96 ».
- Thompson, p. 1 : « Ability confidence intervals (ACI […]), originally termed adaptive mastery testing (Kingsbury & Weiss, 1983), terminate the test when a confidence interval for the examinee's θ is completely above or below the cutscore. »
- Thompson, p. 5 : « If the confidence interval falls completely below the cutscore, the examinee is classified as "fail." If the confidence interval contains the cutscore, another item is administered. »
- Morris et al., p. 21 : « another option would be to stop the CAT when there is sufficient confidence in the classification decision ».
- Ne valident pas R3 : Reckase (pp. 243-244) et Eggen (pp. 5-6) arrêtent par rapport de vraisemblance (SPRT), pas par intervalle de confiance.

### H:δ : juger R4 aux deux bornes d'une zone d'indifférence ((H:3.2) en θ_seuil − δ, (H:3.1) en θ_seuil + δ)

- Reckase, p. 243 : « a region must be specified around θc for which it does not matter whether a pass or a fail decision is made ».
- Reckase, p. 241 : « the error rates α and β hold for true values of p at p0 and p1. For true values of p more extreme than p0 or p1, the error rates are lower. »
- Reckase, p. 244 : « the value of the function is equal to 1 − α at θ0 and to β at θ1 ».
- Eggen, p. 4 : « A small region on both sides of this point, a so-called indifference zone, is selected. […] owing to measurement errors, making the right decision about examinees very near the cutting point can never be guaranteed. »
- Eggen, p. 5 : « Acceptable decision error rates are specified as follows: P(accept H0 | H0 is true) ≥ 1 − α, and P(accept H0 | H1 is true) ≤ β ».
- Thompson, p. 5 : « The space between the two is called the indifference region, and is often specified by adding and subtracting a user-defined value δ from the cutscore. »
- Wald (1945), p. 160 : « If p is equal to the marginal value p', we may say that it is indifferent to us whether the lot is accepted or rejected. […] it will be possible to select a value p0 < p' and a value p1 > p' such that the error is considered serious only if we accept the lot when p ≥ p1, or we reject the lot when p ≤ p0. »
- Wald (1945), p. 160 : « the probability of rejecting the lot is less than or equal to a preassigned value α whenever p ≤ p0, and the probability of accepting the lot is less than or equal to a preassigned value β whenever p ≥ p1. Thus, the tolerated risks are characterized by the four quantities p0, p1, α and β. »
- Wald (1945), p. 159 : le test de θ = θ0 contre θ > θ0 « is also suitable for testing the composite hypothesis that θ ≤ θ0, provided that the probability of rejecting the null hypothesis is ≤ α whenever the true value of θ is ≤ θ0 ».

### H:δ=1 : la valeur de δ est une convention

- Thompson, p. 6 : « a large indifference region with δ = 1.0 (θ1 = 0.0 and θ2 = 2.0). This introduces a certain amount of arbitrariness into the procedure ».
- Reckase, p. 245 : « three sets of limits of the indifference regions were used: ±.3, ±.8, ±1. »
- Eggen, p. 15 : zones testées « .1 ≤ δ ≤ .23 » : autres valeurs, aucune justification d'une valeur.

### H:simulation : évaluer R4 par simulation (taux d'arrêt selon θ, questions économisées)

- Reckase, p. 244 : « the OC and ASN functions can only be approximated using simulation techniques ».
- Reckase, p. 241 : « The OC function is defined as the probability of accepting hypothesis H0 as a function of the true proportion » : équivalent de notre taux d'arrêt selon θ.
- Wald (1945), p. 162, section 5.2.4 « The operating characteristic curve of the test » : courbe de la probabilité d'accepter le lot selon la vraie proportion p (fig. 3, p. 163).

### H:plancher : arrêt défini par rapport au plancher de la banque, pas par l'erreur standard

- Morris et al., p. 5 : « If there are few (or no) items that provide information at a particular trait level, an excessive number of items may be required to reach the SE cutoff. In fact, the CAT might administer all items in the bank without ever achieving the desired level of precision. »
- Morris et al., p. 7 : « the root mean square estimate (RMSE) can actually increase with the number of items administered ».
- Morris et al., p. 5 : longueur maximale fixe : « such rules are ad hoc, and are not likely to generalize to all persons or banks. »
- Morris et al., p. 7 : « A useful tool for evaluating bank sensitivity at various traits levels is the bank information function » : notre tableau d'information autour de θ_seuil.
- Thompson, p. 7 : « there must be sufficient information across θ for EB selection with ACI. »
- Ne valident pas : la définition du plancher (10 %) ni le seuil de 15 % ; Morris porte sur des questionnaires de santé (p. 3).

### H:R1 : k échecs consécutifs

- Chen et al., introduction : « the Block Design subtest […] is discontinued after two consecutive errors of the test participant, and […] the Similarities subtest of 23 ordered items is to be discontinued after three consecutive errors. »
- Chen et al., introduction : « discontinuing the test as soon as a single error occurs […] is likely also not the best way forward, given realistic human response behavior. »
- Chen et al., « Mapping the Accuracy-Efficiency Trade-Off Across Discontinue Rules » : « A discontinue rule based on the number of consecutive errors is generally suitable for progressive tests ».
- Ne valident pas : les valeurs {3, 4, 5} pour un test adaptatif (tests progressifs uniquement).

### H:contexte : pas de règle universelle ; une configuration par départ ; choix justifié

- Chen et al., résumé : « a universal discontinue rule likely does not exist and […] the optimal rule varies as a function of the desired efficiency-accuracy trade-off suitable for the intended test use and target population. »
- Chen et al., introduction : « the setting of such a discontinue rule cannot be done through an arbitrary procedure and needs proper justification and empirical support. »
- Chen et al., « Age-Dependent Discontinue Rules » : « the charts suggest stopping after seven errors for the 6-year-olds, but after only six errors for the 4-year-olds ».

### H:grille : comparer une grille de configurations sur les mêmes données

- Chen et al., « Mapping the Accuracy-Efficiency Trade-Off… » : « compare candidate discontinue rules of different strictness […] by retroactively applying these discontinue rules to empirical data and mapping these rules in terms of the reached efficiency and accuracy. »

### H:critères : seuils de (H:3.1) et (H:3.2) fixés à l'avance

- Chen et al., « Preliminary Screening for Further Follow-Up » : « set an a priori acceptable rate of false positives. This is a bit similar to deciding on an acceptable significance level ».
- Ne valident pas : les valeurs 1 % et 80 %.

### H:2PL : modèle à deux paramètres

- Eggen, p. 4 : « In this paper, the two-parameter logistic (2-PL) model is used ».

### H:information : information de Fisher du 2PL, a² · P · (1 − P)

- Birnbaum, p. 400 : modèle logistique Pg(θ) = Ψ[D·Lg(θ)], avec Lg(θ) = ag(θ − bg) (éq. 17.2.4) ; « The symbol D denotes a number that serves, at our convenience, as a unit scaling factor. […] we can and usually shall take D = 1.7 ».
- Birnbaum, p. 416 : pour le modèle logistique, poids de score localement optimal Wg(θ) = D·ag, et variance du terme pondéré σ²(WgUg | θ) = D² · ag² · ψ[D·Lg(θ)], où ψ = Ψ(1 − Ψ) = P · Q ; forme générale : P′g(θ)² / [Pg(θ) · Qg(θ)].
- Birnbaum, p. 418 : « The function I(θ, x) is called the information function of the scoring formula x » (éq. 17.7.10).
- Notre code calcule P = 1 / (1 + exp(a · (b − θ))) (`flash.js`, ligne 309) : c'est la forme de Birnbaum avec D = 1, d'où l'information a² · P · Q.
- Ne valide pas : la définition explicite de l'information d'une question isolée n'est pas dans ce chapitre (le titre cité couvre aussi les chapitres 18 à 20, non lus).

### H:15 % : notre 15 % n'est pas celui des effets plancher

- Terwee et al., p. 37, section 8 « Floor or ceiling effects » : « Floor or ceiling effects are considered to be present if more than 15% of respondents achieved the lowest or highest possible score, respectively [41]. »
- Terwee et al., p. 39, tableau 1 : note positive si « <15% of the respondents achieved the highest or lowest possible scores ».
- C'est une part de **répondants** au score extrême d'un questionnaire de santé ; notre 15 % est une **probabilité de réussite** moyenne sur les questions les plus faciles : les deux n'ont pas de lien ; la source primaire du critère de Terwee est McHorney & Tarlov (référence [41]).

## Annexe : hypothèses

| Code | Hypothèse du projet | Extraits |
|---|---|---|
| H:3.1 | Critère de la famille 3 : peu de faux arrêts ; à θ_seuil + δ, borne haute unilatérale à 95 % (Clopper-Pearson) des arrêts ≤ 1 % | fiche famille 3, sections 1 et 7 |
| H:3.2 | Critère de la famille 3 : beaucoup d'arrêts utiles ; à θ_seuil − δ, borne basse unilatérale à 95 % (Clopper-Pearson) des arrêts ≥ 80 % | fiche famille 3, sections 1 et 7 |
| H:3.3 | Critère de la famille 3 : la configuration retenue sur la série de réglage passe encore (H:3.1) et (H:3.2) sur des passations neuves (série de validation), vérifiée une seule fois | fiche famille 3, sections 1 et 7 |
| H:R3 | R3 : arrêter quand P(θ < θ_seuil) ≥ 1 − α, c'est-à-dire quand l'intervalle de confiance de θ est sous θ_seuil | section 3 (H:R3) |
| H:δ | Juger R4 aux deux bornes d'une zone d'indifférence : (H:3.2) en θ_seuil − δ, (H:3.1) en θ_seuil + δ | section 3 (H:δ) |
| H:δ=1 | La largeur δ = 1 est une convention, pas une valeur justifiée | section 3 (H:δ=1) |
| H:simulation | Évaluer R4 par simulation : taux d'arrêt selon θ, questions économisées | section 3 (H:simulation) |
| H:plancher | Définir l'arrêt par rapport au plancher de la banque, pas par l'erreur standard | section 3 (H:plancher) |
| H:R1 | R1 : arrêter après k échecs consécutifs | section 3 (H:R1) |
| H:contexte | Pas de règle universelle : configuration choisie selon le contexte (par départ), de façon justifiée | section 3 (H:contexte) |
| H:grille | Comparer une grille de configurations sur les mêmes passations | section 3 (H:grille) |
| H:critères | Seuils de (H:3.1) et (H:3.2) fixés à l'avance | section 3 (H:critères) |
| H:2PL | Modèle à deux paramètres (2PL) | section 3 (H:2PL) |
| H:information | Information de Fisher du 2PL, a² · P · (1 − P), pour le tableau d'information de la banque | section 3 (H:information) |
| H:15 % | Notre 15 % n'est pas celui des effets plancher des questionnaires | section 3 (H:15 %) |
