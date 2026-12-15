import { PlacesLotExtendsPlacesContractEnd } from '../../errors.js';
import { OrganizationPlacesLotForManagement } from '../models/OrganizationPlacesLotForManagement.js';
import { PlacesContract } from '../models/PlacesContract.js';

const createOrganizationPlacesLot = async function ({
  organizationPlacesLotData,
  organizationId,
  createdBy,
  organizationPlacesLotRepository,
  organizationRepository,
}) {
  await organizationRepository.get(organizationId);

  const placesLots = await organizationPlacesLotRepository.findAllByOrganizationIds({
    organizationIds: [organizationId],
  });
  const placesContract = new PlacesContract(placesLots);

  if (placesContract.endsBefore(organizationPlacesLotData.expirationDate)) {
    throw new PlacesLotExtendsPlacesContractEnd({
      meta: { organizationId, placesContractEndDate: placesContract.maxExpirationDate },
    });
  }

  const organizationPlacesLot = new OrganizationPlacesLotForManagement({
    ...organizationPlacesLotData,
    organizationId,
    createdBy,
  });

  const id = await organizationPlacesLotRepository.create(organizationPlacesLot);
  return await organizationPlacesLotRepository.get(id);
};

export { createOrganizationPlacesLot };
