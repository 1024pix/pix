import { expect } from 'chai';

import * as sessionAuthorizationAdapter from '../../../../../../src/certification/results/infrastructure/adapters/session-authorization-adapter.js';
import { SESSION_STATUSES } from '../../../../../../src/certification/shared/domain/value-objects/SessionStatus.ts';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import * as sessionAuthorizationApiFake from '../../../../session-management/tooling/session-authorization-api.fake.ts';

describe('Certification | Results | Unit | Adapter | Session authorization', function () {
  let sessionAuthorizationApi;

  beforeEach(function () {
    sessionAuthorizationApi = sessionAuthorizationApiFake.getFake();
  });

  context('#find', function () {
    context('when session authorization not found', function () {
      it('returns null', async function () {
        const sessionAuth = await sessionAuthorizationAdapter.find({
          sessionId: 456,
          dependencies: { sessionAuthorizationApi },
        });

        expect(sessionAuth).to.be.null;
      });
    });

    context('when session authorization is found', function () {
      it('returns expected SessionAuthorization', async function () {
        sessionAuthorizationApi.given.session({
          id: 123,
          status: SESSION_STATUSES.FINALIZED,
          isCertificationCenterRelatedToScoManagingStudentsOrga: false,
          isCertificationCenterArchived: false,
        });

        const sessionAuthorization = await sessionAuthorizationAdapter.find({
          sessionId: 123,
          dependencies: { sessionAuthorizationApi },
        });

        expect(sessionAuthorization).to.deepEqualInstance(
          domainBuilder.certification.results
            .sessionAuthorizationBuilder()
            .withParameters({
              id: 123,
              sessionStatus: domainBuilder.certification.shared.sessionStatusBuilder().finalized().build(),
            })
            .build(),
        );
        expect(sessionAuthorization.sessionStatus.status).to.equal(SESSION_STATUSES.FINALIZED);
      });
    });
  });
});
