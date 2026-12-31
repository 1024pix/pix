import hasReadableText from './proposals-parser/has-readable-text';

const ARIA_LABEL_DELIMITATOR = '#';

/**
 * Give an accessible name to the fields of a QROCM.
 *
 * A field which is only numbered ("Réponse 2") also takes the visible text just before it as its name:
 * `block.precedingText` holds this text, and `block.labelledBy` the ids of the text and of the field.
 */
export default function nameProposalFields(blocks, intl) {
  blocks.forEach((block, index) => {
    if (!block.input || !block.ariaLabel) return;

    if (!block.autoAriaLabel) {
      block.ariaLabel = block.ariaLabel.split(ARIA_LABEL_DELIMITATOR)[0];
      return;
    }

    block.ariaLabel = intl.t('pages.challenge.answer-input.numbered-label', { number: block.ariaLabel });

    const previousBlock = blocks[index - 1];
    if (previousBlock?.type === 'text' && hasReadableText(previousBlock.text)) {
      previousBlock.textId = `${block.input}-text`;
      block.precedingText = previousBlock.text;
      block.labelledBy = `${previousBlock.textId} ${block.input}`;
    }
  });

  return blocks;
}
