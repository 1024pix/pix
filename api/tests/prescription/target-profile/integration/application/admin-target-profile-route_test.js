import { expect } from 'chai';
import sinon from 'sinon';

import { targetProfileController } from '../../../../../src/prescription/target-profile/application/admin-target-profile-controller.js';
import { adminTargetProfileRoute as moduleUnderTest } from '../../../../../src/prescription/target-profile/application/admin-target-profile-route.js';
import { databaseBuilder } from '../../../../tooling/databases.js';
import { HttpTestServer } from '../../../../tooling/server/http-test-server.js';
import { generateAuthenticatedUserRequestHeaders } from '../../../../tooling/test-utils/http-server.js';

describe('Integration | Application | target-profiles-management | Routes ', function () {
  describe('DELETE /api/admin/target-profiles/{targetProfileId}/detach-organizations', function () {
    const getHeaders = (userId) => generateAuthenticatedUserRequestHeaders({ userId });
    let httpTestServer;
    let targetProfileId, organizationId;
    let method, url, payload;

    beforeEach(async function () {
      sinon.stub(targetProfileController, 'detachOrganizations').resolves('ok');

      httpTestServer = new HttpTestServer();
      await httpTestServer.register(moduleUnderTest);
      httpTestServer.setupAuthentication();

      targetProfileId = databaseBuilder.factory.buildTargetProfile().id;
      organizationId = databaseBuilder.factory.buildOrganization().id;
      await databaseBuilder.commit();

      method = 'DELETE';
      url = `/api/admin/target-profiles/${targetProfileId}/detach-organizations`;
      payload = {
        data: {
          attributes: {
            'organization-ids': [organizationId],
          },
        },
      };
    });

    it('should return a 401 status code when calling route unauthenticated', async function () {
      // given
      const headers = {
        authorization: null,
      };

      // when
      const response = await httpTestServer.request(method, url, payload, null, headers);

      // then
      expect(response.statusCode).to.equal(401);
    });

    it('should return a 403 status code when calling route with a user with certif role', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser.withRole({ role: 'CERTIF' }).id;
      await databaseBuilder.commit();

      // when
      const response = await httpTestServer.request(method, url, payload, null, getHeaders(userId));

      // then
      expect(response.statusCode).to.equal(403);
    });

    it('should return a 400 status code when payload has no data', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser.withRole({ role: 'SUPER_ADMIN' }).id;
      await databaseBuilder.commit();

      // when
      const response = await httpTestServer.request(method, url, {}, null, getHeaders(userId));

      // then
      expect(response.statusCode).to.equal(400);
      expect(targetProfileController.detachOrganizations).to.not.have.been.called;
    });

    it('should reach handler when calling route with an admin user with role super admin', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser.withRole({ role: 'SUPER_ADMIN' }).id;
      await databaseBuilder.commit();

      // when
      await httpTestServer.request(method, url, payload, null, getHeaders(userId));

      // then
      expect(targetProfileController.detachOrganizations).to.have.been.calledOnce;
    });

    it('should reach handler when calling route with an admin user with role metier', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser.withRole({ role: 'METIER' }).id;
      await databaseBuilder.commit();

      // when
      await httpTestServer.request(method, url, payload, null, getHeaders(userId));

      // then
      expect(targetProfileController.detachOrganizations).to.have.been.calledOnce;
    });

    it('should reach handler when calling route with an admin user with role support', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser.withRole({ role: 'SUPPORT' }).id;
      await databaseBuilder.commit();

      // when
      await httpTestServer.request(method, url, payload, null, getHeaders(userId));

      // then
      expect(targetProfileController.detachOrganizations).to.have.been.calledOnce;
    });
  });
});
