import { usecases } from '../../domain/usecases/index.js';
import { organizationCreditsLotSerializer } from '../../infrastructure/credits/serializers/jsonapi/organization-credits-lot-serializer.js';

const findOrganizationCreditsLotsWithConsumptions = async function (
  request,
  h,
  dependencies = { organizationCreditsLotSerializer },
) {
  const organizationId = request.params.id;

  const creditsLots = await usecases.findOrganizationCreditsLotsWithConsumptions({ organizationId });

  return dependencies.organizationCreditsLotSerializer.serialize(creditsLots);
};

const organizationCreditsLotController = { findOrganizationCreditsLotsWithConsumptions };

export { organizationCreditsLotController };
