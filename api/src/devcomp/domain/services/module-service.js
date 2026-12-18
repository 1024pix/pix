import { ModuleDoesNotExistError } from '../errors.js';

const linkWithSlugRegexp = /\/modules\/([a-z0-9-]*)/;
const linkWithShortIdRegexp = /\/modules\/([a-z0-9]{8})\/([a-z0-9-]*)/;

const getModuleByLink = async function ({ link, moduleMetadataRepository }) {
  if (linkWithShortIdRegexp.test(link)) {
    return await _getModuleByLinkWithShortId({ link, moduleMetadataRepository });
  }

  return await _getModuleByLinkWithSlug({ link, moduleMetadataRepository });
};

const getModulesByLinks = async function ({ links, moduleMetadataRepository }) {
  const shortIds = [];
  const slugs = [];
  const linksByShortIds = new Map();
  const linksBySlugs = new Map();

  for (const link of links) {
    const pathWithShortId = linkWithShortIdRegexp.exec(link);
    const pathWithSlug = linkWithSlugRegexp.exec(link);

    if (pathWithShortId) {
      const shortId = pathWithShortId[1];
      shortIds.push(shortId);
      linksByShortIds.set(shortId, [...(linksByShortIds.get(shortId) ?? []), link]);
    } else if (pathWithSlug) {
      const slug = pathWithSlug[1];
      slugs.push(slug);
      linksBySlugs.set(slug, [...(linksBySlugs.get(slug) ?? []), link]);
    }
  }

  const modulesWithShortIds = shortIds.length > 0 ? await moduleMetadataRepository.findAllByShortIds({ shortIds }) : [];
  const modulesWithShortIdsByLinks = modulesWithShortIds.flatMap((module) => {
    return linksByShortIds.get(module.shortId).map((link) => ({ link, module }));
  });

  const modulesWithSlugs = slugs.length > 0 ? await moduleMetadataRepository.findAllBySlugs({ slugs }) : [];
  const modulesWithSlugsByLinks = modulesWithSlugs.flatMap((module) => {
    return linksBySlugs.get(module.slug).map((link) => ({ link, module }));
  });

  return [...modulesWithShortIdsByLinks, ...modulesWithSlugsByLinks];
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
