# Plan d'analyse : famille 1 (estimation de la capacité)

Statut : **rédigé ; décisions validées le 2026-11-30**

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
  - θ̂ᵢ : capacité après la 20e réponse ;
  - eᵢ = θ̂ᵢ − θ : erreur ;
  - sᵢ : `errorRate` après la 20e réponse ;
  - θ̂ᵢ,ₜ : capacité après la réponse t (pour I5).

## 2. Contrôles préalables

À faire avant tout calcul ; une anomalie est signalée, pas corrigée.

- **Longueur** : % de passations de moins de 20 réponses (banque épuisée). Attendu : 0.
- **Règle d'écart** : % de réponses dont la compétence figure dans les 6 réponses précédentes.
  - Non nul : la règle a été levée faute de questions (C11). À lire selon θ : attendu surtout chez les θ faibles (C22).
- **Questions possibles** : minimum du nombre de questions possibles, par θ.
  - **Attention** (vérifié dans `flash.js` le 2026-12-02) : ce nombre est **plafonné à 5** (`MAX_NUMBER_OF_RETURNED_CHALLENGES`) ; l'algorithme ne renvoie que les 5 questions de meilleure information parmi celles qui passent les règles.
  - Lecture : 5 = normal ; 1 à 4 = moins de 5 questions passaient les règles (banque qui s'épuise pour ce θ) ; 0 = passation arrêtée.
  - Il ne dit pas si les questions servies sont adaptées au candidat : voir la règle d'écart levée et la banque (questions faciles par compétence).
- **Reproductibilité** : rejouer 5 passations à partir de leur graine ; résultat identique attendu.

## 3. Indicateurs et tests

Calculés pour chaque cellule, avec n passations.

| Indicateur | Calcul | Intervalle | Test |
|---|---|---|---|
| **I1. Biais** | ē = moyenne des eᵢ | IC à 95 % : ē ± t₀,₉₇₅ × écart-type(e) / √n | H1.1 réussie si IC ⊂ [−0,25 ; 0,25] |
| **I2. Erreur** | p₁ = % des \|eᵢ\| < 1 | Borne basse unilatérale à 95 % (Clopper-Pearson) | H1.2 réussie si borne basse ≥ 80 % |
| **I3. Calibration** | p_cov = % des \|eᵢ\| ≤ 1,96 × sᵢ | IC bilatéral à 95 % (Clopper-Pearson) | H1.3 en échec seulement si l'IC est entièrement hors de [90 % ; 98 %] (décidé le 2026-12-03) |
| **I4. Départ** | Pour (v, θ) : max − min des ē entre les 5 départs | Différences appariées (même graine) entre départs : moyenne et IC à 95 % | H1.4 : lecture, écart ≤ 0,25 |
| **I5. Pente initiale** | Par passation : sᵢ = moyenne des Δₜ = \|θ̂ᵢ,ₜ − θ̂ᵢ,ₜ₋₁\| pour t de 1 à 10 (θ̂ᵢ,₀ = départ) ; par cellule : moyenne des sᵢ | IC à 95 % (Student) | H1.5 réussie si borne haute < 0,5, sur les cellules où \|θ − départ\| < 5 (décidé le 2026-12-01) |

- **I5, compléments :**
  - courbe de la pente moyenne Δₜ selon t (1 à 20), et de \|θ̂ₜ − θ\| moyen selon t : sert à choisir c ;
  - **Attention** : avec `variationPercent` = 0,5, le capage limite Δₜ ; la pente peut être faible parce que θ̂ est freiné, pas parce qu'il est stable. Lire I5 avec I1.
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
- **H1.5** : c = 0,5, jugée seulement sur la zone |θ − départ| < 5 (décidé le 2026-12-01) ; **informative** (décidé le 2026-12-01) : hors de la règle d'acceptation et du choix du paramétrage.
  - Hors zone : I5 calculé et tracé, sans verdict.
  - Présentation par départ, zone marquée sur les courbes ; bilan : nombre de cellules de la zone où H1.5 est tenue, par paramétrage.
  - Réserve : au début du test, θ̂ doit bouger pour quitter le départ ; une pente initiale faible pour un départ loin de θ signale plutôt un θ̂ bloqué près du départ. À lire avec I1 et I4.
- **Choix du paramétrage retenu** (décidé le 2026-12-03, remplace la règle du 2026-11-30) :
  1. prendre celui qui a la plus grande bande de validité ;
  2. à égalité, garder le paramétrage actuel (départ −3, `variationPercent` 0,5) s'il en fait partie ;
  3. sinon, prendre celui qui a la plus petite erreur moyenne (EQM moyenne sur les θ de la bande).
  - Le paramétrage retenu sert de base aux familles 2 et 3.

## 5. Analyse intermédiaire (cellules indécises)

Après le temps 1 (N = 200), pour décider du complément.

- **Cellule indécise** : pour au moins une des hypothèses H1.1 à H1.3, l'intervalle **contient le seuil**.
  - H1.1 : IC du biais à cheval sur −0,25 ou sur 0,25.
  - H1.2 : IC bilatéral à 95 % de p₁ qui contient 80 %.
  - H1.3 : IC de la couverture qui contient 90 % ou 98 % (règle du temps 1 ; depuis le 2026-12-03, H1.3 n'est plus jamais indécise).
- Les cellules indécises sont complétées à N = 500 ; les autres restent à N = 200.
- **Sortie** : liste des cellules à compléter, avec le critère en cause.

## 6. Livrables

- **Résultats en JSON** (`analyses/<analysisId>/resultats.json`, rangés sous l'UUID de l'analyse finale) :
  - une entrée par cellule : n, ē et son IC, p₁ et sa borne, p_cov et son IC, I5 et son IC, réussite par hypothèse ;
  - une entrée par paramétrage : acceptable ou non, plage tenue, critère limitant ;
  - le paramétrage retenu, avec l'étape de la règle de choix qui l'a désigné.
- **Rappel des hypothèses en tout premier** (JSON et page, demandé le 2026-12-02) : H1.1 à H1.5, énoncé, indicateur, seuil, validation, rôle ; seuils lus dans `thresholds.js`.
- **Résumé en tête** (JSON et page, demandé le 2026-12-01) : cellules regroupées par nombre d'hypothèses en échec (toutes réussies, n − 1, n − 2…), puis par combinaison et par paramétrage, θ en plages ; H1.4 et H1.5 comptées mais marquées informatives.
- **Courbes interactives** dans une page HTML (`analyses/<analysisId>/rapport.html`), construite à partir de ce JSON :
  - filtres par départ et par `variationPercent` ; valeurs au survol ;
  - seuils dessinés sur les courbes.
- **Courbes**, une par indicateur, θ en abscisse :
  - I1 : biais avec IC, bande ±0,25 ; une courbe par départ, un panneau par `variationPercent` ;
  - I2 : p₁ avec sa borne basse, ligne à 80 % ;
  - I3 : couverture avec IC, bande 90–98 % ; rapport `errorRate` / écart-type ;
  - I4 : ē selon le départ, pour quelques θ (−6, −3, 0, 3, 6) ;
  - I5 : pente moyenne sur les questions 1 à 10 selon θ, avec IC, une courbe par départ ; ligne à c une fois défini ;
  - pente moyenne Δₜ selon t (1 à 20), pour quelques θ et chaque départ : sert à choisir c.
- **Synthèse** dans la section 7 de la famille 1 : paramétrages acceptables, plages tenues, conclusions sur H1.1 à H1.5.

## 7. Points d'interprétation

- **A priori recentré** (C14) : l'a priori est une gaussienne centrée sur la dernière capacité. θ̂ est donc attiré vers la capacité de départ au début du test ; c'est ce que mesure H1.4.
- **`errorRate` et capage** : `errorRate` est calculé autour de la capacité **plafonnée**, pas autour de la moyenne du postérieur. Avec `variationPercent` = 0,5, un plafonnement actif gonfle donc `errorRate` : à garder en tête pour lire I3.
- **Bornes de l'échelle** : la grille du postérieur va de −9 à 8,775 (C15). À θ = ±7, θ̂ ne peut pas dépasser beaucoup la vraie valeur : l'erreur y est asymétrique.
- **Paramétrages appariés** : pour un même θ, les paramétrages partagent les graines. Les tests par cellule (H1.1 à H1.3) n'en sont pas affectés ; les comparaisons entre paramétrages (I4, choix) utilisent les différences passation par passation.
  - Au temps 2, seules les cellules indécises sont complétées : les passations 200 à 499 ne sont appariées qu'entre cellules complétées.
- **Cellules non indépendantes** : les 29 θ d'un paramétrage partagent la même banque. Un échec isolé au milieu d'une plage réussie doit être relu (hasard ou trou dans la banque ?).

## 8. Questions ouvertes

- **Bord de la banque** : tranché le 2026-12-03 ; limite de la banque, hors verdict ; choix sur la bande de validité seule (section 4).
- Outil d'analyse : Node avec `jstat`, courbes en page HTML (décidé le 2026-11-30) ; voir le [plan de code](plan-code-famille-1.md).

---

## Changelog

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
