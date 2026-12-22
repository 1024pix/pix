import { config } from '../../../../config/config.js';
import { cryptoService } from '../../../shared/domain/services/crypto-service.js';
import { highlightGlossaryWords } from '../services/glossary-highlighter.js';

async function getModuleByShortId({ shortId, redirectionUrl, moduleRepository }) {
  const module = await moduleRepository.getByShortId({ shortId });
  const moduleWithHighlightedWords = highlightGlossaryWords(module);

  if (!redirectionUrl) {
    return moduleWithHighlightedWords;
  }

  if (cryptoService.isCrypted(redirectionUrl)) {
    try {
      const decryptedRedirectionUrl = await cryptoService.decrypt(redirectionUrl, config.module.secret);
      if (decryptedRedirectionUrl) {
        moduleWithHighlightedWords.setRedirectionUrl(decryptedRedirectionUrl);
      }
      return moduleWithHighlightedWords;
    } catch {
      return moduleWithHighlightedWords;
    }
  }

  if (!redirectionUrl.startsWith('/')) {
    return moduleWithHighlightedWords;
  }

  const base = new URL('https://base.url');
  const url = new URL(redirectionUrl, base);
  if (url.origin === base.origin) {
    moduleWithHighlightedWords.setRedirectionUrl(redirectionUrl);
  }

  return moduleWithHighlightedWords;
}

export { getModuleByShortId };
