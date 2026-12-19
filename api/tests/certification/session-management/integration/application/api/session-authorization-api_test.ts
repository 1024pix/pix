import { expect } from 'chai';

import * as sessionAuthorizationApi from '../../../../../../src/certification/session-management/application/api/session-authorization-api.ts';
import {
  SESSION_STATUSES,
  SessionStatus,
} from '../../../../../../src/certification/shared/domain/value-objects/SessionStatus.ts';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import * as sessionAuthorizationApiFake from '../../../tooling/session-authorization-api.fake.ts';

describe('Certification | Session Management | Integration | Application | Api | Session Authorization', function () {
  let fake: ReturnType<typeof sessionAuthorizationApiFake.getFake>;

  beforeEach(function () {
    fake = sessionAuthorizationApiFake.getFake();
  });

  describe('#findBySessionId', function () {
    it('returns null when the session does not exist', async function () {
      // when
      const realResult = await sessionAuthorizationApi.findBySessionId({ sessionId: 1 });
      const fakeResult = await fake.findBySessionId({ sessionId: 1 });

      // then
      expect(realResult).to.equal(null);
      expect(fakeResult).to.equal(null);
    });

    it('returns the authorization of a created session in an archived certification center', async function () {
      // given
      const { sessionId, certificationCenterId } = fake.given.session({
        status: SESSION_STATUSES.CREATED,
        isCertificationCenterArchived: true,
        isCertificationCenterRelatedToScoManagingStudentsOrga: false,
      });
      databaseBuilder.factory.buildCertificationCenter({ id: certificationCenterId, archivedAt: new Date() });
      databaseBuilder.factory.buildSession({
        id: sessionId,
        certificationCenterId,
        publishedAt: null,
        finalizedAt: null,
      });
      await databaseBuilder.commit();

      // when
      const realResult = await sessionAuthorizationApi.findBySessionId({ sessionId });
      const fakeResult = await fake.findBySessionId({ sessionId });

      // then
      expect(realResult).to.deep.equal({
        id: sessionId,
        sessionStatus: new SessionStatus({ status: SESSION_STATUSES.CREATED }),
        certificationCenterId,
        certificationCenterArchived: true,
        scoIsManagingStudentsOrganizationId: null,
      });
      expect(realResult).to.deep.equal(fakeResult);
      expect(realResult?.sessionStatus.status).to.equal(fakeResult?.sessionStatus.status);
    });

    it('returns the authorization of a created session in a certification center linked to a SCO managing students organization', async function () {
      // given
      const { sessionId, certificationCenterId, organizationId } = fake.given.session({
        status: SESSION_STATUSES.CREATED,
        isCertificationCenterArchived: false,
        isCertificationCenterRelatedToScoManagingStudentsOrga: true,
      });
      databaseBuilder.factory.buildCertificationCenter({
        id: certificationCenterId,
        archivedAt: null,
        type: 'SCO',
        externalId: 'ABC123',
      });
      databaseBuilder.factory.buildOrganization({
        id: organizationId as number,
        type: 'SCO',
        isManagingStudents: true,
        externalId: 'ABC123',
      });
      databaseBuilder.factory.buildSession({
        id: sessionId,
        certificationCenterId,
        publishedAt: null,
        finalizedAt: null,
      });
      await databaseBuilder.commit();

      // when
      const realResult = await sessionAuthorizationApi.findBySessionId({ sessionId });
      const fakeResult = await fake.findBySessionId({ sessionId });

      // then
      expect(realResult).to.deep.equal({
        id: sessionId,
        sessionStatus: new SessionStatus({ status: SESSION_STATUSES.CREATED }),
        certificationCenterId,
        certificationCenterArchived: false,
        scoIsManagingStudentsOrganizationId: organizationId,
      });
      expect(realResult).to.deep.equal(fakeResult);
      expect(realResult?.sessionStatus.status).to.equal(fakeResult?.sessionStatus.status);
    });

    [
      {
        status: SESSION_STATUSES.CREATED,
        buildSessionInDatabase: ({
          sessionId,
          certificationCenterId,
        }: {
          sessionId: number;
          certificationCenterId: number;
        }) => {
          databaseBuilder.factory.buildSession({
            id: sessionId,
            certificationCenterId,
            finalizedAt: null,
            assignedCertificationOfficerId: null,
            publishedAt: null,
          });
        },
      },
      {
        status: SESSION_STATUSES.STARTED,
        buildSessionInDatabase: ({
          sessionId,
          certificationCenterId,
        }: {
          sessionId: number;
          certificationCenterId: number;
        }) => {
          databaseBuilder.factory.buildSession({
            id: sessionId,
            certificationCenterId,
            finalizedAt: null,
            assignedCertificationOfficerId: null,
            publishedAt: null,
          });
          databaseBuilder.factory.buildCertificationCourse({ sessionId, createdAt: hoursAgo(1) });
        },
      },
      {
        status: SESSION_STATUSES.TO_FINALIZE,
        buildSessionInDatabase: ({
          sessionId,
          certificationCenterId,
        }: {
          sessionId: number;
          certificationCenterId: number;
        }) => {
          databaseBuilder.factory.buildSession({
            id: sessionId,
            certificationCenterId,
            finalizedAt: null,
            assignedCertificationOfficerId: null,
            publishedAt: null,
          });
          databaseBuilder.factory.buildCertificationCourse({ sessionId, createdAt: hoursAgo(48) });
        },
      },
      {
        status: SESSION_STATUSES.FINALIZED,
        buildSessionInDatabase: ({
          sessionId,
          certificationCenterId,
        }: {
          sessionId: number;
          certificationCenterId: number;
        }) => {
          databaseBuilder.factory.buildSession({
            id: sessionId,
            certificationCenterId,
            finalizedAt: new Date(),
            assignedCertificationOfficerId: null,
            publishedAt: null,
          });
        },
      },
      {
        status: SESSION_STATUSES.IN_PROCESS,
        buildSessionInDatabase: ({
          sessionId,
          certificationCenterId,
        }: {
          sessionId: number;
          certificationCenterId: number;
        }) => {
          databaseBuilder.factory.buildSession({
            id: sessionId,
            certificationCenterId,
            finalizedAt: new Date(),
            assignedCertificationOfficerId: databaseBuilder.factory.buildUser().id,
            publishedAt: null,
          });
        },
      },
      {
        status: SESSION_STATUSES.PROCESSED,
        buildSessionInDatabase: ({
          sessionId,
          certificationCenterId,
        }: {
          sessionId: number;
          certificationCenterId: number;
        }) => {
          databaseBuilder.factory.buildSession({
            id: sessionId,
            certificationCenterId,
            finalizedAt: new Date(),
            assignedCertificationOfficerId: null,
            publishedAt: new Date(),
          });
        },
      },
    ].forEach(({ status, buildSessionInDatabase }) => {
      it(`returns the authorization of a "${status}" session in an active certification center`, async function () {
        // given
        const { sessionId, certificationCenterId } = fake.given.session({
          status,
          isCertificationCenterArchived: false,
          isCertificationCenterRelatedToScoManagingStudentsOrga: false,
        });
        databaseBuilder.factory.buildCertificationCenter({ id: certificationCenterId });
        buildSessionInDatabase({ sessionId, certificationCenterId });
        await databaseBuilder.commit();

        // when
        const realResult = await sessionAuthorizationApi.findBySessionId({ sessionId });
        const fakeResult = await fake.findBySessionId({ sessionId });

        // then
        expect(realResult).to.deep.equal({
          id: sessionId,
          sessionStatus: new SessionStatus({ status }),
          certificationCenterId,
          certificationCenterArchived: false,
          scoIsManagingStudentsOrganizationId: null,
        });
        expect(realResult).to.deep.equal(fakeResult);
        expect(realResult?.sessionStatus.status).to.equal(fakeResult?.sessionStatus.status);
      });
    });
  });
});

function hoursAgo(hours: number) {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}
