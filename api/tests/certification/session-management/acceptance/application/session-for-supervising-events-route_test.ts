import { once } from 'node:events';
import http from 'node:http';

import type { Server } from '@hapi/hapi';
import { expect } from 'chai';
import nock from 'nock';

import { createServer } from '../../../../../server.js';
import { notifyAssessmentChanged } from '../../../../../src/certification/shared/infrastructure/repositories/supervising-events-repository.ts';
import { databaseBuilder } from '../../../../tooling/databases.js';
import { generateAuthenticatedUserRequestHeaders } from '../../../../tooling/test-utils/http-server.js';

describe('Certification | Session Management | Acceptance | Application | Routes | session-for-supervising-events', function () {
  let server: Server;
  let userId: number;
  let sessionId: number;
  let assessmentId: number;

  beforeEach(async function () {
    nock.enableNetConnect('localhost');
    server = (await createServer()) as Server;
    server.settings.port = 0; // any free port, the default one may be used by a running API
    await server.start();

    userId = databaseBuilder.factory.buildUser().id;
    sessionId = databaseBuilder.factory.buildSession().id;
    const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({ sessionId }).id;
    assessmentId = databaseBuilder.factory.buildAssessment({ certificationCourseId }).id;
    await databaseBuilder.commit();
  });

  afterEach(async function () {
    await server.stop();
    nock.disableNetConnect();
    nock.enableNetConnect('localhost:9090'); // same as the setup of the integration tests
  });

  describe('GET /api/sessions/{sessionId}/supervising/events', function () {
    // server.inject waits for the end of the response, so a real connection is needed
    async function openStream() {
      const request = http.get(`http://localhost:${server.info.port}/api/sessions/${sessionId}/supervising/events`, {
        headers: generateAuthenticatedUserRequestHeaders({
          userId,
          sessionId: '43141755-cb26-4db7-aee7-b6eba5907a07',
          audience: 'https://surveillant.pix.fr',
          source: 'pix',
        }) as http.OutgoingHttpHeaders,
      });
      const [response] = (await once(request, 'response')) as [http.IncomingMessage];
      response.setEncoding('utf8');
      return response;
    }

    it('should signal the changes of the session, then end when the server stops', async function () {
      // given
      databaseBuilder.factory.buildInvigilatorAccess({ userId, sessionId } as object);
      await databaseBuilder.commit();
      const response = await openStream();
      const [firstEvent] = (await once(response, 'data')) as [string];

      // when
      await notifyAssessmentChanged({ assessmentId });

      // then
      const [secondEvent] = (await once(response, 'data')) as [string];
      expect(response.statusCode).to.equal(200);
      expect(response.headers['content-type']).to.contain('text/event-stream');
      expect(firstEvent).to.equal('event: ready\ndata: {}\n\n');
      expect(secondEvent).to.equal('event: session-updated\ndata: {}\n\n');

      const ended = once(response, 'end');
      await server.stop();
      await ended;
    });

    it('should return 403 when the user does not supervise the session', async function () {
      // when
      const response = await openStream();

      // then
      expect(response.statusCode).to.equal(403);
      response.destroy();
    });
  });
});
