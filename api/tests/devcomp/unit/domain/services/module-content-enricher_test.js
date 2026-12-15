import { expect } from 'chai';
import sinon from 'sinon';

import { Module } from '../../../../../src/devcomp/domain/models/module/Module.js';
import { enrichModuleContent } from '../../../../../src/devcomp/domain/services/module-content-enricher.js';

describe('Unit | Devcomp | Domain | Services | ModuleContentEnricher', function () {
  let pixAssetsRepository;

  beforeEach(function () {
    pixAssetsRepository = { getAssetInfos: sinon.stub().rejects(new Error('unexpected asset call')) };
  });

  function buildModuleWithComponents(components) {
    return new Module({
      id: 'module-id',
      shortId: 'abcd1234',
      slug: 'module-slug',
      title: 'Module',
      isBeta: false,
      visibility: 'public',
      version: '1.0',
      details: { duration: 5 },
      glossary: [],
      sections: [{ id: 'section-id', type: 'blank', grains: [{ id: 'grain-id', type: 'lesson', components }] }],
    });
  }

  function getFirstElement(module) {
    return module.sections[0].grains[0].components[0].element;
  }

  it('returns a Module keeping its attributes', async function () {
    // given
    const module = buildModuleWithComponents([]);

    // when
    const enrichedModule = await enrichModuleContent(module, { pixAssetsRepository });

    // then
    expect(enrichedModule).to.be.instanceOf(Module);
    expect(enrichedModule).to.deep.equal(module);
    expect(enrichedModule).to.not.equal(module);
  });

  it('handles grains without components', async function () {
    // given
    const module = buildModuleWithComponents([]);
    delete module.sections[0].grains[0].components;

    // when
    const enrichedModule = await enrichModuleContent(module, { pixAssetsRepository });

    // then
    expect(enrichedModule.sections[0].grains[0].components).to.deep.equal([]);
  });

  describe('isAnswerable', function () {
    [
      { type: 'flashcards', expected: true, cards: [] },
      { type: 'qab', expected: true, cards: [] },
      { type: 'qcm', expected: true },
      { type: 'qcm-declarative', expected: true },
      { type: 'qcu', expected: true },
      { type: 'qcu-declarative', expected: true },
      { type: 'qcu-discovery', expected: true },
      { type: 'qrocm', expected: true },
      { type: 'audio', expected: false },
      { type: 'custom', expected: false },
      { type: 'custom-draft', expected: false },
      { type: 'download', expected: false },
      { type: 'expand', expected: false },
      { type: 'separator', expected: false },
      { type: 'short-video', expected: false },
      { type: 'text', expected: false },
      { type: 'video', expected: false },
      { type: 'unknown-element-type', expected: false },
    ].forEach(({ type, expected, ...otherAttributes }) => {
      it(`sets isAnswerable to ${expected} for an element of type "${type}"`, async function () {
        // given
        const element = { id: 'element-id', type, ...otherAttributes };
        const module = buildModuleWithComponents([{ type: 'element', element }]);

        // when
        const enrichedModule = await enrichModuleContent(module, { pixAssetsRepository });

        // then
        expect(getFirstElement(enrichedModule).isAnswerable).to.equal(expected);
      });
    });

    it('keeps the other attributes of the element as they are', async function () {
      // given
      const element = {
        id: 'qcu-id',
        type: 'qcu',
        instruction: '<p>Question</p>',
        proposals: [{ id: '1', content: 'Oui', feedback: { diagnosis: '<p>Bravo</p>' } }],
        solution: '1',
        hasShortProposals: true,
      };
      const module = buildModuleWithComponents([{ type: 'element', element }]);

      // when
      const enrichedModule = await enrichModuleContent(module, { pixAssetsRepository });

      // then
      expect(getFirstElement(enrichedModule)).to.deep.equal({ ...element, isAnswerable: true });
    });

    [
      { isCompletionRequired: true, expected: true },
      { isCompletionRequired: false, expected: false },
    ].forEach(({ isCompletionRequired, expected }) => {
      it(`sets isAnswerable to ${expected} for an embed with isCompletionRequired ${isCompletionRequired}`, async function () {
        // given
        const element = { id: 'element-id', type: 'embed', isCompletionRequired };
        const module = buildModuleWithComponents([{ type: 'element', element }]);

        // when
        const enrichedModule = await enrichModuleContent(module, { pixAssetsRepository });

        // then
        expect(getFirstElement(enrichedModule).isAnswerable).to.equal(expected);
      });
    });

    it('enriches elements inside a stepper', async function () {
      // given
      const stepper = {
        type: 'stepper',
        instruction: '',
        steps: [{ elements: [{ id: 'qcu-id', type: 'qcu' }] }, { elements: [{ id: 'text-id', type: 'text' }] }],
      };
      const module = buildModuleWithComponents([stepper]);

      // when
      const enrichedModule = await enrichModuleContent(module, { pixAssetsRepository });

      // then
      expect(enrichedModule.sections[0].grains[0].components[0]).to.deep.equal({
        type: 'stepper',
        instruction: '',
        steps: [
          { elements: [{ id: 'qcu-id', type: 'qcu', isAnswerable: true }] },
          { elements: [{ id: 'text-id', type: 'text', isAnswerable: false }] },
        ],
      });
    });

    it('keeps components with an unknown type untouched', async function () {
      // given
      const unknownComponent = { type: 'unknown-component-type', data: 'whatever' };
      const module = buildModuleWithComponents([unknownComponent]);

      // when
      const enrichedModule = await enrichModuleContent(module, { pixAssetsRepository });

      // then
      expect(enrichedModule.sections[0].grains[0].components).to.deep.equal([unknownComponent]);
    });
  });

  describe('images metadata', function () {
    const imageUrl = 'https://assets.pix.org/modules/image.svg';
    const assetInfos = { width: 100, height: 50, contentType: 'image/svg+xml' };

    it('adds infos to an image element', async function () {
      // given
      pixAssetsRepository.getAssetInfos.withArgs(imageUrl).resolves(assetInfos);
      const element = { id: 'image-id', type: 'image', url: imageUrl, alt: '', maxWidth: 0 };
      const module = buildModuleWithComponents([{ type: 'element', element }]);

      // when
      const enrichedModule = await enrichModuleContent(module, { pixAssetsRepository });

      // then
      expect(getFirstElement(enrichedModule)).to.deep.equal({ ...element, isAnswerable: false, infos: assetInfos });
    });

    it('adds empty infos to an image element when metadata cannot be fetched', async function () {
      // given
      pixAssetsRepository.getAssetInfos.withArgs(imageUrl).rejects(new Error('404'));
      const element = { id: 'image-id', type: 'image', url: imageUrl };
      const module = buildModuleWithComponents([{ type: 'element', element }]);

      // when
      const enrichedModule = await enrichModuleContent(module, { pixAssetsRepository });

      // then
      expect(getFirstElement(enrichedModule).infos).to.deep.equal({});
    });

    it('adds information to flashcards images and removes images without url', async function () {
      // given
      pixAssetsRepository.getAssetInfos.withArgs(imageUrl).resolves(assetInfos);
      const element = {
        id: 'flashcards-id',
        type: 'flashcards',
        title: 'Flashcards',
        introImage: { url: imageUrl },
        cards: [
          {
            id: 'card-id',
            recto: { text: 'recto', image: { url: imageUrl } },
            verso: { text: 'verso', image: { url: '' } },
          },
        ],
      };
      const module = buildModuleWithComponents([{ type: 'element', element }]);

      // when
      const enrichedModule = await enrichModuleContent(module, { pixAssetsRepository });

      // then
      expect(getFirstElement(enrichedModule)).to.deep.equal({
        id: 'flashcards-id',
        type: 'flashcards',
        title: 'Flashcards',
        isAnswerable: true,
        introImage: { url: imageUrl, information: assetInfos },
        cards: [
          {
            id: 'card-id',
            recto: { text: 'recto', image: { url: imageUrl, information: assetInfos } },
            verso: { text: 'verso' },
          },
        ],
      });
    });

    it('keeps flashcards cards without recto or verso', async function () {
      // given
      const element = { id: 'flashcards-id', type: 'flashcards', cards: [{ id: 'card-id' }] };
      const module = buildModuleWithComponents([{ type: 'element', element }]);

      // when
      const enrichedModule = await enrichModuleContent(module, { pixAssetsRepository });

      // then
      const [card] = getFirstElement(enrichedModule).cards;
      expect(card.id).to.equal('card-id');
      expect(card.recto).to.be.undefined;
      expect(card.verso).to.be.undefined;
    });

    it('removes flashcards intro image without url', async function () {
      // given
      const element = { id: 'flashcards-id', type: 'flashcards', introImage: { url: '' }, cards: [] };
      const module = buildModuleWithComponents([{ type: 'element', element }]);

      // when
      const enrichedModule = await enrichModuleContent(module, { pixAssetsRepository });

      // then
      expect(getFirstElement(enrichedModule).introImage).to.be.undefined;
    });

    it('adds information to qab cards images', async function () {
      // given
      pixAssetsRepository.getAssetInfos.withArgs(imageUrl).resolves(assetInfos);
      const element = {
        id: 'qab-id',
        type: 'qab',
        cards: [
          { id: 'card-with-image', image: { url: imageUrl, altText: 'alt' }, solution: 'A' },
          { id: 'card-without-image', image: { url: '', altText: '' }, solution: 'B' },
        ],
      };
      const module = buildModuleWithComponents([{ type: 'element', element }]);

      // when
      const enrichedModule = await enrichModuleContent(module, { pixAssetsRepository });

      // then
      expect(getFirstElement(enrichedModule).cards).to.deep.equal([
        { id: 'card-with-image', image: { url: imageUrl, altText: 'alt', information: assetInfos }, solution: 'A' },
        { id: 'card-without-image', image: { url: '', altText: '', information: {} }, solution: 'B' },
      ]);
    });
  });
});
