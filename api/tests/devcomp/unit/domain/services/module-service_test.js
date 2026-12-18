import { expect } from 'chai';
import sinon from 'sinon';

import { ModuleDoesNotExistError } from '../../../../../src/devcomp/domain/errors.js';
import moduleService from '../../../../../src/devcomp/domain/services/module-service.js';
import { NotFoundError } from '../../../../../src/shared/domain/errors.js';
import { catchErr } from '../../../../tooling/test-utils/error.ts';

const { getModuleByLink, getModulesByLinks } = moduleService;

describe('#getModuleByLink', function () {
  it('should throw an error if link does not match /modules/<slug> pattern', async function () {
    const error = await catchErr(getModuleByLink)({ link: 'bidule' });
    expect(error).to.be.instanceOf(ModuleDoesNotExistError);
    expect(error.message).to.contain('bidule');
  });

  describe('with slug', function () {
    it('should throw an error if link slug does not match any module', async function () {
      const moduleMetadataRepository = { getBySlug: sinon.stub() };
      moduleMetadataRepository.getBySlug.withArgs({ slug: 'wrong-slug' }).rejects(new NotFoundError());
      const error = await catchErr(getModuleByLink)({ link: '/modules/wrong-slug', moduleMetadataRepository });
      expect(error).to.be.instanceOf(ModuleDoesNotExistError);
    });

    it('should return module if link slug matches a module', async function () {
      // given
      const moduleMetadataRepository = { getBySlug: sinon.stub() };
      const expectedModule = Symbol('module');
      moduleMetadataRepository.getBySlug.withArgs({ slug: 'good-slug' }).resolves(expectedModule);

      // when
      const module = await getModuleByLink({ link: '/modules/good-slug', moduleMetadataRepository });

      // then
      expect(module).to.equal(expectedModule);
    });

    it('should return module if absolute link slug matches a module', async function () {
      // given
      const moduleMetadataRepository = { getBySlug: sinon.stub() };
      const expectedModule = Symbol('module');
      moduleMetadataRepository.getBySlug.withArgs({ slug: 'good-slug' }).resolves(expectedModule);

      // when
      const module = await getModuleByLink({ link: 'https://app.pix.fr/modules/good-slug', moduleMetadataRepository });

      // then
      expect(module).to.equal(expectedModule);
    });
  });

  describe('with short id', function () {
    it('should throw an error if link slug does not match any module', async function () {
      const moduleMetadataRepository = { getByShortId: sinon.stub() };
      moduleMetadataRepository.getByShortId.withArgs({ shortId: 'wrong-short-id' }).rejects(new NotFoundError());
      const error = await catchErr(getModuleByLink)({
        link: '/modules/wrong-short-id/wrong-slug',
        moduleMetadataRepository,
      });
      expect(error).to.be.instanceOf(ModuleDoesNotExistError);
    });

    it('should throw an error if short id does not match expected format', async function () {
      const moduleMetadataRepository = { getByShortId: sinon.stub() };
      moduleMetadataRepository.getByShortId.withArgs({ shortId: 'wrong-short-id' }).rejects(new NotFoundError());
      const error = await catchErr(getModuleByLink)({ link: '/modules/bac-a-sable', moduleMetadataRepository });
      expect(error).to.be.instanceOf(ModuleDoesNotExistError);
    });

    it('should return module if link slug matches a module', async function () {
      // given
      const moduleMetadataRepository = { getByShortId: sinon.stub() };
      const expectedModule = Symbol('module');
      moduleMetadataRepository.getByShortId.withArgs({ shortId: 'abcd1234' }).resolves(expectedModule);

      // when
      const module = await getModuleByLink({ link: '/modules/abcd1234/good-slug', moduleMetadataRepository });

      // then
      expect(module).to.equal(expectedModule);
    });

    it('should return module if absolute link slug matches a module', async function () {
      // given
      const moduleMetadataRepository = { getByShortId: sinon.stub() };
      const expectedModule = Symbol('module');
      moduleMetadataRepository.getByShortId.withArgs({ shortId: 'edfg5678' }).resolves(expectedModule);

      // when
      const module = await getModuleByLink({
        link: 'https://app.pix.fr/modules/edfg5678/good-slug',
        moduleMetadataRepository,
      });

      // then
      expect(module).to.equal(expectedModule);
    });
  });
});

