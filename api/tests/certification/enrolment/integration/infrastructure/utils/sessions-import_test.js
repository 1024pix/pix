import { expect } from 'chai';

import { getCsvHeaders } from '../../../../../../src/certification/enrolment/infrastructure/utils/sessions-import.js';
const BOM_CHAR = '\ufeff';

describe('Integration | Infrastructure | Files | sessions-import', function () {
  context('#getCsvHeaders', function () {
    context('when should display billing mode', function () {
      context('when no habilitation labels are passed', function () {
        it('should return the correct values without complementary certification columns', async function () {
          // when
          const habilitationLabels = [];
          const shouldDisplayBillingModeColumns = true;
          const result = await getCsvHeaders({ habilitationLabels, shouldDisplayBillingModeColumns });

          // then
          const expectedResult = `${BOM_CHAR}"Numéro de session préexistante";"* Nom du site";"* Nom de la salle";"* Date de début (format: JJ/MM/AAAA)";"* Heure de début (heure locale format: HH:MM)";"* Surveillant(s)";"Observations (optionnel)";"* Nom de naissance";"* Prénom";"* Date de naissance (format: JJ/MM/AAAA)";"* Sexe (M ou F)";"Code INSEE de la commune de naissance";"Code postal de la commune de naissance";"Nom de la commune de naissance";"* Pays de naissance";"E-mail du destinataire des résultats (formateur, enseignant…)";"E-mail de convocation";"Identifiant externe";"Temps majoré ? (exemple format: 33%)";"* Tarification part Pix (Gratuite, Prépayée ou Payante)";"Code de prépaiement (si Tarification part Pix Prépayée)";"Accessibilité"`;
          expect(result).to.equal(expectedResult);
        });
      });

      context('when habilitation labels are passed', function () {
        it('should return the correct values with complementary certification columns', async function () {
          // given
          const habilitationLabels = ['Pix 1', 'Pix 2'];
          const shouldDisplayBillingModeColumns = true;

          // when
          const result = await getCsvHeaders({ habilitationLabels, shouldDisplayBillingModeColumns });

          // then
          const expectedResult = `${BOM_CHAR}"Numéro de session préexistante";"* Nom du site";"* Nom de la salle";"* Date de début (format: JJ/MM/AAAA)";"* Heure de début (heure locale format: HH:MM)";"* Surveillant(s)";"Observations (optionnel)";"* Nom de naissance";"* Prénom";"* Date de naissance (format: JJ/MM/AAAA)";"* Sexe (M ou F)";"Code INSEE de la commune de naissance";"Code postal de la commune de naissance";"Nom de la commune de naissance";"* Pays de naissance";"E-mail du destinataire des résultats (formateur, enseignant…)";"E-mail de convocation";"Identifiant externe";"Temps majoré ? (exemple format: 33%)";"* Tarification part Pix (Gratuite, Prépayée ou Payante)";"Code de prépaiement (si Tarification part Pix Prépayée)";"Pix 1 ('oui' ou laisser vide)";"Pix 2 ('oui' ou laisser vide)";"Accessibilité"`;
          expect(result).to.equal(expectedResult);
        });
      });
    });

    context('when should not display billing mode', function () {
      it('should return the correct values without billing mode columns', async function () {
        // when
        const habilitationLabels = [];
        const shouldDisplayBillingModeColumns = false;
        const result = await getCsvHeaders({ habilitationLabels, shouldDisplayBillingModeColumns });

        // then
        const expectedResult = `${BOM_CHAR}"Numéro de session préexistante";"* Nom du site";"* Nom de la salle";"* Date de début (format: JJ/MM/AAAA)";"* Heure de début (heure locale format: HH:MM)";"* Surveillant(s)";"Observations (optionnel)";"* Nom de naissance";"* Prénom";"* Date de naissance (format: JJ/MM/AAAA)";"* Sexe (M ou F)";"Code INSEE de la commune de naissance";"Code postal de la commune de naissance";"Nom de la commune de naissance";"* Pays de naissance";"E-mail du destinataire des résultats (formateur, enseignant…)";"E-mail de convocation";"Identifiant externe";"Temps majoré ? (exemple format: 33%)";"Accessibilité"`;
        expect(result).to.equal(expectedResult);
      });
    });
  });
});
