import { ModuleDoesNotExistError } from '../errors.js';

const linkWithSlugRegexp = /\/modules\/([a-z0-9-]*)/;
const linkWithShortIdRegexp = /\/modules\/([a-z0-9]{8})\/([a-z0-9-]*)/;

const getModuleByLink = async function ({ link, moduleMetadataRepository }) {
  if (linkWithShortIdRegexp.test(link)) {
    return await _getModuleByLinkWithShortId({ link, moduleMetadataRepository });
  }

  return await _getModuleByLinkWithSlug({ link, moduleMetadataRepository });
};

/**
 * The modules of several links, by link. Each distinct link is resolved once, through the same
 * cached lookup as a single link. A link that matches no module is absent from the result.
 *
 * @param {string[]} links
 * @param {object} moduleMetadataRepository
 * @returns {Promise<Map<string, object>>} the module metadata by link
 */
const getModulesByLinks = async function (links, moduleMetadataRepository) {
  const distinctLinks = [...new Set(links)];
  const modules = await Promise.all(
    distinctLinks.map((link) => getModuleByLink({ link, moduleMetadataRepository }).catch(() => undefined)),
  );
  return new Map(distinctLinks.flatMap((link, index) => (modules[index] ? [[link, modules[index]]] : [])));
};

export default { getModuleByLink, getModulesByLinks };

async function _getModuleByLinkWithSlug({ link, moduleMetadataRepository }) {
  const result = linkWithSlugRegexp.exec(link);

  if (!result) {
    throw new ModuleDoesNotExistError(`No module found for link: ${link}`);
  }
  const slug = result[1];

  try {
    return await moduleMetadataRepository.getBySlug({ slug });
  } catch {
    throw new ModuleDoesNotExistError(`No module found for link: ${link}`);
  }
}

async function _getModuleByLinkWithShortId({ link, moduleMetadataRepository }) {
  const result = linkWithShortIdRegexp.exec(link);
  const shortId = result[1];

  try {
    return await moduleMetadataRepository.getByShortId({ shortId: shortId });
  } catch {
    throw new ModuleDoesNotExistError(`No module found for link: ${link}`);
  }
}