describe('#getModulesByLinks', function () {
  it('should return the result of the repository for short ids and slugs', async function () {
    //given
    const expectedModule1 = { shortId: 'abcd1234' };
    const expectedModule2 = { shortId: 'abcd4567' };
    const expectedModule3 = { slug: 'good-slug-3' };
    const expectedModulesByShortIds = [expectedModule1, expectedModule2];
    const expectedModulesBySlugs = [expectedModule3];

    const moduleMetadataRepository = {
      findAllByShortIds: sinon.stub(),
      findAllBySlugs: sinon.stub(),
    };

    moduleMetadataRepository.findAllByShortIds
      .withArgs({ shortIds: ['abcd1234', 'abcd4567'] })
      .resolves(expectedModulesByShortIds);

    moduleMetadataRepository.findAllBySlugs.withArgs({ slugs: ['good-slug-3'] }).resolves(expectedModulesBySlugs);

    //when
    const result = await getModulesByLinks({
      links: ['/modules/abcd1234/good-slug', '/modules/abcd4567/good-slug-2', '/modules/good-slug-3'],
      moduleMetadataRepository,
    });

    //then
    //expect(result).to.deep.equal([...expectedModulesByShortIds, ...expectedModulesBySlugs]);
    expect(result).to.deep.equal([
      { link: '/modules/abcd1234/good-slug', module: expectedModule1 },
      { link: '/modules/abcd4567/good-slug-2', module: expectedModule2 },
      { link: '/modules/good-slug-3', module: expectedModule3 },
    ]);
  });

  it('should return the result of the repository when there are short ids in all links', async function () {
    //given
    const expectedModule1 = { shortId: 'abcd1234' };
    const expectedModule2 = { shortId: 'abcd4567' };
    const expectedModulesByShortIds = [expectedModule1, expectedModule2];

    const moduleMetadataRepository = {
      findAllByShortIds: sinon.stub(),
      findAllBySlugs: sinon.stub(),
    };
    moduleMetadataRepository.findAllByShortIds
      .withArgs({ shortIds: ['abcd1234', 'abcd4567'] })
      .resolves(expectedModulesByShortIds);

    //when
    const result = await getModulesByLinks({
      links: ['/modules/abcd1234/good-slug', '/modules/abcd4567/good-slug-2'],
      moduleMetadataRepository,
    });

    //then
    expect(result).to.deep.equal([
      { link: '/modules/abcd1234/good-slug', module: expectedModule1 },
      { link: '/modules/abcd4567/good-slug-2', module: expectedModule2 },
    ]);
    expect(moduleMetadataRepository.findAllBySlugs).to.not.have.been.called;
  });

  it('should return the result of the repository when there are not short ids in all links', async function () {
    //given
    const expectedModule1 = { slug: 'good-slug-1' };
    const expectedModule2 = { slug: 'good-slug-2' };
    const expectedModulesBySlugs = [expectedModule1, expectedModule2];

    const moduleMetadataRepository = {
      findAllByShortIds: sinon.stub(),
      findAllBySlugs: sinon.stub(),
    };
    moduleMetadataRepository.findAllBySlugs
      .withArgs({ slugs: ['good-slug-1', 'good-slug-2'] })
      .resolves(expectedModulesBySlugs);

    //when
    const result = await getModulesByLinks({
      links: ['/modules/good-slug-1', '/modules/good-slug-2'],
      moduleMetadataRepository,
    });

    //then
    expect(result).to.deep.equal([
      { link: '/modules/good-slug-1', module: expectedModule1 },
      { link: '/modules/good-slug-2', module: expectedModule2 },
    ]);
    expect(moduleMetadataRepository.findAllByShortIds).to.not.have.been.called;
  });

  it('should ignore links that do not match any module pattern', async function () {
    //given
    const expectedModule = { slug: 'good-slug' };
    const moduleMetadataRepository = {
      findAllByShortIds: sinon.stub(),
      findAllBySlugs: sinon.stub(),
    };
    moduleMetadataRepository.findAllBySlugs.withArgs({ slugs: ['good-slug'] }).resolves([expectedModule]);

    //when
    const result = await getModulesByLinks({
      links: ['bidule', '/modules/good-slug'],
      moduleMetadataRepository,
    });

    //then
    expect(moduleMetadataRepository.findAllBySlugs).to.have.been.calledOnceWithExactly({ slugs: ['good-slug'] });
    expect(moduleMetadataRepository.findAllByShortIds).to.not.have.been.called;
    expect(result).to.deep.equal([{ link: '/modules/good-slug', module: expectedModule }]);
  });

  it('should return only the modules found by the repository', async function () {
    //given
    const expectedModule1 = { shortId: 'abcd1234' };
    const expectedModule2 = { slug: 'good-slug-3' };
    const moduleMetadataRepository = {
      findAllByShortIds: sinon.stub(),
      findAllBySlugs: sinon.stub(),
    };
    moduleMetadataRepository.findAllByShortIds
      .withArgs({ shortIds: ['abcd1234', 'zzzz9999'] })
      .resolves([expectedModule1]);
    moduleMetadataRepository.findAllBySlugs
      .withArgs({ slugs: ['good-slug-3', 'unknown-slug'] })
      .resolves([expectedModule2]);

    //when
    const result = await getModulesByLinks({
      links: [
        '/modules/abcd1234/good-slug',
        '/modules/zzzz9999/unknown',
        '/modules/good-slug-3',
        '/modules/unknown-slug',
      ],
      moduleMetadataRepository,
    });

    //then
    expect(result).to.deep.equal([
      { link: '/modules/abcd1234/good-slug', module: expectedModule1 },
      { link: '/modules/good-slug-3', module: expectedModule2 },
    ]);
  });

  it('should not call the repository and return an empty list when there are no links', async function () {
    //given
    const moduleMetadataRepository = {
      findAllByShortIds: sinon.stub(),
      findAllBySlugs: sinon.stub(),
    };

    //when
    const result = await getModulesByLinks({ links: [], moduleMetadataRepository });

    //then
    expect(moduleMetadataRepository.findAllByShortIds).to.not.have.been.called;
    expect(moduleMetadataRepository.findAllBySlugs).to.not.have.been.called;
    expect(result).to.deep.equal([]);
  });

  it('should return the module for each link when different links point to the same module', async function () {
    //given
    const expectedModule1 = { shortId: 'abcd1234' };
    const expectedModule2 = { slug: 'good-slug' };
    const moduleMetadataRepository = {
      findAllByShortIds: sinon.stub(),
      findAllBySlugs: sinon.stub(),
    };
    moduleMetadataRepository.findAllByShortIds.resolves([expectedModule1]);
    moduleMetadataRepository.findAllBySlugs.resolves([expectedModule2]);

    //when
    const result = await getModulesByLinks({
      links: [
        '/modules/abcd1234/old-slug',
        '/modules/abcd1234/new-slug',
        'https://app.pix.fr/modules/good-slug',
        '/modules/good-slug',
      ],
      moduleMetadataRepository,
    });

    //then
    expect(result).to.deep.equal([
      { link: '/modules/abcd1234/old-slug', module: expectedModule1 },
      { link: '/modules/abcd1234/new-slug', module: expectedModule1 },
      { link: 'https://app.pix.fr/modules/good-slug', module: expectedModule2 },
      { link: '/modules/good-slug', module: expectedModule2 },
    ]);
  });
});
