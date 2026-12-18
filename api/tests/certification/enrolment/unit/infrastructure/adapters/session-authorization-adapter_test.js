import { expect } from 'chai';

import * as sessionAuthorizationAdapter from '../../../../../../src/certification/enrolment/infrastructure/adapters/session-authorization-adapter.js';
import { SESSION_STATUSES } from '../../../../../../src/certification/shared/domain/value-objects/SessionStatus.ts';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import * as sessionAuthorizationApiFake from '../../../../session-management/tooling/session-authorization-api.fake.ts';

describe('Certification | Evaluation | Unit | Adapter | Session authorization', function () {
  let sessionAuthorizationApi, dependencies;

  beforeEach(function () {
    sessionAuthorizationApi = sessionAuthorizationApiFake.getFake();

    dependencies = {
      sessionAuthorizationApi,
    };
  });

  context('#find', function () {
    context('when session authorization not found', function () {
      it('returns null', async function () {
        const sessionAuth = await sessionAuthorizationAdapter.find({
          sessionId: 456,
          dependencies,
        });

        expect(sessionAuth).to.be.null;
      });
    });

    context('when session authorization is found', function () {
      it('returns expected SessionAuthorization', async function () {
        const { certificationCenterId, organizationId } = sessionAuthorizationApi.given.session({
          id: 456,
          status: SESSION_STATUSES.FINALIZED,
          isCertificationCenterRelatedToScoManagingStudentsOrga: true,
          isCertificationCenterArchived: true,
        });

        const sessionAuthorization = await sessionAuthorizationAdapter.find({
          sessionId: 456,
          dependencies,
        });

        expect(sessionAuthorization).to.deepEqualInstance(
          domainBuilder.certification.enrolment
            .sessionAuthorizationBuilder()
            .withParameters({
              id: 456,
              sessionStatus: domainBuilder.certification.shared.sessionStatusBuilder().finalized().build(),
              scoIsManagingStudentsOrganizationId: organizationId,
              certificationCenterId: certificationCenterId,
              certificationCenterArchived: true,
            })
            .build(),
        );
      });
    });
  });
});
