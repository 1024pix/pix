import { highlightGlossaryWords } from '../services/glossary-highlighter.js';

async function getModuleByShortId({ shortId, moduleRepository }) {
  const module = await moduleRepository.getByShortId({ shortId });
  return highlightGlossaryWords(module);
}

export { getModuleByShortId };
