import { config } from '../../../../config/config.js';
import { cryptoService } from '../../../shared/domain/services/crypto-service.js';
import { highlightGlossaryWords } from '../services/glossary-highlighter.js';

async function getModuleByShortId({ shortId, redirectionUrl, moduleRepository }) {
  const module = await moduleRepository.getByShortId({ shortId });
  const moduleWithHighlightedWords = highlightGlossaryWords(module);

  // TODO adjust for urls that are not necessarily encrypted
  const encryptedRedirectionUrl = redirectionUrl;
  if (encryptedRedirectionUrl) {
    try {
      const redirectionUrl = await cryptoService.decrypt(encryptedRedirectionUrl, config.module.secret);
      if (redirectionUrl) {
        moduleWithHighlightedWords.setRedirectionUrl(redirectionUrl);
      }
    } catch {
      return moduleWithHighlightedWords;
    }
  }
  return moduleWithHighlightedWords;
}

export { getModuleByShortId };
