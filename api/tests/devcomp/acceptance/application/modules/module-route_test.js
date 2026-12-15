import { expect } from 'chai';
import nock from 'nock';

import { config } from '../../../../../config/config.js';
import { cryptoService } from '../../../../../src/shared/domain/services/crypto-service.js';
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

      it('should return the module content enriched for Pix App', async function () {
        // given
        nock('https://assets.pix.org')
          .head('/modules/image.svg')
          .reply(200, '', { 'content-type': 'image/svg+xml', 'x-object-meta-width': '100', 'x-object-meta-height': '50' });
        const qcu = {
          id: '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
          type: 'qcu',
          instruction: '<p>Question ?</p>',
          proposals: [{ id: '1', content: 'Oui', feedback: { diagnosis: '<p>Bravo</p>' } }],
          solution: '1',
        };
        const image = {
          id: '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e',
          type: 'image',
          url: 'https://assets.pix.org/modules/image.svg',
          alt: '',
          alternativeText: '',
          maxWidth: 0,
        };
        databaseBuilder.factory.learningContent.buildModule({
          shortId: 'c0nt3nt5',
          glossary: [],
          sections: [
            {
              id: '2c3d4e5f-6a7b-4c8d-9e0f-1a2b3c4d5e6f',
              type: 'blank',
              grains: [
                {
                  id: '3d4e5f6a-7b8c-4d9e-0f1a-2b3c4d5e6f7a',
                  type: 'lesson',
                  title: 'Grain',
                  components: [
                    { type: 'element', element: qcu },
                    { type: 'element', element: image },
                  ],
                },
              ],
            },
          ],
        });
        await databaseBuilder.commit();

        // when
        const response = await server.inject({ method: 'GET', url: '/api/modules/v2/c0nt3nt5' });

        // then
        expect(response.statusCode).to.equal(200);
        const [section] = JSON.parse(response.payload).included;
        expect(section.attributes.grains[0].components).to.deep.equal([
          {
            type: 'element',
            element: {
              id: qcu.id,
              type: 'qcu',
              instruction: qcu.instruction,
              proposals: qcu.proposals,
              solution: '1',
              isAnswerable: true,
            },
          },
          {
            type: 'element',
            element: {
              id: image.id,
              type: 'image',
              url: image.url,
              alt: '',
              alternativeText: '',
              maxWidth: 0,
              isAnswerable: false,
              infos: { width: 100, height: 50, type: 'vector' },
            },
          },
        ]);
      });

      context('when redirectionUrl query params is passed to api url', function () {
        it('should return module data with redirectionUrl', async function () {
          nock('https://assets.pix.org').persist().head(/^.+$/).reply(200, {});
          databaseBuilder.factory.learningContent.buildModule({ shortId: '9d4dcab8' });
          await databaseBuilder.commit();
          const expectedUrl = 'https://app.pix.fr/parcours/COMBINIX1';
          const encryptedRedirectionUrl = await cryptoService.encrypt(expectedUrl, config.module.secret);
          const options = {
            method: 'GET',
            url: `/api/modules/v2/9d4dcab8?encryptedRedirectionUrl=${encodeURIComponent(encryptedRedirectionUrl)}`,
          };

          const response = await server.inject(options);

          expect(response.statusCode).to.equal(200);
          expect(response.result.data.attributes['redirection-url']).to.equal(expectedUrl);
        });
      });
    });
  });
});
