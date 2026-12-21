import { expect } from 'chai';

import { databaseBuilder } from '../../../../tooling/databases.js';
import { domainBuilder } from '../../../../tooling/domain-builder/domain-builder.js';
import { getServer } from '../../../../tooling/server/shared-server.js';
import { generateAuthenticatedUserRequestHeaders } from '../../../../tooling/test-utils/http-server.js';

describe('Acceptance | Controller | session-controller-delete-certification-candidate', function () {
  let server;

  beforeEach(async function () {
    server = await getServer();
  });

  describe('#deleteCandidate', function () {
    let sessionId;
    let userId;
    let certificationCandidateId;
    let options;

    beforeEach(function () {
      userId = databaseBuilder.factory.buildUser().id;
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      sessionId = databaseBuilder.factory.buildSession({ certificationCenterId }).id;
      databaseBuilder.factory.buildCertificationCenterMembership({ userId, certificationCenterId });

      options = {
        method: 'DELETE',
        headers: generateAuthenticatedUserRequestHeaders({ userId }),
      };
      return databaseBuilder.commit();
    });

    context('when the candidate is linked', function () {
      beforeEach(function () {
        certificationCandidateId = domainBuilder.certification.enrolment
          .candidateBuilder()
          .asReconciled()
          .withParameters({ sessionId })
          .insertToDB({ databaseBuilder }).id;
        options.url = `/api/sessions/${sessionId}/certification-candidates/${certificationCandidateId}`;
        return databaseBuilder.commit();
      });

      it('should return a 403 forbidden error', async function () {
        // when
        const response = await server.inject(options);

        // then
        expect(response.statusCode).to.equal(403);
      });
    });

    context('when the candidate is not linked', function () {
      beforeEach(function () {
        certificationCandidateId = domainBuilder.certification.enrolment
          .candidateBuilder()
          .withParameters({ sessionId })
          .insertToDB({ databaseBuilder }).id;
        options.url = `/api/sessions/${sessionId}/certification-candidates/${certificationCandidateId}`;
        return databaseBuilder.commit();
      });

      it('should return 204 status code', async function () {
        // when
        const response = await server.inject(options);

        // then
        expect(response.statusCode).to.equal(204);
      });
    });

    context('when the candidate is not linked and the session has started', function () {
      beforeEach(function () {
        const otherUserId = databaseBuilder.factory.buildUser().id;
        databaseBuilder.factory.buildCertificationCourse({ sessionId, userId: otherUserId, createdAt: new Date() });
        certificationCandidateId = domainBuilder.certification.enrolment
          .candidateBuilder()
          .withParameters({ sessionId })
          .insertToDB({ databaseBuilder }).id;
        options.url = `/api/sessions/${sessionId}/certification-candidates/${certificationCandidateId}`;
        return databaseBuilder.commit();
      });

      it('should return 204 status code', async function () {
        // when
        const response = await server.inject(options);

        // then
        expect(response.statusCode).to.equal(204);
      });
    });

    context('when the candidate is not linked and the session is finalized', function () {
      beforeEach(function () {
        const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
        databaseBuilder.factory.buildCertificationCenterMembership({ userId, certificationCenterId });
        const finalizedSessionId = databaseBuilder.factory.buildSession({
          certificationCenterId,
          finalizedAt: new Date(),
        }).id;
        certificationCandidateId = domainBuilder.certification.enrolment
          .candidateBuilder()
          .withParameters({ sessionId: finalizedSessionId })
          .insertToDB({ databaseBuilder }).id;
        options.url = `/api/sessions/${finalizedSessionId}/certification-candidates/${certificationCandidateId}`;
        return databaseBuilder.commit();
      });

      it('should return a 403 forbidden error', async function () {
        // when
        const response = await server.inject(options);

        // then
        expect(response.statusCode).to.equal(403);
      });
    });
  });
});
