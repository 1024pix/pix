import Model, { attr, belongsTo } from '@warp-drive/legacy/model';

export default class Challenge extends Model {
  // attributes
  @attr('array') attachments;
  @attr('array') locales;
  @attr('string') embedUrl;
  @attr('string') embedTitle;
  @attr('string') embedHeight;
  @attr('string') format;
  @attr('string') illustrationAlt;
  @attr('string') illustrationUrl;
  @attr('string') instruction;
  @attr('string') alternativeInstruction;
  @attr('string') proposals;
  @attr('number') timer;
  @attr('string') type;
  @attr('boolean') autoReply;
  @attr('boolean') focused;
  @attr('boolean') shuffled;

  // includes
  @belongsTo('answer', { async: false, inverse: 'challenge' }) answer;

  // methods
  get hasValidEmbedDocument() {
    const embedUrl = this.embedUrl;
    return !!embedUrl && !!this.embedTitle && !!this.embedHeight && embedUrl.toLowerCase().indexOf('https://') === 0; // fixes bug on IE: startsWith in not supported (PR #242)
  }

  get hasSingleAttachment() {
    return this.attachments?.length === 1;
  }
  get hasMultipleAttachments() {
    return this.attachments?.length > 1;
  }
  get hasAttachment() {
    return this.attachments?.length > 0;
  }
  get hasTimer() {
    return this.timer !== null && this.timer !== undefined;
  }
}
