import { expect } from 'chai';

import { databaseBuilder, knex } from '../../../../tooling/databases.js';
import { getServer } from '../../../../tooling/server/shared-server.js';
import { generateAuthenticatedUserRequestHeaders } from '../../../../tooling/test-utils/http-server.js';

describe('Certification | Session-management | Acceptance | Application | Route | SessionForCertificationCenter', function () {
  let server;

  beforeEach(async function () {
    server = await getServer();
  });

  describe('GET /api/sessions/{sessionId}/for-certification-center', function () {
    it('should return the session for the certification center', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      databaseBuilder.factory.buildCertificationCenterMembership({ userId, certificationCenterId });
      const sessionId = databaseBuilder.factory.buildSession({
        certificationCenterId,
        address: 'Nice',
        room: '28D',
        date: '2017-12-08',
        time: '14:30:00',
        examiner: 'Michel Essentiel',
        description: 'Une description',
        accessCode: 'ABCD12',
        invigilatorPassword: 'PIX123',
        version: 3,
      }).id;
      await databaseBuilder.commit();

      // when
      const response = await server.inject({
        method: 'GET',
        url: `/api/sessions/${sessionId}/for-certification-center`,
        headers: generateAuthenticatedUserRequestHeaders({ userId }),
      });

      // then
      expect(response.statusCode).to.equal(200);
      expect(response.result).to.deep.equal({
        data: {
          type: 'sessions',
          id: String(sessionId),
          attributes: {
            'certification-center-id': certificationCenterId,
            address: 'Nice',
            room: '28D',
            date: '2017-12-08',
            time: '14:30:00',
            examiner: 'Michel Essentiel',
            description: 'Une description',
            'access-code': 'ABCD12',
            'invigilator-password': 'PIX123',
            version: 3,
            status: 'created',
            'has-some-clea-acquired': false,
          },
        },
      });
    });
  });

  describe('POST /api/certification-centers/{certificationCenterId}/sessions', function () {
    it('should create the session and return it', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      databaseBuilder.factory.buildCertificationCenterMembership({ userId, certificationCenterId });
      await databaseBuilder.commit();

      // when
      const response = await server.inject({
        method: 'POST',
        url: `/api/certification-centers/${certificationCenterId}/sessions`,
        payload: {
          data: {
            type: 'sessions',
            attributes: {
              address: 'Nice',
              room: '28D',
              date: '2017-12-08',
              time: '14:30',
              examiner: 'Michel Essentiel',
              description: '',
            },
          },
        },
        headers: generateAuthenticatedUserRequestHeaders({ userId }),
      });

      // then
      const [createdSession] = await knex('sessions').select('id');
      const result = response.result;
      expect(response.statusCode).to.equal(201);
      expect(result.data.type).to.equal('sessions');
      expect(result.data.id).to.equal(String(createdSession.id));
      expect(result.data.attributes).to.deep.include({
        'certification-center-id': certificationCenterId,
        address: 'Nice',
        room: '28D',
        date: '2017-12-08',
        time: '14:30:00',
        examiner: 'Michel Essentiel',
        description: '',
        status: 'created',
      });
    });
  });

  describe('PATCH /api/sessions/{sessionId}/for-certification-center', function () {
    it('should update the session and return it', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      databaseBuilder.factory.buildCertificationCenterMembership({ userId, certificationCenterId });
      const sessionId = databaseBuilder.factory.buildSession({ certificationCenterId, address: 'Paris' }).id;
      await databaseBuilder.commit();

      // when
      const response = await server.inject({
        method: 'PATCH',
        url: `/api/sessions/${sessionId}/for-certification-center`,
        payload: {
          data: {
            type: 'sessions',
            attributes: {
              address: 'Nice',
              room: '28D',
              date: '2017-12-08',
              time: '14:30',
              examiner: 'Michel Essentiel',
              description: 'Nouvelle description',
            },
          },
        },
        headers: generateAuthenticatedUserRequestHeaders({ userId }),
      });

      // then
      const result = response.result;
      expect(response.statusCode).to.equal(200);
      expect(result.data.id).to.equal(String(sessionId));
      expect(result.data.attributes).to.deep.include({
        address: 'Nice',
        room: '28D',
        date: '2017-12-08',
        time: '14:30:00',
        examiner: 'Michel Essentiel',
        description: 'Nouvelle description',
      });
    });
  });
});
