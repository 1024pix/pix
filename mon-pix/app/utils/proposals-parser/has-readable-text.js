const HTML_TAGS_AND_ENTITIES = /<[^>]*>|&#?\w+;/g;
const LETTER_OR_NUMBER = /[\p{L}\p{N}]/u;

/** Whether a text can name a field: line breaks and punctuation alone cannot. */
export default function hasReadableText(text) {
  return LETTER_OR_NUMBER.test((text ?? '').replace(HTML_TAGS_AND_ENTITIES, ''));
}
