import { ConflictError, NotFoundError, UnprocessableEntityError } from '../../shared/application/errors/http-errors.js';
import {
  AdministrationTeamNotFound,
  ArchiveCertificationCentersInBatchError,
  ArchiveOrganizationError,
  ArchiveOrganizationsInBatchError,
  CountryNotFoundError,
  CreditsLotStartsBeforePlacesContractEnd,
  DpoEmailInvalid,
  FeatureNotFound,
  FeatureParamsNotProcessable,
  NetworkAlreadyExistError,
  NoCreditAvailableError,
  OrganizationBatchCreationError,
  OrganizationBatchUpdateError,
  OrganizationLearnerTypeNotFound,
  OrganizationNotFound,
  ParentOrganizationNotInNetworkError,
  PlacesAndCreditsAreExclusive,
  PlacesLotExtendsPlacesContractEnd,
  StructureCategoryNotFound,
  StructureNotFoundError,
  TagNotFoundError,
  UnableToAttachCertificationCenterToOrganization,
  UnableToAttachChildOrganizationToParentOrganizationError,
  UnableToDetachParentOrganizationFromChildOrganization,
} from '../domain/errors.js';

const organizationalEntitiesDomainErrorMappingConfiguration = [
  {
    name: UnableToAttachChildOrganizationToParentOrganizationError.name,
    httpErrorFn: (error) => new ConflictError(error.message, error.code, error.meta),
  },
  {
    name: UnableToDetachParentOrganizationFromChildOrganization.name,
    httpErrorFn: (error) => new UnprocessableEntityError(error.message, error.code, error.meta),
  },
  {
    name: OrganizationNotFound.name,
    httpErrorFn: (error) => new UnprocessableEntityError(error.message, error.code, error.meta),
  },
  {
    name: OrganizationLearnerTypeNotFound.name,
    httpErrorFn: (error) => new UnprocessableEntityError(error.message, error.code, error.meta),
  },
  {
    name: TagNotFoundError.name,
    httpErrorFn: (error) => new NotFoundError(error.message, error.code, error.meta),
  },
  {
    name: FeatureNotFound.name,
    httpErrorFn: (error) => new UnprocessableEntityError(error.message, error.code, error.meta),
  },
  {
    name: FeatureParamsNotProcessable.name,
    httpErrorFn: (error) => new UnprocessableEntityError(error.message, error.code, error.meta),
  },
  {
    name: DpoEmailInvalid.name,
    httpErrorFn: (error) => new UnprocessableEntityError(error.message, error.code, error.meta),
  },
  {
    name: OrganizationBatchUpdateError.name,
    httpErrorFn: (error) => new UnprocessableEntityError(error.message, error.code, error.meta),
  },
  {
    name: ArchiveCertificationCentersInBatchError.name,
    httpErrorFn: (error) => new UnprocessableEntityError(error.message, error.code, error.meta),
  },
  {
    name: ArchiveOrganizationsInBatchError.name,
    httpErrorFn: (error) => new UnprocessableEntityError(error.message, error.code, error.meta),
  },
  {
    name: AdministrationTeamNotFound.name,
    httpErrorFn: (error) => new UnprocessableEntityError(error.message, error.code, error.meta),
  },
  {
    name: NetworkAlreadyExistError.name,
    httpErrorFn: (error) => new ConflictError(error.message, error.code, error.meta),
  },
  {
    name: ParentOrganizationNotInNetworkError.name,
    httpErrorFn: (error) => new UnprocessableEntityError(error.message, error.code, error.meta),
  },
  {
    name: CountryNotFoundError.name,
    httpErrorFn: (error) => new NotFoundError(error.message, error.code, error.meta),
  },
  {
    name: StructureCategoryNotFound.name,
    httpErrorFn: (error) => new UnprocessableEntityError(error.message, error.code, error.meta),
  },
  {
    name: StructureNotFoundError.name,
    httpErrorFn: (error) => new UnprocessableEntityError(error.message, error.code, error.meta),
  },
  {
    name: ArchiveOrganizationError.name,
    httpErrorFn: (error) => new UnprocessableEntityError(error.message, error.code, error.meta),
  },
  {
    name: UnableToAttachCertificationCenterToOrganization.name,
    httpErrorFn: (error) => new UnprocessableEntityError(error.message, error.code, error.meta),
  },
  {
    name: OrganizationBatchCreationError.name,
    httpErrorFn: (error) => new UnprocessableEntityError(error.message, error.code, error.meta),
  },
  {
    name: PlacesAndCreditsAreExclusive.name,
    httpErrorFn: (error) => new UnprocessableEntityError(error.message, error.code, error.meta),
  },
  {
    name: NoCreditAvailableError.name,
    httpErrorFn: (error) => new UnprocessableEntityError(error.message, error.code, error.meta),
  },
  {
    name: CreditsLotStartsBeforePlacesContractEnd.name,
    httpErrorFn: (error) => new UnprocessableEntityError(error.message, error.code, error.meta),
  },
  {
    name: PlacesLotExtendsPlacesContractEnd.name,
    httpErrorFn: (error) => new UnprocessableEntityError(error.message, error.code, error.meta),
  },
];

export { organizationalEntitiesDomainErrorMappingConfiguration };
