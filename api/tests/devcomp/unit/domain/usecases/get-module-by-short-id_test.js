import { expect } from 'chai';
import sinon from 'sinon';

import { config } from '../../../../../config/config.js';
import { Module } from '../../../../../src/devcomp/domain/models/module/Module.js';
import { getModuleByShortId } from '../../../../../src/devcomp/domain/usecases/get-module-by-short-id.js';
import { cryptoService } from '../../../../../src/shared/domain/services/crypto-service.js';

describe('Unit | Devcomp | Domain | UseCases | get-module-by-short-id', function () {
  describe('#getModuleByShortId', function () {
    it('should get and return a Module', async function () {
      // given
      const expectedModule = { sections: [], glossary: [] };
      const shortId = 'l4cr4me7';
      const moduleRepository = {
        getByShortId: sinon.stub(),
      };
      moduleRepository.getByShortId.withArgs({ shortId }).resolves(expectedModule);

      // when
      const module = await getModuleByShortId({ shortId, moduleRepository });

      // then
      expect(module).to.equal(expectedModule);
    });

    it('should get and return a Module with a decrypted redirection url', async function () {
      // given
      const id = 1;
      const shortId = 'f9f8bk1d';
      const slug = 'les-adresses-email';
      const title = 'Les adresses email';
      const isBeta = false;
      const sections = [Symbol('text')];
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
      const redirectionUrl = await cryptoService.encrypt(expectedUrl, config.module.secret);

      // when
      const module = await getModuleByShortId({ shortId, redirectionUrl, moduleRepository });

      // then
      expect(module.redirectionUrl).to.equal(expectedUrl);
    });

    it('should get and return a Module with a clear relative redirection url', async function () {
      // given
      const id = 1;
      const shortId = 'f9f8bk1d';
      const slug = 'les-adresses-email';
      const title = 'Les adresses email';
      const isBeta = false;
      const sections = [Symbol('text')];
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
      const redirectionUrl = expectedUrl;

      // when
      const module = await getModuleByShortId({ shortId, redirectionUrl, moduleRepository });

      // then
      expect(module.redirectionUrl).to.equal(expectedUrl);
    });

    [
      '//evil.example',
      '///evil.example',
      '/\\evil.example',
      '/\\/evil.example',
      '/\t/evil.example',
      '/\n/evil.example',
      '//trusted.example@evil.example',
      '//trusted.example.evil.example',
    ].forEach((url) => {
      it(`should get and return a Module with no redirection url with invalid redirection url: ${url}`, async function () {
        // given
        const id = 1;
        const shortId = 'f9f8bk1d';
        const slug = 'les-adresses-email';
        const title = 'Les adresses email';
        const isBeta = false;
        const sections = [Symbol('text')];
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
        const expectedUrl = url;
        const redirectionUrl = expectedUrl;

        // when
        const module = await getModuleByShortId({ shortId, redirectionUrl, moduleRepository });

        // then
        expect(module.redirectionUrl).to.be.undefined;
      });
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
      const module = await getModuleByShortId({ shortId, moduleRepository });

      // then
      expect(module.sections[0].grains[0].components[0].element.content).to.equal(
        `<p>Un <highlighted-button word="réseau" definition="${definition}">réseau</highlighted-button></p>`,
      );
    });
  });
});
