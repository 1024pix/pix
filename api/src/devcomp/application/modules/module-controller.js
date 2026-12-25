import { usecases } from '../../domain/usecases/index.js';

const getByShortId = async function (request, h, { moduleSerializer }) {
  const { shortId } = request.params;
  const redirectionUrl = request.query.redirectionUrl;
  const module = await usecases.getModuleByShortId({ shortId, redirectionUrl });

  return moduleSerializer.serialize(module);
};

const modulesController = { getByShortId };

export { modulesController };
