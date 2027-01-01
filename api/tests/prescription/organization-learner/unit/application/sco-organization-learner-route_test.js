import { expect } from 'chai';
import sinon from 'sinon';

import { scoOrganizationLearnerController } from '../../../../../src/prescription/organization-learner/application/sco-organization-learner-controller.js';
import { scoOrganizationLearnerRoute as moduleUnderTest } from '../../../../../src/prescription/organization-learner/application/sco-organization-learner-route.js';
import { HttpTestServer } from '../../../../tooling/server/http-test-server.js';

describe('Unit | Application | Router | sco-organization-learner-router', function () {
  describe('POST /api/account-recovery', function () {
    const method = 'POST';
    const url = '/api/account-recovery';

    let httpTestServer;

    const buildPayload = (attributes = {}) => ({
      data: {
        attributes: {
          'first-name': 'Jude',
          'last-name': 'Law',
          'ine-ina': '123456789BB',
          birthdate: '2000-01-01',
          email: 'jude.law@example.net',
          ...attributes,
        },
      },
    });

    beforeEach(async function () {
      sinon
        .stub(scoOrganizationLearnerController, 'sendEmailForScoAccountRecovery')
        .callsFake((request, h) => h.response().code(204));
      httpTestServer = new HttpTestServer();
      await httpTestServer.register(moduleUnderTest);
    });

    it('calls the controller when payload is valid', async function () {
      // when
      const response = await httpTestServer.request(method, url, buildPayload());

      // then
      expect(response.statusCode).to.equal(204);
      expect(scoOrganizationLearnerController.sendEmailForScoAccountRecovery).to.have.been.calledOnce;
    });

    it('accepts an INA as student identifier', async function () {
      // when
      const response = await httpTestServer.request(method, url, buildPayload({ 'ine-ina': '1234567890A' }));

      // then
      expect(response.statusCode).to.equal(204);
    });

    it('accepts unknown attributes', async function () {
      // when
      const response = await httpTestServer.request(method, url, buildPayload({ unknown: 'value' }));

      // then
      expect(response.statusCode).to.equal(204);
    });

    it('returns 400 when payload is missing', async function () {
      // when
      const response = await httpTestServer.request(method, url);

      // then
      expect(response.statusCode).to.equal(400);
      expect(scoOrganizationLearnerController.sendEmailForScoAccountRecovery).to.not.have.been.called;
    });

    it('returns 400 when data is missing', async function () {
      // when
      const response = await httpTestServer.request(method, url, {});

      // then
      expect(response.statusCode).to.equal(400);
      expect(scoOrganizationLearnerController.sendEmailForScoAccountRecovery).to.not.have.been.called;
    });

    it('returns 400 when attributes are missing', async function () {
      // when
      const response = await httpTestServer.request(method, url, { data: {} });

      // then
      expect(response.statusCode).to.equal(400);
      expect(scoOrganizationLearnerController.sendEmailForScoAccountRecovery).to.not.have.been.called;
    });

    ['first-name', 'last-name', 'ine-ina', 'birthdate', 'email'].forEach((attribute) => {
      it(`returns 400 when ${attribute} is missing`, async function () {
        // given
        const payload = buildPayload();
        delete payload.data.attributes[attribute];

        // when
        const response = await httpTestServer.request(method, url, payload);

        // then
        expect(response.statusCode).to.equal(400);
        expect(scoOrganizationLearnerController.sendEmailForScoAccountRecovery).to.not.have.been.called;
      });
    });

    ['first-name', 'last-name'].forEach((attribute) => {
      ['', '   '].forEach((blankValue) => {
        it(`returns 400 when ${attribute} is blank ("${blankValue}")`, async function () {
          // when
          const response = await httpTestServer.request(method, url, buildPayload({ [attribute]: blankValue }));

          // then
          expect(response.statusCode).to.equal(400);
        });
      });
    });

    it('returns 400 when ine-ina has an invalid format', async function () {
      // when
      const response = await httpTestServer.request(method, url, buildPayload({ 'ine-ina': '123ABC' }));

      // then
      expect(response.statusCode).to.equal(400);
    });

    it('returns 400 when birthdate has an invalid format', async function () {
      // when
      const response = await httpTestServer.request(method, url, buildPayload({ birthdate: '01/01/2000' }));

      // then
      expect(response.statusCode).to.equal(400);
    });

    it('returns 400 when email is invalid', async function () {
      // when
      const response = await httpTestServer.request(method, url, buildPayload({ email: 'not-an-email' }));

      // then
      expect(response.statusCode).to.equal(400);
    });
  });
});
