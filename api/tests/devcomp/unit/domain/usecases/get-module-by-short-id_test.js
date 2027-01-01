import { expect } from 'chai';
import sinon from 'sinon';

import { config } from '../../../../../config/config.js';
import { Module } from '../../../../../src/devcomp/domain/models/module/Module.js';
import { getModuleByShortId } from '../../../../../src/devcomp/domain/usecases/get-module-by-short-id.js';
import { cryptoService } from '../../../../../src/shared/domain/services/crypto-service.js';
import { domainBuilder } from '../../../../tooling/domain-builder/domain-builder.js';

describe('Unit | Devcomp | Domain | UseCases | get-module-by-short-id', function () {
  describe('#getModuleByShortId', function () {
    let pixAssetsRepository;

    beforeEach(function () {
      pixAssetsRepository = { getAssetInfos: sinon.stub() };
    });

    it('should get and return a Module', async function () {
      // given
      const shortId = 'l4cr4me7';
      const moduleFromRepository = domainBuilder.buildModule({ shortId, sections: [], glossary: [] });
      const moduleRepository = {
        getByShortId: sinon.stub(),
      };
      moduleRepository.getByShortId.withArgs({ shortId }).resolves(moduleFromRepository);

      // when
      const module = await getModuleByShortId({ shortId, moduleRepository, pixAssetsRepository });

      // then
      expect(module).to.be.instanceOf(Module);
      expect(module).to.deep.equal(moduleFromRepository);
    });

    it('should enrich the module content for Pix App', async function () {
      // given
      const shortId = 'e7r1chm3';
      const imageUrl = 'https://assets.pix.org/modules/image.svg';
      const imageInfos = { width: 100, height: 50, contentType: 'image/svg+xml' };
      pixAssetsRepository.getAssetInfos.withArgs(imageUrl).resolves(imageInfos);
      const sections = [
        {
          grains: [
            {
              components: [
                { type: 'element', element: { id: 'qcu-id', type: 'qcu' } },
                { type: 'element', element: { id: 'image-id', type: 'image', url: imageUrl } },
              ],
            },
          ],
        },
      ];
      const moduleFromRepository = domainBuilder.buildModule({ shortId, sections, glossary: [] });
      const moduleRepository = {
        getByShortId: sinon.stub(),
      };
      moduleRepository.getByShortId.withArgs({ shortId }).resolves(moduleFromRepository);

      // when
      const module = await getModuleByShortId({ shortId, moduleRepository, pixAssetsRepository });

      // then
      expect(module.sections[0].grains[0].components).to.deep.equal([
        { type: 'element', element: { id: 'qcu-id', type: 'qcu', isAnswerable: true } },
        { type: 'element', element: { id: 'image-id', type: 'image', url: imageUrl, isAnswerable: false, infos: imageInfos } },
      ]);
    });

    it('should get and return a Module with a redirection url', async function () {
      // given
      const id = 1;
      const shortId = 'f9f8bk1d';
      const slug = 'les-adresses-email';
      const title = 'Les adresses email';
      const isBeta = false;
      const sections = [];
      const details = Symbol('details');
      const version = Symbol('version');
      const visibility = Symbol('visibility');

      const glossary = [];

      const expectedModule = new Module({
        id,
        shortId,
        slug,
        title,
        isBeta,
        sections,
        details,
        version,
        visibility,
        glossary,
      });
      const moduleRepository = {
        getByShortId: sinon.stub(),
      };
      moduleRepository.getByShortId.withArgs({ shortId }).resolves(expectedModule);
      const expectedUrl = '/parcours/COMBINIX1';
      const encryptedRedirectionUrl = await cryptoService.encrypt(expectedUrl, config.module.secret);

      // when
      const module = await getModuleByShortId({
        shortId,
        encryptedRedirectionUrl,
        moduleRepository,
        pixAssetsRepository,
      });

      // then
      expect(module.redirectionUrl).to.equal(expectedUrl);
    });

    it('should highlight glossary words in module content', async function () {
      // given
      const shortId = 'g7l0s5ry';
      const definition = 'Des machines reliées';
      const sections = [
        {
          grains: [
            {
              components: [{ type: 'element', element: { type: 'text', content: '<p>Un réseau</p>' } }],
            },
          ],
        },
      ];
      const glossary = [{ words: ['réseau'], definition }];
      const moduleFromRepository = new Module({
        id: 1,
        shortId,
        slug: 'les-reseaux',
        title: 'Les réseaux',
        isBeta: false,
        sections,
        details: Symbol('details'),
        version: Symbol('version'),
        visibility: Symbol('visibility'),
        glossary,
      });
      const moduleRepository = {
        getByShortId: sinon.stub(),
      };
      moduleRepository.getByShortId.withArgs({ shortId }).resolves(moduleFromRepository);

      // when
      const module = await getModuleByShortId({ shortId, moduleRepository, pixAssetsRepository });

      // then
      expect(module.sections[0].grains[0].components[0].element.content).to.equal(
        `<p>Un <highlighted-button word="réseau" definition="${definition}">réseau</highlighted-button></p>`,
      );
    });
  });
});
