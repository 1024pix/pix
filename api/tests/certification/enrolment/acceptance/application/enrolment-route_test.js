import fs from 'node:fs';
import * as url from 'node:url';

import { expect } from 'chai';
import sinon from 'sinon';

import { ComplementaryCertificationKeys } from '../../../../../src/certification/shared/domain/models/ComplementaryCertificationKeys.js';
import { Frameworks } from '../../../../../src/certification/shared/domain/models/Frameworks.js';
import { mailCheck } from '../../../../../src/shared/mail/infrastructure/services/mail-check.ts';
import { databaseBuilder, knex } from '../../../../tooling/databases.js';
import { getServer } from '../../../../tooling/server/shared-server.js';
import { generateAuthenticatedUserRequestHeaders } from '../../../../tooling/test-utils/http-server.js';

const __dirname = url.fileURLToPath(new URL('.', import.meta.url));

describe('Certification | Enrolment | Acceptance | Application | Routes | enrolment', function () {
  let server;
  let options;
  let payload;
  let userId;
  let resolveMx;

  describe('PUT /api/sessions/{sessionId}/enrol-students-to-session', function () {
    beforeEach(async function () {
      server = await getServer();
      userId = databaseBuilder.factory.buildUser().id;
      options = {
        method: 'POST',
        url: '/api/sessions/1/enrol-students-to-session',
        headers: generateAuthenticatedUserRequestHeaders({ userId }),
      };
      return databaseBuilder.commit();
    });

    context('when user is not authenticated', function () {
      beforeEach(function () {
        options = {
          method: 'PUT',
          url: '/api/sessions/1/enrol-students-to-session',
          headers: { authorization: 'invalid.access.token' },
        };
      });

      it('should respond with a 401 - unauthorized access', async function () {
        // when
        const response = await server.inject(options);

        // then
        expect(response.statusCode).to.equal(401);
      });
    });

    context('when session id is not an integer', function () {
      beforeEach(function () {
        options = {
          method: 'PUT',
          url: '/api/sessions/2.1/enrol-students-to-session',
          headers: generateAuthenticatedUserRequestHeaders({ userId }),
        };
      });

      it('should respond with a 400 - Bad Request', async function () {
        // when
        const response = await server.inject(options);

        // then
        expect(response.statusCode).to.equal(400);
        expect(response.result.errors[0].title).to.equal('Bad Request');
      });
    });

    context('when user is authenticated', function () {
      let sessionId;
      let organizationLearner;
      let country;
      const birthCityCode = 'Detroit313';
      const FRANCE_INSEE_CODE = '99100';
      const FRANCE_ORGANIZATION_LEARNER_INSEE_CODE = '100';

      beforeEach(async function () {
        const { id: certificationCenterId, externalId } = databaseBuilder.factory.buildCertificationCenter({
          type: 'SCO',
        });

        sessionId = databaseBuilder.factory.buildSession({ certificationCenterId }).id;
        const { id: organizationId } = databaseBuilder.factory.buildOrganization({
          type: 'SCO',
          externalId,
          isManagingStudents: true,
        });
        databaseBuilder.factory.buildCertificationCenterMembership({ userId, certificationCenterId });
        country = databaseBuilder.factory.buildCertificationCpfCountry({
          code: FRANCE_INSEE_CODE,
          commonName: 'FRANCE',
          originalName: 'FRANCE',
        });

        organizationLearner = databaseBuilder.factory.buildOrganizationLearner({
          organizationId,
          birthCityCode,
          birthCountryCode: FRANCE_ORGANIZATION_LEARNER_INSEE_CODE,
        });

        await databaseBuilder.commit();
        payload = {
          data: {
            attributes: {
              'organization-learner-ids': [organizationLearner.id],
            },
          },
        };
        options = {
          method: 'PUT',
          url: `/api/sessions/${sessionId}/enrol-students-to-session`,
          headers: generateAuthenticatedUserRequestHeaders({ userId }),
          payload,
        };
      });

      it('should respond with a 201', async function () {
        // when
        const response = await server.inject(options);
        // then
        expect(response.statusCode).to.equal(201);
        sinon.assert.match(response.result, {
          data: [
            {
              type: 'certification-candidates',
              id: sinon.match.string,
              attributes: {
                'billing-mode': null,
                'prepayment-code': null,
                'birth-city': organizationLearner.birthCity,
                birthdate: organizationLearner.birthdate,
                'first-name': organizationLearner.firstName,
                'birth-country': country.commonName,
                'is-linked': false,
                'last-name': organizationLearner.lastName,
                'birth-province-code': null,
                'birth-insee-code': birthCityCode,
                'birth-postal-code': null,
                'external-id': null,
                'extra-time-percentage': null,
                'result-recipient-email': null,
                'organization-learner-id': organizationLearner.id,
                sex: 'M',
                subscription: Frameworks.CORE,
                'has-seen-certification-instructions': false,
                'accessibility-adjustment-needed': false,
                'has-started-test': false,
                'can-be-updated': true,
                'can-be-deleted': true,
              },
            },
          ],
        });

        const savedCandidate = await knex('certification-candidates')
          .select(
            'firstName',
            'lastName',
            'birthdate',
            'birthINSEECode',
            'birthCity',
            'birthCountry',
            'sex',
            'sessionId',
            'organizationLearnerId',
            'subscription',
            'externalId',
            'extraTimePercentage',
            'billingMode',
            'prepaymentCode',
          )
          .where({ sessionId, organizationLearnerId: organizationLearner.id })
          .first();

        expect(savedCandidate).to.deep.equal({
          firstName: organizationLearner.firstName,
          lastName: organizationLearner.lastName,
          birthdate: organizationLearner.birthdate,
          birthINSEECode: birthCityCode,
          birthCity: organizationLearner.birthCity,
          birthCountry: country.commonName,
          sex: organizationLearner.sex,
          sessionId,
          organizationLearnerId: organizationLearner.id,
          subscription: Frameworks.CORE,
          externalId: null,
          extraTimePercentage: null,
          billingMode: null,
          prepaymentCode: null,
        });
      });
    });
  });

  describe('GET /api/sessions/{sessionId}/candidates-import-sheet', function () {
    it('should respond with a 200 when session can be found', async function () {
      // given
      server = await getServer();
      const user = databaseBuilder.factory.buildUser();
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      databaseBuilder.factory.buildCertificationCenterMembership({ userId: user.id, certificationCenterId });

      const otherUserId = databaseBuilder.factory.buildUser().id;
      const otherCertificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      databaseBuilder.factory.buildCertificationCenterMembership({
        userId: otherUserId,
        certificationCenterId: otherCertificationCenterId,
      });

      const sessionIdAllowed = databaseBuilder.factory.buildSession({ certificationCenterId }).id;

      await databaseBuilder.commit();

      // when
      const options = {
        method: 'GET',
        url: `/api/sessions/${sessionIdAllowed}/candidates-import-sheet`,
        payload: {},
        headers: generateAuthenticatedUserRequestHeaders({ userId: user.id }),
      };
      // when
      const response = await server.inject(options);

      // then
      expect(response.statusCode).to.equal(200);
    });
  });

  describe('POST /api/sessions/{sessionId}/certification-candidates/import', function () {
    let user, sessionIdAllowed;

    beforeEach(async function () {
      server = await getServer();
      resolveMx = sinon.stub();
      resolveMx.resolves();
      mailCheck.setResolveMx(resolveMx);

      // given
      user = databaseBuilder.factory.buildUser();
      databaseBuilder.factory.buildComplementaryCertification({
        key: ComplementaryCertificationKeys.CLEA,
      });
      databaseBuilder.factory.buildCertificationCenter({ id: 22 });
      databaseBuilder.factory.buildCertificationCenterMembership({ userId: user.id, certificationCenterId: 22 });

      const otherUserId = databaseBuilder.factory.buildUser().id;
      const otherCertificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      databaseBuilder.factory.buildCertificationCenterMembership({
        userId: otherUserId,
        certificationCenterId: otherCertificationCenterId,
      });

      sessionIdAllowed = databaseBuilder.factory.buildSession({ certificationCenterId: 22 }).id;

      databaseBuilder.factory.buildCertificationCpfCountry({
        code: '99100',
        commonName: 'FRANCE',
        originalName: 'FRANCE',
        matcher: 'ACEFNR',
      });
      databaseBuilder.factory.buildCertificationCpfCountry({
        code: '99132',
        commonName: 'ANGLETERRE',
        originalName: 'ANGLETERRE',
        matcher: 'AEEEGLNRRT',
      });

      databaseBuilder.factory.buildCertificationCpfCity({ name: 'AJACCIO', INSEECode: '2A004', isActualName: true });
      databaseBuilder.factory.buildCertificationCpfCity({ name: 'PARIS 18', postalCode: '75018', isActualName: true });
      databaseBuilder.factory.buildCertificationCpfCity({
        name: 'SAINT-ANNE',
        postalCode: '97180',
        isActualName: true,
      });

      await databaseBuilder.commit();
    });

    afterEach(async function () {
      mailCheck.clearResolveMx();
    });

    context('The user can access the session', function () {
      context('The ODS file to import is valid', function () {
        context('The ODS file contains regular data', function () {
          it('should return an 204 status after success in importing the ods file', async function () {
            // given
            const odsFileName = 'files/1.5/import-certification-candidates-reports-categorization-test-ok.ods';
            const odsFilePath = `${__dirname}/${odsFileName}`;
            const options = generateOptions({ odsFilePath, userId: user.id, sessionId: sessionIdAllowed });

            // when
            const response = await server.inject(options);

            // then
            expect(response.statusCode).to.equal(204);
          });

          context('when there is one candidate registered for a complementary certification', function () {
            it('should return an 204 status after success in importing the ods file', async function () {
              // given
              databaseBuilder.factory.buildComplementaryCertification({
                id: 99,
                key: 'PRO_SANTE',
                label: 'Label de bonne santé',
              });

              databaseBuilder.factory.buildComplementaryCertificationHabilitation({
                complementaryCertificationId: 99,
                certificationCenterId: 22,
              });

              await databaseBuilder.commit();

              const odsFileName =
                'files/1.5/import-certification-candidates-reports-categorization-test-complementary-ok.ods';
              const odsFilePath = `${__dirname}/${odsFileName}`;
              const options = generateOptions({ odsFilePath, userId: user.id, sessionId: sessionIdAllowed });

              // when
              const response = await server.inject(options);

              // then
              expect(response.statusCode).to.equal(204);
            });
          });
        });

        context("The ODS file contains birthdate with special format ( 'DD/MM/YYYY )", function () {
          it('should return an 204 status after success in importing the ods file', async function () {
            // given
            const odsFileName =
              'files/1.5/import-certification-candidates-reports-categorization-test-special-birthdate-ok.ods';
            const odsFilePath = `${__dirname}/${odsFileName}`;
            const options = generateOptions({ odsFilePath, userId: user.id, sessionId: sessionIdAllowed });

            // when
            const response = await server.inject(options);

            // then
            expect(response.statusCode).to.equal(204);
          });
        });
      });

      context("The ODS file to extract is invalid and can't be imported", function () {
        it('should return 422 status after failing in importing the ods file', async function () {
          // given
          const odsFileName =
            'files/1.5/import-certification-candidates-reports-categorization-test-ko-invalid-file.ods';
          const odsFilePath = `${__dirname}/${odsFileName}`;
          const options = generateOptions({ odsFilePath, userId: user.id, sessionId: sessionIdAllowed });

          // when
          const response = await server.inject(options);

          // then
          expect(response.statusCode).to.equal(422);
        });
      });
    });

    context('The ODS file comes from an altered template with missing headers', function () {
      it('should return a 422 status with the missing headers', async function () {
        // given
        const odsFileName =
          'files/1.5/import-certification-candidates-reports-categorization-test-ko-missing-header.ods';
        const odsFilePath = `${__dirname}/${odsFileName}`;
        const options = generateOptions({ odsFilePath, userId: user.id, sessionId: sessionIdAllowed });

        // when
        const response = await server.inject(options);

        // then
        expect(response.statusCode).to.equal(422);
        expect(response.result.errors[0].code).to.equal('CANDIDATES_IMPORT_MISSING_HEADERS');
        expect(response.result.errors[0].meta).to.deep.equal({ missingHeaders: ['Identifiant local'] });
      });
    });

    context('The ODS file has been extracted but the data contained is invalid', function () {
      it('should return a 422 status after error in data validity checker', async function () {
        // given
        const odsFileName = 'files/1.5/import-certification-candidates-reports-categorization-test-ko-invalid-data.ods';
        const odsFilePath = `${__dirname}/${odsFileName}`;
        const options = generateOptions({ odsFilePath, userId: user.id, sessionId: sessionIdAllowed });

        // when
        const response = await server.inject(options);

        // then
        expect(response.statusCode).to.equal(422);
      });
    });

    context('when at least one candidate started the test', function () {
      it('should respond with a 403 when user cant import the candidates', async function () {
        // given
        const odsFileName = 'files/1.5/import-certification-candidates-reports-categorization-test-ok.ods';
        const odsFilePath = `${__dirname}/${odsFileName}`;
        const options = generateOptions({ odsFilePath, userId: user.id, sessionId: sessionIdAllowed });

        databaseBuilder.factory.buildCertificationCourse({ sessionId: sessionIdAllowed });
        await databaseBuilder.commit();

        // when
        const response = await server.inject(options);

        // then
        expect(response.statusCode).to.equal(403);
      });
    });
  });
});

function generateOptions({ odsFilePath, userId, sessionId }) {
  return {
    method: 'POST',
    url: `/api/sessions/${sessionId}/certification-candidates/import`,
    headers: generateAuthenticatedUserRequestHeaders({ userId }),
    payload: fs.createReadStream(odsFilePath),
  };
}
