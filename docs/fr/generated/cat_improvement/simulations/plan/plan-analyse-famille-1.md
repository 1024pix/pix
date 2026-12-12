# Plan d'analyse : famille 1 (estimation de la capacité)

Statut : **rédigé ; décisions validées le 2026-11-30, mises à jour le 2026-12-09**

- **But :** dire, pour chaque paramétrage et chaque θ réel, si l'estimation θ̂ à la fin du test respecte les seuils de la [famille 1](../scenario/famille-1-estimation-capacite.md).
- **Données :** les passations du [plan de simulation](plan-simulation-famille-1.md).

Documents liés :

- [Plan de simulation](plan-simulation-famille-1.md)
- [Plan de code](plan-code-famille-1.md)

## Sommaire

1. [Notations](#1-notations)
2. [Contrôles préalables](#2-contrôles-préalables)
3. [Indicateurs et tests](#3-indicateurs-et-tests)
4. [Règles de décision](#4-règles-de-décision)
5. [Analyse intermédiaire (cellules indécises)](#5-analyse-intermédiaire-cellules-indécises)
6. [Livrables](#6-livrables)
7. [Points d'interprétation](#7-points-dinterprétation)
8. [Questions ouvertes](#8-questions-ouvertes)

---

## 1. Notations

- **Cellule** c = (départ d, `variationPercent` v, θ réel).
- **Paramétrage** = (d, v) : 10 paramétrages.
- Pour la passation i de la cellule c :
  - θ̂ᵢ : capacité après la 20e réponse (après la dernière réponse si la passation est plus courte ; impossible sans R4, voir section 2) ;
  - eᵢ = θ̂ᵢ − θ : erreur ;
  - sᵢ : `errorRate` après la 20e réponse ;
  - θ̂ᵢ,ₜ : capacité après la réponse t (pour I5).

## 2. Contrôles préalables

À faire avant tout calcul ; une anomalie est signalée, pas corrigée.

- **Longueur** : % de passations de moins de 20 réponses. Attendu : 0.
  - Sans R4, une passation ne peut pas être courte : quand la banque s'épuise, l'algorithme lève une erreur et le lancement s'arrête (voir le [plan de simulation](plan-simulation-famille-1.md), section 3).
  - Une passation courte (famille 3, avec R4) entrerait dans I1 à I3 avec le θ̂ de sa dernière réponse, et dans I5 seulement si elle a au moins 10 réponses.
- **Règle d'écart** : % de réponses dont la compétence figure dans les 6 réponses précédentes.
  - Non nul : la règle a été levée faute de questions (C11). À lire selon θ : attendu surtout chez les θ faibles (C22).
- **Questions possibles** : minimum du nombre de questions possibles, par θ.
  - **Attention** (vérifié dans `flash.js` le 2026-12-02) : ce nombre est **plafonné à 5** (`MAX_NUMBER_OF_RETURNED_CHALLENGES`) ; l'algorithme ne renvoie que les 5 questions de meilleure information parmi celles qui passent les règles.
  - Lecture : 5 = normal ; 1 à 4 = moins de 5 questions passaient les règles (banque qui s'épuise pour ce θ) ; aucune question = erreur de l'algorithme, lancement arrêté (pas de passation enregistrée).
  - Il ne dit pas si les questions servies sont adaptées au candidat : voir la règle d'écart levée et la banque (questions faciles par compétence).
- **Passations par cellule** : nombre de cellules lues, minimum et maximum de passations par cellule.
  - Attendu : le même nombre partout dans un lancement (200 au temps 1) ; après le temps 2, 500 pour les cellules complétées.
  - Un écart sans complément signale un lot manquant ou en double.
- **Reproductibilité** : rejouer 5 passations à partir de leur graine ; résultat identique attendu.
  - **Reporté** (plan de code, section 0.2) : demande de recharger la version et la banque dans l'analyse. En attendant, la reproductibilité repose sur les tests (rejeu à graine égale, garde-fou sur `Math.random`, lancement repris ou réutilisé identique à un lancement complet).

## 3. Indicateurs et tests

Calculés pour chaque cellule, avec n passations.

| Indicateur | Calcul | Intervalle | Test |
|---|---|---|---|
| **I1. Biais** | ē = moyenne des eᵢ | IC à 95 % : ē ± t₀,₉₇₅ × écart-type(e) / √n | H1.1 réussie si IC ⊂ [−0,25 ; 0,25] (bornes comprises) |
| **I2. Erreur** | p₁ = % des \|eᵢ\| < 1 | Borne basse unilatérale à 95 % (Clopper-Pearson) | H1.2 réussie si borne basse ≥ 80 % |
| **I3. Calibration** | p_cov = % des \|eᵢ\| ≤ 1,96 × sᵢ | IC bilatéral à 95 % (Clopper-Pearson) | H1.3 en échec seulement si l'IC est entièrement hors de [90 % ; 98 %] (décidé le 2026-12-03) |
| **I4. Départ** | Pour (v, θ) : max − min des ē entre les 5 départs, calculés sur les passations appariées (numéros de passation présents à tous les départs) | IC à 95 % (Student) des différences appariées eᵢ(départ au ē le plus haut) − eᵢ(départ au ē le plus bas) | H1.4 : lecture, écart ≤ 0,25 |
| **I5. Pente initiale** | Par passation : sᵢ = moyenne des Δₜ = \|θ̂ᵢ,ₜ − θ̂ᵢ,ₜ₋₁\| pour t de 1 à 10 (θ̂ᵢ,₀ = départ) ; par cellule : moyenne des sᵢ | IC à 95 % (Student) | H1.5 réussie si borne haute < 0,5, sur les cellules où \|θ − départ\| < 5 (décidé le 2026-12-01) |

- **I5, compléments :**
  - courbe de la pente moyenne Δₜ selon t (1 à 20), et de \|θ̂ₜ − θ\| moyen selon t : sert à choisir c ;
  - **Attention** : avec `variationPercent` = 0,5, le capage limite Δₜ ; la pente peut être faible parce que θ̂ est freiné, pas parce qu'il est stable. Lire I5 avec I1.
- **I4, compléments** (codé le 2026-12-09) :
  - la paire de départs extrêmes est choisie au vu des données : l'IC est indicatif (il n'est pas corrigé de ce choix) ;
  - au temps 2, seules les cellules complétées à tous les départs ont des passations 200 à 499 appariées : l'écart d'un θ porte sur les passations communes.
- **Calcul exact, arrondi en sortie** : verdicts, écart de I4 et EQM moyenne sont calculés sur les valeurs exactes ; `resultats.json` arrondit à 4 décimales.
- **Compléments descriptifs**, par cellule :
  - écart-type de θ̂ et EQM = ē² + variance : d'où vient l'erreur ;
  - rapport `errorRate` moyen / écart-type de θ̂ (idéal : 1) : sens de l'erreur de calibration ;
  - médiane et quantiles 5 % / 95 % de e : asymétrie aux bornes de l'échelle.
- **Note sur I1** : un test d'équivalence classique (TOST à 5 %) utilise un IC à 90 %. On garde l'IC à 95 %, plus prudent, comme noté dans la famille 1.

## 4. Règles de décision

- **Cellule réussie** : H1.1, H1.2 et H1.3 réussies.
- **Bande de validité** d'un paramétrage (décidé le 2026-12-03) : le plus grand intervalle de θ contenant 0 où toutes les cellules réussissent ; aucune si θ = 0 échoue.
  - Les échecs au bord de la banque (θ extrêmes) sont une **limite de la banque**, hors verdict : listés avec leur critère, sans juger le paramétrage sur toute la grille.
  - Remplace « paramétrage acceptable » (toutes les cellules réussies de θ = −7 à 7).
  - **critère limitant** : H1.1, H1.2 ou H1.3, selon le θ.
- **H1.4** : lue sur les courbes ; signalée si l'écart dépasse 0,25 pour au moins un θ de la bande de validité.
  - Par paramétrage (d, v) : θ de sa bande où l'écart du groupe (v, θ) dépasse 0,25 (`departureAlerts` dans `resultats.json`, colonne de la synthèse).
- **H1.5** : c = 0,5, jugée seulement sur la zone |θ − départ| < 5 (décidé le 2026-12-01) ; **informative** (décidé le 2026-12-01) : hors de la règle d'acceptation et du choix du paramétrage.
  - Hors zone : I5 calculé et tracé, sans verdict.
  - Présentation par départ, zone marquée sur les courbes ; bilan : nombre de cellules de la zone où H1.5 est tenue, par paramétrage.
    - `slopeHeld` = { `held`, `zone` } : `zone` = cellules du paramétrage dans la zone ; `held` = celles où H1.5 est réussie. Une cellule de la zone sans verdict (pas d'IC, ex. aucune passation d'au moins 10 réponses) compte dans `zone`, pas dans `held`.
    - La zone suit le départ : `zone` varie d'un paramétrage à l'autre ; comparer les rapports `held` / `zone` (colonne « H1.5 tenue (zone) » de la page).
  - Réserve : au début du test, θ̂ doit bouger pour quitter le départ ; une pente initiale faible pour un départ loin de θ signale plutôt un θ̂ bloqué près du départ. À lire avec I1 et I4.
- **Choix du paramétrage retenu** (décidé le 2026-12-03, remplace la règle du 2026-11-30) :
  1. prendre celui qui a la plus grande bande de validité ;
  2. à égalité, garder le paramétrage actuel (départ −3, `variationPercent` 0,5) s'il en fait partie ;
  3. sinon, prendre celui qui a la plus petite erreur moyenne (EQM moyenne sur les θ de la bande).
  - Seuls les paramétrages qui tiennent θ = 0 (bande de validité non vide) sont candidats ; aucun : rien n'est retenu.
  - `retained.ruleStep` = l'étape qui a désigné le paramétrage (1, 2 ou 3 ; `null` quand rien n'est retenu), `retained.reason` = son libellé ; affichés sous le tableau des paramétrages.
    - Étape 1 : choix net ; étapes 2 et 3 : départage d'une égalité, choix plus fragile.
  - Étape 3 : une EQM absente compte comme la plus grande ; à EQM égales, le premier paramétrage dans l'ordre des cellules est retenu (cas non tranché, improbable sur des valeurs exactes).
  - Le paramétrage retenu sert de base aux familles 2 et 3.

## 5. Analyse intermédiaire (cellules indécises)

Après le temps 1 (N = 200), pour décider du complément.

- **Cellule indécise** : pour H1.1 ou H1.2, plus de passations peuvent encore changer le verdict.
  - H1.1 : IC du biais à cheval sur −0,25 ou sur 0,25, seuil **strictement** à l'intérieur (une borne pile sur le seuil tranche le verdict, corrigé le 2026-12-09).
  - H1.2 (revue de code du 2026-12-02) : borne basse **unilatérale** de p₁ sous 80 % (H1.2 en échec) et borne haute de l'IC bilatéral à 95 % qui atteint 80 %.
    - Une cellule réussie sur H1.2 n'est donc jamais complétée, même si l'IC bilatéral contient 80 % (ex. 170 succès sur 200 : borne unilatérale 0,802, réussie).
  - H1.3 : jamais indécise depuis le 2026-12-03 (échec seulement si l'IC est entièrement hors de [90 % ; 98 %]).
- Les cellules indécises sont complétées à N = 500 ; les autres restent à N = 200.
- **Passations pour conclure** (2026-12-12) : pour chaque hypothèse indécise, nombre de passations où l'IC ne contiendrait plus le seuil, estimé sur les résultats obtenus (H1.1 : même biais moyen, même dispersion, demi-largeur en 1/√n ; H1.2 : même part de passations précises, bornes Clopper-Pearson) ; par pas de 100, « hors de portée » au-delà de 50 000 ; dans `resultats.json` (`passationsToDecide`) et dans le rapport (bandeau, tableau des cellules indécises, info-bulles) ; recalculé à l'affichage pour les analyses antérieures.
- **Sortie** : liste des cellules à compléter, avec le critère en cause.

## 6. Livrables

- **Résultats en JSON** (`analyses/<analysisId>/resultats.json`, rangés sous l'UUID de l'analyse finale) :
  - une entrée par cellule : n, ē et son IC, p₁ et sa borne, p_cov et son IC, I5 et son IC, réussite par hypothèse ;
  - une entrée par paramétrage : bande de validité, cellules en échec avec leur critère, EQM moyenne sur la bande, H1.5 tenue sur la zone, θ de la bande où H1.4 est signalée ;
  - le paramétrage retenu, avec l'étape de la règle de choix qui l'a désigné ;
  - l'effet du départ (I4) par (v, θ) : biais moyen de chaque départ sur les passations appariées, écart, IC, départs extrêmes ;
  - la version des règles d'analyse (`rulesVersion`) : une page réaffichée depuis une analyse plus ancienne le signale par un bandeau (verdicts non recalculés).
- **Rappel des hypothèses en tout premier** (JSON et page, demandé le 2026-12-02) : H1.1 à H1.5, énoncé, indicateur, seuil, validation, rôle ; seuils lus dans `thresholds.js`.
  - Sur la page, suivi de la description des indicateurs I1 à I5 (calcul et compléments, repris de la section 5 de la fiche de la famille 1 ; ajouté le 2026-12-09).
- **Résumé en tête** (JSON et page, demandé le 2026-12-01) : cellules regroupées par nombre d'hypothèses en échec (toutes réussies, n − 1, n − 2…), puis par combinaison et par paramétrage, θ en plages ; H1.4 et H1.5 comptées mais marquées informatives.
- **Courbes interactives** dans une page HTML (`analyses/<analysisId>/rapport.html`), construite à partir de ce JSON :
  - filtres par départ et par `variationPercent` ; valeurs au survol ;
  - seuils dessinés sur les courbes.
- **Courbes**, une par indicateur, θ en abscisse :
  - I1 : biais avec IC, bande ±0,25 ; une courbe par départ, un panneau par `variationPercent` ;
  - I2 : p₁ avec sa borne basse, ligne à 80 % ;
  - I3 : couverture avec IC, bande 90–98 % ; rapport `errorRate` / écart-type ;
  - I4 : écart entre départs avec l'IC des différences appariées, ligne à 0,25 ; ē selon le départ, pour θ = −6, −3, 0, 3, 6 (ceux présents dans la grille) ;
  - I5 : pente moyenne sur les questions 1 à 10 selon θ, avec IC, une courbe par départ ; ligne à c une fois défini ;
  - pente moyenne Δₜ selon t (1 à 20), pour quelques θ et chaque départ : sert à choisir c.
- **Synthèse** dans la section 7 de la famille 1 : bandes de validité, paramétrage retenu, conclusions sur H1.1 à H1.5.

### 6.1 Champs des fichiers de sortie

Correspondance entre les champs et les notations de ce plan (ajoutée le 2026-12-09). Valeurs arrondies à 4 décimales dans les fichiers (exposition : 2), décisions prises avant sur les valeurs exactes.

**`resultats.json`, en tête**

| Champ | Contenu |
|---|---|
| `analysisId`, `rulesVersion` | UUID de l'analyse finale ; date des règles d'analyse (bandeau si la page est réaffichée avec des règles plus récentes) |
| `simulationIds`, `reusedSimulationIds` | Lancements lus ; lancements dont des passations ont été réutilisées |
| `planName`, `planHash`, `planKeys`, `versionId` | Nom du plan, empreinte SHA-256, clés du plan sur le bucket, version de certification |
| `configuration` | `locale`, `accessibilityAdjustmentNeeded` ; `fixed` : réglages de l'algorithme communs à toutes les cellules (version puis plan), sans ceux que la grille fait varier ; `grid` : paramètres qui varient, tels qu'écrits dans le plan |
| `thresholds` | Seuils (copie de `thresholds.js`) : `bias` (H1.1), `precisionError` et `precisionShare` (H1.2), `coverageMultiplier` et `coverage` (H1.3), `departureSpread` (H1.4), `slope` et `slopeMaxStartDistance` (H1.5), `confidence` |
| `retained` | `settingKey`, `ruleStep`, `reason` : section 4 |

**`cells` : une entrée par cellule**

| Champ | Notation |
|---|---|
| `cellKey`, `cell` | Clé et paramètres de la cellule (d, v, θ) |
| `n` | Passations qui ont au moins une réponse |
| `bias`, `biasInterval` | ē et son IC (I1) |
| `precisionShare`, `precisionLowerBound`, `precisionInterval` | p₁, sa borne basse unilatérale (verdict H1.2), son IC bilatéral (cellule indécise, section 5) |
| `coverage`, `coverageInterval` | p_cov et son IC (I3) |
| `slope`, `slopeInterval`, `inSlopeZone` | I5 (moyenne des sᵢ), son IC, cellule dans la zone \|θ − départ\| < 5 |
| `verdicts` | Réussite de H1.1, H1.2, H1.3, H1.5 (`null` : H1.5 non jugée) |
| `passed`, `failedHypotheses`, `undecidedHypotheses` | Cellule réussie (H1.1 à H1.3) ; hypothèses en échec ; hypothèses indécises (section 5) |
| `sdEstimate`, `meanSquaredError` | Écart-type de e (donc de θ̂, θ étant fixe) ; EQM = ē² + écart-type² |
| `errorRateRatio` | `errorRate` moyen / écart-type de e (idéal : 1 ; `null` si l'écart-type est nul) |
| `errorQuantiles` | `q05`, `median`, `q95` de e |
| `meanDeltaByQuestion`, `meanAbsoluteErrorByQuestion` | Δₜ moyen et \|θ̂ₜ − θ\| moyen, pour t = 1, 2… (courbes de choix de c) |

**`settings` : une entrée par paramétrage (d, v)**

| Champ | Contenu |
|---|---|
| `settingKey`, `setting`, `isCurrent` | Clé, départ et `variationPercent`, paramétrage actuel |
| `heldRange`, `heldRangeWidth` | Bande de validité [θ bas ; θ haut] et sa largeur (`null` si θ = 0 échoue) |
| `meanSquaredErrorInRange` | Moyenne des EQM des cellules de la bande (étape 3 du choix) |
| `failures` | Cellules en échec : θ et hypothèses en échec |
| `slopeHeld` | { `held`, `zone` } : section 4, H1.5 |
| `departureAlerts` | θ de la bande où H1.4 est signalée |

**`departureEffects` : une entrée par groupe (v, θ), départs confondus (I4)**

| Champ | Contenu |
|---|---|
| `groupKey`, `cell` | Clé et paramètres du groupe, sans le départ |
| `numberOfPairs` | Passations appariées : numéros présents à tous les départs |
| `meanErrors` | ē de chaque départ sur les passations appariées (`initialCapacity`, `meanError`) |
| `highestStart`, `lowestStart` | Départs au ē le plus haut et le plus bas |
| `spread`, `spreadInterval` | Écart entre ces deux ē ; IC des différences appariées |
| `withinThreshold` | Écart exact ≤ 0,25 (H1.4 non signalée) |

- Groupe à un seul départ ou sans passation appariée : seulement `groupKey`, `cell` et `numberOfPairs`.

**`exposure`**

- `competences` : `competenceId` et `label` (index 1.1, 1.2… lu dans le référentiel ; l'id à défaut).
- `settings` : questions distinctes vues par paramétrage, tous θ confondus (`distinctChallenges`).
- `cells` : par cellule, `distinctChallenges` ; compétences distinctes par passation, en moyenne (`meanDistinctCompetences`) et au minimum (`minDistinctCompetences`) ; nombre moyen de réponses par compétence (`meanCompetenceCounts`, dans l'ordre de `competences`).

**`controles-prealables.json`** (les deux temps, section 2)

| Champ | Contenu |
|---|---|
| `numberOfPassations` | Passations lues |
| `passationsPerCell` | `numberOfCells`, `minimum`, `maximum` |
| `shortPassations` | `count`, `share`, `cellKeys` des passations courtes |
| `competenceGap` | Règle d'écart : réponses contrôlées (`checkedAnswers`), en violation (`violations`), part (`share`), part par θ (`byCapacity`) |
| `minimumAvailableChallengesByCapacity` | Minimum de questions possibles, par θ |

- Une réponse est en violation quand sa compétence figure dans les `challengesBetweenSameCompetence` réponses précédentes (6 ici) ; sans ce réglage, la passation n'est pas contrôlée.

**`cellules-a-completer.json`** (analyse intermédiaire, section 5)

- `cellKeys` : cellules à compléter, lues par le temps 2 (`--fromAnalysisId`) ;
- `cells` : les mêmes, avec leurs hypothèses indécises (`undecidedHypotheses`).

**Résumé dans le manifeste de l'analyse** (`outputs.summary`, repris par le rapport des lancements)

- Les deux temps : `numberOfPassations`, `shortPassationShare`, `competenceGapViolationShare`, `numberOfCells`, `passedCells`.
- Intermédiaire : `cellsToComplete` (nombre de cellules à compléter).
- Finale : `settingsHoldingZero` (paramétrages qui tiennent θ = 0), `retained`.

## 7. Points d'interprétation

- **A priori recentré** (C14) : l'a priori est une gaussienne centrée sur la dernière capacité. θ̂ est donc attiré vers la capacité de départ au début du test ; c'est ce que mesure H1.4.
- **`errorRate` et capage** : `errorRate` est calculé autour de la capacité **plafonnée**, pas autour de la moyenne du postérieur. Avec `variationPercent` = 0,5, un plafonnement actif gonfle donc `errorRate` : à garder en tête pour lire I3.
- **Bornes de l'échelle** : la grille du postérieur va de −9 à 8,775 (C15). Près des bornes (θ = 8 dans la grille tirée de la banque), θ̂ ne peut pas dépasser beaucoup la vraie valeur : l'erreur y est asymétrique.
- **Paramétrages appariés** : pour un même θ, les paramétrages partagent les graines. Les tests par cellule (H1.1 à H1.3) n'en sont pas affectés ; les comparaisons entre paramétrages (I4, choix) utilisent les différences passation par passation.
  - Au temps 2, seules les cellules indécises sont complétées : les passations 200 à 499 ne sont appariées qu'entre cellules complétées.
- **Cellules non indépendantes** : les θ d'un paramétrage (25 pour la version 23) partagent la même banque. Un échec isolé au milieu d'une plage réussie doit être relu (hasard ou trou dans la banque ?).

## 8. Questions ouvertes

- **Bord de la banque** : tranché le 2026-12-03 ; limite de la banque, hors verdict ; choix sur la bande de validité seule (section 4).
- Outil d'analyse : Node avec `jstat`, courbes en page HTML (décidé le 2026-11-30) ; voir le [plan de code](plan-code-famille-1.md).

---

## Changelog

- **2026-12-12** : passations pour conclure de chaque cellule indécise, estimées sur les résultats obtenus (pas en dur), dans `resultats.json` et le rapport.
- **2026-12-11** : page : export des graphiques (PNG, SVG) ; légendes et axes avec leur unité ; paramétrage retenu mis en évidence dans les tableaux.
- **2026-12-09** : premier onglet de la page : description des indicateurs I1 à I5 après le rappel des hypothèses.
- **2026-12-09** : champs des fichiers de sortie expliqués (section 6.1 : `resultats.json`, `controles-prealables.json`, `cellules-a-completer.json`, résumé du manifeste) ; `slopeHeld` et `ruleStep` détaillés (section 4) ; contrôle « passations par cellule » ajouté à la section 2.
- **2026-12-09** : I4 codé par différences appariées (écart sur les passations communes, IC de la différence entre départs extrêmes, signalement sur la bande, courbe ē selon le départ) ; règle « indécise » alignée sur le code (H1.1 au seuil strict, H1.2 sur la borne unilatérale, revue du 2026-12-02) ; contrôle de reproductibilité marqué reporté ; passations courtes impossibles sans R4 ; livrables sans « acceptable » ; version des règles dans les résultats ; calcul exact, arrondi en sortie ; grille tirée de la banque.
- **2026-12-03** : H1.3 en échec seulement si l'IC est entièrement hors de [90 % ; 98 %] ; bord de la banque hors verdict ; bande de validité par paramétrage ; nouvelle règle de choix (plus grande bande, puis actuel, puis EQM).
- **2026-12-02** : contrôle « questions possibles » : nombre plafonné à 5 par l'algorithme ; lecture précisée.
- **2026-12-02** : livrables : rappel des hypothèses en tête du rapport.
- **2026-12-01** : livrables : résumé en tête des cellules par nombre d'hypothèses en échec.
- **2026-12-01** : H1.5 informative (décision de l'utilisateur) : hors de la règle d'acceptation et du choix du paramétrage.
- **2026-12-01** : H1.5 avec c = 0,5, jugée sur la zone |θ − départ| < 5 seulement.
- **2026-12-01** : c = 0,4 ; H1.5 tenable seulement pour |θ − départ| < 4, zone à marquer sur les courbes.
- **2026-12-01** : livrables rangés sous l'UUID de l'analyse (`analyses/<analysisId>/`).
- **2026-12-01** : règle de choix confirmée (combinaison complète).
- **2026-12-01** : vérification finale : statut mis à jour ; question « aucun paramétrage acceptable » rattachée à la règle de choix.
- **2026-11-30** : livrables : résultats en JSON (au lieu de CSV et Markdown) et courbes interactives en page HTML.
- **2026-11-30** : I7 supprimé (mal formulé) ; la courbe de la pente selon t et la mise en garde sur le capage passent sous I5.
- **2026-11-30** : ajout de I5 et H1.5 (pente moyenne sur les 10 premières questions < c, c à définir) ; ε de I7 = c, l'ancienne valeur 0,1 est abandonnée.
- **2026-11-30** : paramétrages appariés : I4 par différences appariées ; point d'interprétation ajouté.
- **2026-11-30** : règle de choix du paramétrage retenu (section 4) : actuel s'il est acceptable, sinon plus grande plage tenue, à égalité plus petite erreur moyenne.
- **2026-11-30** : ε de I7 validé à 0,1.
- **2026-11-30** : création.
