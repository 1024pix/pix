import fs from 'node:fs';
import * as url from 'node:url';

import { expect } from 'chai';
import sinon from 'sinon';

import * as temporarySessionsStorageForMassImportService from '../../../../../src/certification/enrolment/domain/services/temporary-sessions-storage-for-mass-import-service.js';
import { CERTIFICATION_CENTER_TYPES } from '../../../../../src/shared/constants.js';
import { databaseBuilder, knex } from '../../../../tooling/databases.js';
import { getServer } from '../../../../tooling/server/shared-server.js';
import { generateAuthenticatedUserRequestHeaders } from '../../../../tooling/test-utils/http-server.js';

const __dirname = url.fileURLToPath(new URL('.', import.meta.url));

describe('Acceptance | Controller | Session | session-mass-import-route', function () {
  let server;

  beforeEach(async function () {
    server = await getServer();
  });

  describe('POST /api/certification-centers/{certificationCenterId}/sessions/validate-for-mass-import', function () {
    beforeEach(async function () {
      sinon.useFakeTimers({
        now: new Date('2023-01-01'),
        toFake: ['Date'],
      });
    });

    context('when user validate sessions for import', function () {
      it('should return status 200', async function () {
        // given
        const userId = databaseBuilder.factory.buildUser().id;
        const certificationCenterId = databaseBuilder.factory.buildCertificationCenter({
          type: CERTIFICATION_CENTER_TYPES.SUP,
          externalId: '1234AB',
        }).id;
        const { id: complementaryCertificationId } =
          databaseBuilder.factory.buildComplementaryCertification.pixEdu2ndDegre({});
        databaseBuilder.factory.buildComplementaryCertificationHabilitation({
          certificationCenterId: certificationCenterId,
          complementaryCertificationId,
        });
        databaseBuilder.factory.buildOrganization({ externalId: '1234AB', isManagingStudents: false, type: 'SUP' });
        databaseBuilder.factory.buildCertificationCpfCountry({
          commonName: 'FRANCE',
          matcher: 'ACEFNR',
          code: '99100',
        });
        databaseBuilder.factory.buildCertificationCpfCity({
          INSEECode: '75115',
          name: 'Paris',
          isActualName: true,
        });
        databaseBuilder.factory.buildComplementaryCertification({ id: 1, label: 'Pix+ Édu 2nd degré', key: 'A' });
        databaseBuilder.factory.buildComplementaryCertificationBadge({
          label: 'Pix+ Édu 2nd degré',
          complementaryCertificationId: 1,
        });
        databaseBuilder.factory.buildCertificationCenterMembership({ userId, certificationCenterId });
        await databaseBuilder.commit();

        const newBuffer = `Numéro de session préexistante,* Nom du site,* Nom de la salle,* Date de début (format: JJ/MM/AAAA),* Heure de début (heure locale format: HH:MM),* Surveillant(s),Observations (optionnel),* Nom de naissance,* Prénom,* Date de naissance (format: JJ/MM/AAAA),* Sexe (M ou F),Code INSEE de la commune de naissance,Code postal de la commune de naissance,Nom de la commune de naissance,* Pays de naissance,"E-mail du destinataire des résultats (formateur, enseignant…)",E-mail de convocation,Identifiant externe,Temps majoré ? (exemple format: 33%),"* Tarification part Pix (Gratuite, Prépayée ou Payante)",Code de prépaiement (si Tarification part Pix Prépayée),CléA Numérique ('oui' ou laisser vide),Pix+ Droit ('oui' ou laisser vide),Pix+ Édu 1er degré ('oui' ou laisser vide),Pix+ Édu 2nd degré ('oui' ou laisser vide),Accessibilité
        ,site,salle,10/10/2025,12:00,surveillant,,noel,jean,10/10/2000,M,75115,,,FRANCE,,,,,Gratuite,,,,,oui,`;

        const options = {
          method: 'POST',
          url: `/api/certification-centers/${certificationCenterId}/sessions/validate-for-mass-import`,
          headers: generateAuthenticatedUserRequestHeaders({ userId }),
          payload: newBuffer,
        };

        // when
        const response = await server.inject(options);

        // then
        expect(response.statusCode).to.equal(200);
        expect(_checkIfValidUUID(response.result.cachedValidatedSessionsKey)).to.be.true;
        const { cachedValidatedSessionsKey, ...result } = response.result;
        expect(result).to.deep.equal({
          candidatesCount: 1,
          errorReports: [],
          sessionsCount: 1,
          sessionsWithoutCandidatesCount: 0,
        });
      });
    });

    context('when user uploads a .csv file', function () {
      let userId;
      let certificationCenterId;

      beforeEach(async function () {
        userId = databaseBuilder.factory.buildUser().id;
        certificationCenterId = databaseBuilder.factory.buildCertificationCenter({
          type: CERTIFICATION_CENTER_TYPES.SUP,
          externalId: '1234AB',
        }).id;
        databaseBuilder.factory.buildOrganization({ externalId: '1234AB', isManagingStudents: false, type: 'SUP' });
        databaseBuilder.factory.buildCertificationCpfCountry({
          commonName: 'FRANCE',
          matcher: 'ACEFNR',
          code: '99100',
        });
        databaseBuilder.factory.buildCertificationCpfCity({
          INSEECode: '75115',
          name: 'Paris',
          isActualName: true,
        });
        databaseBuilder.factory.buildCertificationCenterMembership({ userId, certificationCenterId });
        await databaseBuilder.commit();
      });

      context('when the .csv file is valid', function () {
        it('should return status 200 with a validation report without errors', async function () {
          // given
          const options = _generateCsvFileOptions({
            csvFileName: 'sessions-mass-import-ok.csv',
            certificationCenterId,
            userId,
          });

          // when
          const response = await server.inject(options);

          // then
          expect(response.statusCode).to.equal(200);
          expect(_checkIfValidUUID(response.result.cachedValidatedSessionsKey)).to.be.true;
          const { cachedValidatedSessionsKey, ...result } = response.result;
          expect(result).to.deep.equal({
            candidatesCount: 2,
            errorReports: [],
            sessionsCount: 1,
            sessionsWithoutCandidatesCount: 0,
          });
        });
      });

      context('when the .csv file comes from a template without the accessibility column', function () {
        it('should return status 200 with a validation report without errors', async function () {
          // given
          const options = _generateCsvFileOptions({
            csvFileName: 'sessions-mass-import-ok-without-accessibility-column.csv',
            certificationCenterId,
            userId,
          });

          // when
          const response = await server.inject(options);

          // then
          expect(response.statusCode).to.equal(200);
          const { cachedValidatedSessionsKey, ...result } = response.result;
          expect(result).to.deep.equal({
            candidatesCount: 2,
            errorReports: [],
            sessionsCount: 1,
            sessionsWithoutCandidatesCount: 0,
          });
        });
      });

      context('when the .csv file is invalid', function () {
        it('should return status 422 when a required column is missing', async function () {
          // given
          const options = _generateCsvFileOptions({
            csvFileName: 'sessions-mass-import-ko-missing-required-column.csv',
            certificationCenterId,
            userId,
          });

          // when
          const response = await server.inject(options);

          // then
          expect(response.statusCode).to.equal(422);
          expect(response.result.errors[0].code).to.equal('CSV_HEADERS_MISSING');
          expect(response.result.errors[0].meta).to.deep.equal({
            missingHeaders: ['* Pays de naissance'],
          });
        });
      });
    });

    context('when user validate candidates on existing session with candidates', function () {
      context('when csv first line has sessionId and no session information', function () {
        context('when csv last line has sessionId and session information', function () {
          it('should throw and do nothing', async function () {
            // given
            const userId = databaseBuilder.factory.buildUser().id;
            const certificationCenterId = databaseBuilder.factory.buildCertificationCenter({
              externalId: '1234AB',
              type: CERTIFICATION_CENTER_TYPES.SUP,
            }).id;
            databaseBuilder.factory.buildOrganization({ externalId: '1234AB', isManagingStudents: false, type: 'SUP' });
            databaseBuilder.factory.buildCertificationCpfCountry({
              commonName: 'FRANCE',
              matcher: 'ACEFNR',
              code: '99100',
            });
            databaseBuilder.factory.buildCertificationCpfCity({
              INSEECode: '75115',
              name: 'Paris',
              isActualName: true,
            });
            databaseBuilder.factory.buildCertificationCenterMembership({ userId, certificationCenterId });
            const sessionId = databaseBuilder.factory.buildSession({ id: 1234, certificationCenterId }).id;
            databaseBuilder.factory.buildCertificationCandidate({ sessionId, lastName: 'Toto' });
            databaseBuilder.factory.buildCertificationCandidate({ sessionId, lastName: 'Foo' });
            databaseBuilder.factory.buildCertificationCandidate({ sessionId, lastName: 'Bar' });
            await databaseBuilder.commit();

            const newBuffer = `Numéro de session préexistante;* Nom du site;* Nom de la salle;* Date de début (format: JJ/MM/AAAA);* Heure de début (heure locale format: HH:MM);* Surveillant(s);Observations (optionnel);* Nom de naissance;* Prénom;* Date de naissance (format: JJ/MM/AAAA);* Sexe (M ou F);Code INSEE de la commune de naissance;Code postal de la commune de naissance;Nom de la commune de naissance;* Pays de naissance;E-mail du destinataire des résultats (formateur, enseignant…);E-mail de convocation;Identifiant externe;Temps majoré ? (exemple format: 33%);* Tarification part Pix (Gratuite, Prépayée ou Payante);Code de prépaiement (si Tarification part Pix Prépayée);Accessibilité
          ${sessionId};;;;;;;Tutu;Jean-Paul;01/01/2000;M;75115;;;FRANCE;;;;;Gratuite;;
          ${sessionId};site1;salle1;19/10/2023;12:00;surveillant;non;Tata;Corinne;01/01/2000;M;75115;;;FRANCE;;;;;Gratuite;;`;

            const options = {
              method: 'POST',
              url: `/api/certification-centers/${certificationCenterId}/sessions/validate-for-mass-import`,
              headers: generateAuthenticatedUserRequestHeaders({ userId }),
              payload: newBuffer,
            };

            // when
            const response = await server.inject(options);

            // then
            expect(response.statusCode).to.equal(200);
            expect(response.result).to.deep.equal({
              cachedValidatedSessionsKey: undefined,
              sessionsCount: 2,
              sessionsWithoutCandidatesCount: 0,
              candidatesCount: 2,
              errorReports: [
                {
                  code: 'INFORMATION_NOT_ALLOWED_WITH_SESSION_ID',
                  line: 3,
                  isBlocking: true,
                },
              ],
            });
          });
        });
      });
    });
  });

  describe('POST /api/certification-centers/{certificationCenterId}/sessions/confirm-for-mass-import', function () {
    context('when user confirm sessions for import', function () {
      it('should return status 201', async function () {
        // given
        const userId = databaseBuilder.factory.buildUser().id;
        const { name: certificationCenter, id: certificationCenterId } =
          databaseBuilder.factory.buildCertificationCenter({
            type: 'SUP',
            externalId: '1234AB',
          });
        databaseBuilder.factory.buildOrganization({ externalId: '1234AB', isManagingStudents: false, type: 'SUP' });
        databaseBuilder.factory.buildCertificationCenterMembership({
          userId,
          certificationCenterId,
        });
        const sessionToSave = {
          id: undefined,
          certificationCenterId,
          certificationCenter,
          address: '3 rue du Chateau',
          examiner: 'John Smith',
          room: 'room',
          date: '2023-01-01',
          time: '11:00',
          accessCode: 'accessCode',
          certificationCandidates: [],
        };
        const newCachedSessionUUID = await temporarySessionsStorageForMassImportService.save({
          sessions: [sessionToSave],
          userId,
        });
        await databaseBuilder.commit();
        const server = await getServer();

        const options = {
          method: 'POST',
          url: `/api/certification-centers/${certificationCenterId}/sessions/confirm-for-mass-import`,
          headers: generateAuthenticatedUserRequestHeaders({ userId }),
          payload: { data: { attributes: { cachedValidatedSessionsKey: newCachedSessionUUID } } },
        };

        // when
        const response = await server.inject(options);

        // then
        const sessions = await knex('sessions');
        expect(sessions).to.have.lengthOf(1);
        expect(sessions[0].certificationCenter).to.equal(certificationCenter);
        expect(sessions[0].invigilatorPassword).to.match(
          /^[23456789abcdefghjkmpqrstuvwxyABCDEFGHJKMPQRSTUVWXY!*?]{6}$/,
        );
        expect(sessions[0].version).to.equal(3);
        expect(response.statusCode).to.equal(201);
      });
    });
  });

  describe('GET /api/certification-centers/{certificationCenterId}/import', function () {
    const BOM_CHAR = '\ufeff';

    it('should return the CSV template', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      const { id: certificationCenterId } = databaseBuilder.factory.buildCertificationCenter({
        type: 'SCO',
        externalId: '1234AB',
      });
      const { id: complementaryCertificationId } = databaseBuilder.factory.buildComplementaryCertification.droit({});
      databaseBuilder.factory.buildComplementaryCertificationHabilitation({
        certificationCenterId,
        complementaryCertificationId,
      });
      databaseBuilder.factory.buildOrganization({ externalId: '1234AB', isManagingStudents: false, type: 'SCO' });
      databaseBuilder.factory.buildCertificationCenterMembership({
        userId,
        certificationCenterId,
      });
      await databaseBuilder.commit();
      const server = await getServer();

      const options = {
        method: 'GET',
        url: `/api/certification-centers/${certificationCenterId}/import`,
        headers: generateAuthenticatedUserRequestHeaders({ userId }),
      };

      // when
      const response = await server.inject(options);

      // then
      expect(response.statusCode).to.equal(200);
      expect(response.payload).to.equal(
        `${BOM_CHAR}"Numéro de session préexistante";"* Nom du site";"* Nom de la salle";"* Date de début (format: JJ/MM/AAAA)";"* Heure de début (heure locale format: HH:MM)";"* Surveillant(s)";"Observations (optionnel)";"* Nom de naissance";"* Prénom";"* Date de naissance (format: JJ/MM/AAAA)";"* Sexe (M ou F)";"Code INSEE de la commune de naissance";"Code postal de la commune de naissance";"Nom de la commune de naissance";"* Pays de naissance";"E-mail du destinataire des résultats (formateur, enseignant…)";"Identifiant externe";"Temps majoré ? (exemple format: 33%)";"Pix+ Droit ('oui' ou laisser vide)";"Accessibilité"`,
      );
    });
  });
});

function _generateCsvFileOptions({ csvFileName, certificationCenterId, userId }) {
  return {
    method: 'POST',
    url: `/api/certification-centers/${certificationCenterId}/sessions/validate-for-mass-import`,
    headers: generateAuthenticatedUserRequestHeaders({ userId }),
    payload: fs.createReadStream(`${__dirname}/files/sessions-mass-import/${csvFileName}`),
  };
}

function _checkIfValidUUID(str) {
  const regexExp = /^[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}$/gi;
  return regexExp.test(str);
}
