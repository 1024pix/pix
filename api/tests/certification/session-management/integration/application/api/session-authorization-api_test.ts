import { expect } from 'chai';

import { findBySessionId } from '../../../../../../src/certification/session-management/application/api/session-authorization-api.ts';
import type { SessionStatus } from '../../../../../../src/certification/shared/domain/value-objects/SessionStatus.ts';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

// domainBuilder.certification is inferred as `any` (builders import the domainBuilder index: circular inference).
const certificationDomainBuilder = domainBuilder.certification as {
  shared: {
    sessionStatusBuilder: () => { created: () => { build: () => SessionStatus } };
  };
};
// The builder's inferred signature types `archivedAt` from its `null` default.
const buildCertificationCenter = databaseBuilder.factory.buildCertificationCenter as unknown as (data: {
  archivedAt: Date;
}) => { id: number };

describe('Certification | Session Management | Integration | Application | Api | Session Authorization', function () {
  describe('#findBySessionId', function () {
    it('returns null when no session found for given sessionId', async function () {
      // given
      databaseBuilder.factory.buildSession({ id: 111 });
      await databaseBuilder.commit();

      // when
      const sessionAuth = await findBySessionId({ sessionId: 3 });

      // then
      expect(sessionAuth).to.equal(null);
    });

    it('returns the session authorization DTO when found for given sessionId', async function () {
      // given
      const certificationCenterId = buildCertificationCenter({ archivedAt: new Date() }).id;
      const sessionId = databaseBuilder.factory.buildSession({
        certificationCenterId,
        finalizedAt: null,
        publishedAt: null,
        assignedCertificationOfficerId: null,
      }).id;
      await databaseBuilder.commit();

      // when
      const sessionAuthorizationDTO = await findBySessionId({ sessionId });

      // then
      expect(sessionAuthorizationDTO).to.deep.equal({
        id: sessionId,
        sessionStatus: certificationDomainBuilder.shared.sessionStatusBuilder().created().build(),
        scoIsManagingStudentsOrganizationId: null,
        certificationCenterId,
        certificationCenterArchived: true,
      });
    });
  });
});
