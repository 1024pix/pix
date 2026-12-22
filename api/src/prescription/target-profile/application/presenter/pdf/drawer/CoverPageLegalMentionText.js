import * as ColorManager from '../manager/color-manager.js';
import { FontManager } from '../manager/font-manager.js';
import { PositionManager } from '../manager/position-manager.js';
import { Text } from './Text.js';

const textByLang = {
  en: 'This is a working document, updated regularly. Its distribution is restricted and its use limited to Pix Orga members in the context of the implementation of the support of their users.',
  fr: "Ceci est un document de travail. Il évolue régulièrement. Sa diffusion est restreinte et son usage limité aux utilisateurs de Pix Orga dans le cadre de la mise en oeuvre de l'accompagnement de leurs publics.",
  nl: 'Dit is een werkdocument. Het wordt regelmatig bijgewerkt. De verspreiding ervan is beperkt en het gebruik ervan is voorbehouden aan gebruikers van Pix Orga in het kader van de begeleiding van hun publiek.',
  de: 'Dies ist ein Arbeitsdokument. Es wird regelmäßig aktualisiert. Seine Verbreitung ist eingeschränkt und seine Nutzung ist den Nutzern von Pix Orga im Rahmen der Begleitung ihrer Zielgruppen vorbehalten.',
  es: 'Este es un documento de trabajo. Se actualiza periódicamente. Su difusión está restringida y su uso se limita a los usuarios de Pix Orga en el marco del acompañamiento de sus públicos.',
  it: 'Questo è un documento di lavoro. Viene aggiornato regolarmente. La sua diffusione è limitata e il suo utilizzo è riservato agli utenti di Pix Orga nel quadro dell’accompagnamento del loro pubblico.',
};
class CoverPageLegaLMentionText extends Text {
  constructor({ language }) {
    const text = textByLang[language];
    super({
      text,
      positionX: PositionManager.coverPageLegalMentionHorizontalStart,
      positionY: PositionManager.coverPageLegalMentionVerticalStart,
      fontSize: FontManager.coverPageLegalMentionHeight,
      font: FontManager.coverPageLegalMentionFont,
      fontColor: ColorManager.coverPageLegalMentionColor,
      maxWidth: PositionManager.coverPageLegalMentionWidth,
    });
  }
}

export { CoverPageLegaLMentionText };
