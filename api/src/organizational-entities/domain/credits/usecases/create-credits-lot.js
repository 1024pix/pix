import { CreditsLotStartsBeforePlacesContractEnd, OrganizationNotFound } from '../../errors.js';
import { PlacesContract } from '../../organization-places/models/PlacesContract.js';
import { CreditsLotToCreate } from '../models/CreditsLotToCreate.js';

const createCreditsLot = async function ({
  organizationId,
  creditsLot,
  creditsLotRepository,
  organizationPlacesLotRepository,
  structureRepository,
}) {
  const structure = await structureRepository.findByOrganizationId({ organizationId });

  if (!structure) {
    throw new OrganizationNotFound({ meta: { organizationId } });
  }

  const placesLots = await organizationPlacesLotRepository.findAllByOrganizationIds({
    organizationIds: [organizationId],
  });
  const placesContract = new PlacesContract(placesLots);

  if (placesContract.isRunningOn(creditsLot.activationDate)) {
    throw new CreditsLotStartsBeforePlacesContractEnd({
      meta: { organizationId, placesContractEndDate: placesContract.maxExpirationDate },
    });
  }

  const creditsLotToCreate = new CreditsLotToCreate({ ...creditsLot, structureId: structure.id });

  return creditsLotRepository.create(creditsLotToCreate);
};

export { createCreditsLot };
