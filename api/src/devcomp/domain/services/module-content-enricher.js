import { logger } from '../../../shared/infrastructure/utils/logger.js';
import { Module } from '../models/module/Module.js';

const ANSWERABLE_ELEMENT_TYPES = new Set([
  'flashcards',
  'qab',
  'qcm',
  'qcm-declarative',
  'qcu',
  'qcu-declarative',
  'qcu-discovery',
  'qrocm',
]);

/**
 * Adds to the module content what Pix App needs to display it:
 * - `isAnswerable` on every element,
 * - image metadata fetched from Pix Assets,
 * - flashcards images without url are removed.
 */
export async function enrichModuleContent(module, { pixAssetsRepository }) {
  const getAssetInfos = _getAssetInfosOrEmpty(pixAssetsRepository);

  const sections = await _mapAsync(module.sections, async (section) => ({
    ...section,
    grains: await _mapAsync(section.grains, async (grain) => ({
      ...grain,
      components: await _mapAsync(grain.components, (component) => _enrichComponent(component, getAssetInfos)),
    })),
  }));

  return new Module({ ...module, sections });
}

async function _enrichComponent(component, getAssetInfos) {
  switch (component.type) {
    case 'element':
      return { ...component, element: await _enrichElement(component.element, getAssetInfos) };
    case 'stepper':
      return {
        ...component,
        steps: await _mapAsync(component.steps, async (step) => ({
          ...step,
          elements: await _mapAsync(step.elements, (element) => _enrichElement(element, getAssetInfos)),
        })),
      };
    default:
      return component;
  }
}

async function _enrichElement(element, getAssetInfos) {
  const enrichedElement = { ...element, isAnswerable: _isAnswerable(element) };

  switch (element.type) {
    case 'image':
      return { ...enrichedElement, infos: await getAssetInfos(element.url) };
    case 'flashcards':
      return {
        ...enrichedElement,
        introImage: await _enrichImage(element.introImage, getAssetInfos),
        cards: await _mapAsync(element.cards, async (card) => ({
          ...card,
          recto: await _enrichFlashcardSide(card.recto, getAssetInfos),
          verso: await _enrichFlashcardSide(card.verso, getAssetInfos),
        })),
      };
    case 'qab':
      return {
        ...enrichedElement,
        cards: await _mapAsync(element.cards, async (card) => ({
          ...card,
          image: { ...card.image, information: card.image?.url ? await getAssetInfos(card.image.url) : {} },
        })),
      };
    default:
      return enrichedElement;
  }
}

function _isAnswerable(element) {
  if (element.type === 'embed') {
    return Boolean(element.isCompletionRequired);
  }
  return ANSWERABLE_ELEMENT_TYPES.has(element.type);
}

async function _enrichImage(image, getAssetInfos) {
  if (!image?.url) {
    return undefined;
  }
  return { ...image, information: await getAssetInfos(image.url) };
}

async function _enrichFlashcardSide(side, getAssetInfos) {
  if (!side) {
    return side;
  }
  const { image, ...sideWithoutImage } = side;
  const enrichedImage = await _enrichImage(image, getAssetInfos);
  return enrichedImage ? { ...sideWithoutImage, image: enrichedImage } : sideWithoutImage;
}

function _getAssetInfosOrEmpty(pixAssetsRepository) {
  return async (url) => {
    try {
      return await pixAssetsRepository.getAssetInfos(url);
    } catch (error) {
      logger.debug(`Error when getting assets metadata with url ${url}: ${error}`);
      return {};
    }
  };
}

function _mapAsync(items = [], callback) {
  return Promise.all(items.map(callback));
}
