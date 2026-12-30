import { expect } from 'chai';
import dayjs from 'dayjs';

import { CandidateCreatedEvent } from '../../../../../src/certification/enrolment/domain/models/timeline/CandidateCreatedEvent.js';
import { CandidateNotCertifiableEvent } from '../../../../../src/certification/enrolment/domain/models/timeline/CandidateNotCertifiableEvent.js';
import { CandidateReconciledEvent } from '../../../../../src/certification/enrolment/domain/models/timeline/CandidateReconciledEvent.js';
import { BILLING_MODES } from '../../../../../src/certification/shared/domain/constants.js';
import { Frameworks } from '../../../../../src/certification/shared/domain/models/Frameworks.js';
import { PIX_ADMIN } from '../../../../../src/shared/constants.js';
import { databaseBuilder, knex } from '../../../../tooling/databases.js';
import { getServer } from '../../../../tooling/server/shared-server.js';
import { generateAuthenticatedUserRequestHeaders } from '../../../../tooling/test-utils/http-server.js';

const { ROLES } = PIX_ADMIN;

describe('Certification | Enrolment | Acceptance | Application | Routes | certification-candidate-route', function () {
  let server;

  beforeEach(async function () {
    server = await getServer();
  });

  describe('POST /api/sessions/{sessionId}/certification-candidates', function () {
    it('should respond with a 201', async function () {
      // given
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      const certificationCenterUserId = databaseBuilder.factory.buildUser.withRole({
        id: 1234,
        firstName: 'Super',
        lastName: 'Papa',
        email: 'super.papa@example.net',
        password: 'Password123',
        role: ROLES.CERTIF,
      }).id;
      databaseBuilder.factory.buildCertificationCenterMembership({
        userId: certificationCenterUserId,
        certificationCenterId,
      });
      const sessionId = databaseBuilder.factory.buildSession({ certificationCenterId }).id;
      const cleaComplementaryCertification = databaseBuilder.factory.buildComplementaryCertification.clea();
      databaseBuilder.factory.buildComplementaryCertificationHabilitation({
        certificationCenterId,
        complementaryCertificationId: cleaComplementaryCertification.id,
      });
      databaseBuilder.factory.buildCertificationCpfCountry({
        code: '99100',
        originalName: 'FRANCE',
      });
      databaseBuilder.factory.buildCertificationCpfCity({
        name: 'PARIS 15',
        INSEECode: '75015',
      });
      await databaseBuilder.commit();

      // when
      const options = {
        method: 'POST',
        url: `/api/sessions/${sessionId}/certification-candidates`,
        payload: {
          data: {
            type: 'certification-candidates',
            attributes: {
              'first-name': 'Jean',
              'last-name': 'Ris',
              'birth-city': null,
              'birth-province-code': null,
              'birth-country': 'FRANCE',
              'birth-postal-code': null,
              'birth-insee-code': '75015',
              'result-recipient-email': null,
              'external-id': null,
              'extra-time-percentage': null,
              'accessibility-adjustment-needed': false,
              'billing-mode': BILLING_MODES.FREE,
              'prepayment-code': null,
              sex: 'M',
              birthdate: '2000-10-10',
              'organization-learner-id': null,
              subscription: Frameworks.CLEA,
            },
          },
        },
        headers: generateAuthenticatedUserRequestHeaders({ userId: certificationCenterUserId, source: 'pix-certif' }),
      };

      // when
      const response = await server.inject(options);

      // then
      const createdCandidate = await knex.select('firstName', 'lastName').from('certification-candidates').first();

      expect(response.statusCode).to.equal(201);
      expect(createdCandidate).to.deep.equal({ firstName: 'Jean', lastName: 'Ris' });
    });
  });

  describe('GET /api/sessions/{sessionId}/certification-candidates', function () {
    it('should respond with a 200', async function () {
      // given
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      const certificationCenterUserId = databaseBuilder.factory.buildUser.withRole({
        id: 1234,
        firstName: 'Super',
        lastName: 'Papa',
        email: 'super.papa@example.net',
        password: 'Password123',
        role: ROLES.CERTIF,
      }).id;
      databaseBuilder.factory.buildCertificationCenterMembership({
        userId: certificationCenterUserId,
        certificationCenterId,
      });
      const sessionId = databaseBuilder.factory.buildSession({ certificationCenterId }).id;
      const candidateUserId = databaseBuilder.factory.buildUser({}).id;
      databaseBuilder.factory.buildCertificationCandidate({
        id: 1001,
        sessionId,
        userId: candidateUserId,
        billingMode: BILLING_MODES.PREPAID,
      }).id;
      const cleaComplementaryCertification = databaseBuilder.factory.buildComplementaryCertification.clea();
      databaseBuilder.factory.buildComplementaryCertificationHabilitation({
        certificationCenterId,
        complementaryCertificationId: cleaComplementaryCertification.id,
      });
      await databaseBuilder.commit();

      // when
      const options = {
        method: 'GET',
        url: `/api/sessions/${sessionId}/certification-candidates`,
        payload: {},
        headers: generateAuthenticatedUserRequestHeaders({ userId: certificationCenterUserId, source: 'pix-certif' }),
      };

      // when
      const response = await server.inject(options);

      // then
      expect(response.statusCode).to.equal(200);
      expect(response.payload).to.equal(
        '{"data":[{"type":"certification-candidates","id":"1001","attributes":{"first-name":"first-name","last-name":"last-name","birthdate":"2000-01-04","birth-province-code":null,"birth-city":"PARIS 1","birth-country":"France","result-recipient-email":"somerecipientmail@example.net","external-id":"externalId","extra-time-percentage":0.3,"is-linked":true,"organization-learner-id":null,"sex":"M","birth-insee-code":"75101","birth-postal-code":null,"subscription":"CORE","billing-mode":"PREPAID","prepayment-code":null,"has-seen-certification-instructions":false,"accessibility-adjustment-needed":false,"has-started-test":false,"can-be-updated":false,"can-be-deleted":false}}]}',
      );
    });
  });

  describe('GET /api/admin/sessions/{sessionId}/certification-candidates', function () {
    it('should respond with a 200', async function () {
      // given
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      const certificationCenterUserId = databaseBuilder.factory.buildUser.withRole({
        id: 1234,
        firstName: 'Super',
        lastName: 'Papa',
        email: 'super.papa@example.net',
        password: 'Password123',
        role: ROLES.CERTIF,
      }).id;
      databaseBuilder.factory.buildCertificationCenterMembership({
        userId: certificationCenterUserId,
        certificationCenterId,
      });
      const sessionId = databaseBuilder.factory.buildSession({ certificationCenterId }).id;
      const candidateUserId = databaseBuilder.factory.buildUser({}).id;
      databaseBuilder.factory.buildCertificationCandidate({
        id: 1001,
        sessionId,
        userId: candidateUserId,
        billingMode: BILLING_MODES.PREPAID,
      }).id;
      const cleaComplementaryCertification = databaseBuilder.factory.buildComplementaryCertification.clea();
      databaseBuilder.factory.buildComplementaryCertificationHabilitation({
        certificationCenterId,
        complementaryCertificationId: cleaComplementaryCertification.id,
      });
      await databaseBuilder.commit();

      // when
      const options = {
        method: 'GET',
        url: `/api/admin/sessions/${sessionId}/certification-candidates`,
        payload: {},
        headers: generateAuthenticatedUserRequestHeaders({ userId: certificationCenterUserId, source: 'pix-admin' }),
      };

      // when
      const response = await server.inject(options);

      // then
      expect(response.statusCode).to.equal(200);
      expect(response.payload).to.equal(
        '{"data":[{"type":"certification-candidates","id":"1001","attributes":{"first-name":"first-name","last-name":"last-name","birthdate":"2000-01-04","subscription":"CORE"}}]}',
      );
    });
  });

  describe('PATCH /api/certification-candidates/{certificationCandidateId}/validate-certification-instructions', function () {
    it('should respond with a 200', async function () {
      // given
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      const sessionId = databaseBuilder.factory.buildSession({ certificationCenterId }).id;
      const candidateUserId = databaseBuilder.factory.buildUser().id;
      const candidateId = databaseBuilder.factory.buildCertificationCandidate({
        id: 1001,
        sessionId,
        userId: candidateUserId,
        hasSeenCertificationInstructions: false,
      }).id;

      await databaseBuilder.commit();

      // when
      const options = {
        method: 'PATCH',
        url: `/api/certification-candidates/${candidateId}/validate-certification-instructions`,
        payload: {},
        headers: generateAuthenticatedUserRequestHeaders({ userId: candidateUserId, source: 'pix' }),
      };

      // when
      const response = await server.inject(options);

      // then
      expect(response.statusCode).to.equal(200);
      expect(response.result).to.deep.equal({
        data: {
          attributes: {
            birthdate: '2000-01-04',
            subscription: 'CORE',
            'double-certification-eligibility': false,
            'first-name': 'first-name',
            'has-seen-certification-instructions': true,
            'has-started-test': false,
            'last-name': 'last-name',
            'session-id': sessionId,
          },
          id: '1001',
          type: 'certification-candidates',
        },
      });
    });
  });

  describe('GET /api/certification-candidates/{certificationCandidateId}', function () {
    it('should respond with a 200 and candidate information', async function () {
      // given
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      const sessionId = databaseBuilder.factory.buildSession({ certificationCenterId }).id;
      const candidateUserId = databaseBuilder.factory.buildUser().id;
      const candidateId = databaseBuilder.factory.buildCertificationCandidate({
        id: 1001,
        sessionId,
        userId: candidateUserId,
        firstName: 'Lemmy',
        lastName: 'Kilmister',
        birthdate: '1945-12-24',
        hasSeenCertificationInstructions: true,
      }).id;

      await databaseBuilder.commit();

      // when
      const options = {
        method: 'GET',
        url: `/api/certification-candidates/${candidateId}`,
        payload: {},
        headers: generateAuthenticatedUserRequestHeaders({ userId: candidateUserId, source: 'pix' }),
      };

      // when
      const response = await server.inject(options);

      // then
      expect(response.statusCode).to.equal(200);
      expect(response.result).to.deep.equal({
        data: {
          attributes: {
            birthdate: '1945-12-24',
            subscription: 'CORE',
            'double-certification-eligibility': false,
            'first-name': 'Lemmy',
            'has-seen-certification-instructions': true,
            'has-started-test': false,
            'last-name': 'Kilmister',
            'session-id': sessionId,
          },
          id: '1001',
          type: 'certification-candidates',
        },
      });
    });
  });

  describe('PATCH /api/sessions/{sessionId}/certification-candidates/{certificationCandidateId}', function () {
    it('should respond with a 200', async function () {
      // given
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      const certificationCenterUserId = databaseBuilder.factory.buildUser.withRole({
        id: 1234,
        firstName: 'Super',
        lastName: 'Papa',
        email: 'super.papa@example.net',
        password: 'Password123',
        role: ROLES.CERTIF,
      }).id;
      databaseBuilder.factory.buildCertificationCenterMembership({
        userId: certificationCenterUserId,
        certificationCenterId,
      });
      const sessionId = databaseBuilder.factory.buildSession({ certificationCenterId, version: 3 }).id;
      const candidateId = databaseBuilder.factory.buildCertificationCandidate({
        id: 1001,
        sessionId,
        userId: null,
        billingMode: BILLING_MODES.PREPAID,
        accessibilityAdjustmentNeeded: false,
        createdAt: new Date('2000-01-01'),
      }).id;
      const cleaComplementaryCertification = databaseBuilder.factory.buildComplementaryCertification.clea();
      databaseBuilder.factory.buildComplementaryCertificationHabilitation({
        certificationCenterId,
        complementaryCertificationId: cleaComplementaryCertification.id,
      });

      await databaseBuilder.commit();

      // when
      const options = {
        method: 'PATCH',
        url: `/api/sessions/${sessionId}/certification-candidates/${candidateId}`,
        payload: {
          data: {
            type: 'certification-candidates',
            attributes: {
              'accessibility-adjustment-needed': true,
              'first-name': 'prenom',
              'last-name': 'nom',
              birthdate: '2000-01-01',
              'birth-city': null,
              'birth-province-code': null,
              'birth-country': 'FRANCE',
              'birth-postal-code': null,
              'birth-insee-code': '75115',
              'result-recipient-email': 'theotherone@example.net',
              'external-id': '44AA3355',
              'extra-time-percentage': 0.15,
              'organization-learner-id': null,
              sex: 'F',
              'billing-mode': 'FREE',
              'prepayment-code': null,
              subscription: Frameworks.DROIT,
            },
          },
        },
        headers: generateAuthenticatedUserRequestHeaders({ userId: certificationCenterUserId, source: 'pix-certif' }),
      };

      // when
      const response = await server.inject(options);

      // then
      const updatedCandidate = await knex.from('certification-candidates').where({ id: candidateId }).first();

      expect(updatedCandidate).to.deep.equal({
        id: candidateId,
        userId: null,
        sessionId,
        reconciledAt: null,
        authorizedToStartAt: null,
        hasSeenCertificationInstructions: false,
        accessibilityAdjustmentNeeded: true,
        firstName: 'prenom',
        lastName: 'nom',
        birthdate: '2000-01-01',
        createdAt: new Date('2000-01-01'),
        birthCity: null,
        birthProvinceCode: null,
        birthCountry: 'FRANCE',
        birthPostalCode: null,
        birthINSEECode: '75115',
        resultRecipientEmail: 'theotherone@example.net',
        externalId: '44AA3355',
        extraTimePercentage: '0.15',
        organizationLearnerId: null,
        sex: 'F',
        billingMode: 'FREE',
        prepaymentCode: null,
        subscription: Frameworks.DROIT,
      });
      expect(response.statusCode).to.equal(204);
    });

    it('should respond with a 403 when the session is finalized', async function () {
      // given
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      const certificationCenterUserId = databaseBuilder.factory.buildUser.withRole({ role: ROLES.CERTIF }).id;
      databaseBuilder.factory.buildCertificationCenterMembership({
        userId: certificationCenterUserId,
        certificationCenterId,
      });
      const sessionId = databaseBuilder.factory.buildSession({
        certificationCenterId,
        version: 3,
        finalizedAt: new Date(),
      }).id;
      const candidateId = databaseBuilder.factory.buildCertificationCandidate({
        sessionId,
        userId: null,
        firstName: 'avant',
        accessibilityAdjustmentNeeded: false,
      }).id;

      await databaseBuilder.commit();

      const options = {
        method: 'PATCH',
        url: `/api/sessions/${sessionId}/certification-candidates/${candidateId}`,
        payload: {
          data: {
            type: 'certification-candidates',
            attributes: {
              'accessibility-adjustment-needed': true,
              'first-name': 'apres',
              'last-name': 'nom',
              birthdate: '2000-01-01',
              'birth-city': null,
              'birth-province-code': null,
              'birth-country': 'FRANCE',
              'birth-postal-code': null,
              'birth-insee-code': '75115',
              'result-recipient-email': null,
              'external-id': null,
              'extra-time-percentage': null,
              'organization-learner-id': null,
              sex: 'F',
              'billing-mode': 'FREE',
              'prepayment-code': null,
              subscription: Frameworks.CORE,
            },
          },
        },
        headers: generateAuthenticatedUserRequestHeaders({ userId: certificationCenterUserId, source: 'pix-certif' }),
      };

      // when
      const response = await server.inject(options);

      // then
      expect(response.statusCode).to.equal(403);
      const candidate = await knex.from('certification-candidates').where({ id: candidateId }).first();
      expect(candidate.firstName).to.equal('avant');
    });
  });

  describe('DELETE /api/sessions/{sessionId}/certification-candidates/{certificationCandidateId}', function () {
    it('should respond with a 200', async function () {
      // given
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      const certificationCenterUserId = databaseBuilder.factory.buildUser.withRole({
        id: 1234,
        password: 'Password123',
        role: ROLES.CERTIF,
      }).id;
      databaseBuilder.factory.buildCertificationCenterMembership({
        userId: certificationCenterUserId,
        certificationCenterId,
      });
      const sessionId = databaseBuilder.factory.buildSession({ certificationCenterId, version: 3 }).id;
      const candidateId = databaseBuilder.factory.buildCertificationCandidate({
        id: 1001,
        sessionId,
        userId: null,
        billingMode: BILLING_MODES.PREPAID,
      }).id;
      const cleaComplementaryCertification = databaseBuilder.factory.buildComplementaryCertification.clea();
      databaseBuilder.factory.buildComplementaryCertificationHabilitation({
        certificationCenterId,
        complementaryCertificationId: cleaComplementaryCertification.id,
      });

      await databaseBuilder.commit();

      // when
      const options = {
        method: 'DELETE',
        url: `/api/sessions/${sessionId}/certification-candidates/${candidateId}`,
        payload: {},
        headers: generateAuthenticatedUserRequestHeaders({ userId: certificationCenterUserId, source: 'pix-certif' }),
      };

      // when
      const response = await server.inject(options);

      // then
      const candidate = await knex.from('certification-candidates').where({ id: candidateId }).first();

      expect(response.statusCode).to.equal(204);
      expect(candidate).to.be.undefined;
    });
  });

  describe('GET /api/sessions/{sessionId}/certification-candidates/{certificationCandidateId}', function () {
    it('should respond with a 200 and the enrolled candidate', async function () {
      // given
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      const userId = databaseBuilder.factory.buildUser().id;
      databaseBuilder.factory.buildCertificationCenterMembership({ userId, certificationCenterId });
      const sessionId = databaseBuilder.factory.buildSession({ certificationCenterId }).id;
      const candidateId = databaseBuilder.factory.buildCertificationCandidate({
        sessionId,
        userId: null,
        firstName: 'Lemmy',
      }).id;
      await databaseBuilder.commit();

      // when
      const response = await server.inject({
        method: 'GET',
        url: `/api/sessions/${sessionId}/certification-candidates/${candidateId}`,
        headers: generateAuthenticatedUserRequestHeaders({ userId, source: 'pix-certif' }),
      });

      // then
      expect(response.statusCode).to.equal(200);
      expect(response.result.data.id).to.equal(`${candidateId}`);
      expect(response.result.data.attributes['first-name']).to.equal('Lemmy');
    });
  });

  context('when the candidate is enrolled in a session of another certification center', function () {
    let userId, url, otherCandidateId;

    beforeEach(async function () {
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      userId = databaseBuilder.factory.buildUser().id;
      databaseBuilder.factory.buildCertificationCenterMembership({ userId, certificationCenterId });
      const sessionId = databaseBuilder.factory.buildSession({ certificationCenterId }).id;

      const otherCertificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      const otherSessionId = databaseBuilder.factory.buildSession({
        certificationCenterId: otherCertificationCenterId,
      }).id;
      otherCandidateId = databaseBuilder.factory.buildCertificationCandidate({
        sessionId: otherSessionId,
        userId: null,
        firstName: 'avant',
      }).id;
      await databaseBuilder.commit();

      url = `/api/sessions/${sessionId}/certification-candidates/${otherCandidateId}`;
    });

    it('should respond with a 404 on GET', async function () {
      // when
      const response = await server.inject({
        method: 'GET',
        url,
        headers: generateAuthenticatedUserRequestHeaders({ userId, source: 'pix-certif' }),
      });

      // then
      expect(response.statusCode).to.equal(404);
    });

    it('should respond with a 404 on PATCH and leave the candidate unchanged', async function () {
      // when
      const response = await server.inject({
        method: 'PATCH',
        url,
        payload: {
          data: {
            type: 'certification-candidates',
            attributes: {
              'accessibility-adjustment-needed': true,
              'first-name': 'apres',
              'last-name': 'nom',
              birthdate: '2000-01-01',
              'birth-city': null,
              'birth-province-code': null,
              'birth-country': 'FRANCE',
              'birth-postal-code': null,
              'birth-insee-code': '75115',
              'result-recipient-email': null,
              'external-id': null,
              'extra-time-percentage': null,
              sex: 'F',
              'billing-mode': 'FREE',
              'prepayment-code': null,
              subscription: Frameworks.CORE,
            },
          },
        },
        headers: generateAuthenticatedUserRequestHeaders({ userId, source: 'pix-certif' }),
      });

      // then
      const candidate = await knex('certification-candidates').where({ id: otherCandidateId }).first();
      expect(response.statusCode).to.equal(404);
      expect(candidate.firstName).to.equal('avant');
    });

    it('should respond with a 404 on DELETE and keep the candidate', async function () {
      // when
      const response = await server.inject({
        method: 'DELETE',
        url,
        headers: generateAuthenticatedUserRequestHeaders({ userId, source: 'pix-certif' }),
      });

      // then
      const candidate = await knex('certification-candidates').where({ id: otherCandidateId }).first();
      expect(response.statusCode).to.equal(404);
      expect(candidate).to.exist;
    });
  });

  describe('GET /api/admin/certification-candidates/{certificationCandidateId}/timeline', function () {
    it('should respond with a 200 and timeline', async function () {
      // given
      const superAdmin = databaseBuilder.factory.buildUser.withRoleSuperAdmin();
      const sessionId = databaseBuilder.factory.buildSession().id;
      const candidateUserId = databaseBuilder.factory.buildUser().id;
      const createdAt = dayjs().toDate();
      const reconciledAt = dayjs().add('1', 'hour').toDate();
      const candidateId = databaseBuilder.factory.buildCertificationCandidate({
        sessionId,
        userId: candidateUserId,
        createdAt,
        reconciledAt,
      }).id;

      await databaseBuilder.commit();

      // when
      const options = {
        method: 'GET',
        url: `/api/admin/certification-candidates/${candidateId}/timeline`,
        payload: {},
        headers: generateAuthenticatedUserRequestHeaders({ userId: superAdmin.id }),
      };

      // when
      const response = await server.inject(options);

      // then
      expect(response.statusCode).to.equal(200);
      expect(response.result).to.deep.equal({
        data: {
          attributes: {
            events: [
              {
                code: CandidateCreatedEvent.name,
                when: createdAt,
                metadata: {},
              },
              {
                code: CandidateReconciledEvent.name,
                when: reconciledAt,
                metadata: {},
              },
              {
                code: CandidateNotCertifiableEvent.name,
                when: reconciledAt,
                metadata: {},
              },
            ],
          },
          id: `${candidateId}`,
          type: 'certification-candidate-timelines',
        },
      });
    });
  });
});
