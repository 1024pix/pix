import { expect } from 'chai';
import sinon from 'sinon';

import { Module } from '../../../../../src/devcomp/domain/models/module/Module.js';
import { getModuleByShortId } from '../../../../../src/devcomp/domain/usecases/get-module-by-short-id.js';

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
