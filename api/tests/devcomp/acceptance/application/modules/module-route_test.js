import { expect } from 'chai';
import nock from 'nock';

import { databaseBuilder } from '../../../../tooling/databases.js';
import { getServer } from '../../../../tooling/server/shared-server.js';

describe('Acceptance | Controller | Modules | Route', function () {
  let server;

  beforeEach(async function () {
    server = await getServer();
  });

  describe('GET /api/modules/v2/:shortId', function () {
    context('when a module with given shortId exist', function () {
      it('should return modules data', async function () {
        nock('https://assets.pix.org').persist().head(/^.+$/).reply(200, {});
        databaseBuilder.factory.learningContent.buildModule({ shortId: '9d4dcab8' });
        await databaseBuilder.commit();
        const options = {
          method: 'GET',
          url: `/api/modules/v2/9d4dcab8`,
        };

        const response = await server.inject(options);

        expect(response.statusCode).to.equal(200);
        expect(response.result.data.type).to.equal('modules');
      });
    });
  });
});
