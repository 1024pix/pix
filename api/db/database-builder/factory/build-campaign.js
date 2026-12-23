import { CampaignTypes } from '../../../src/prescription/shared/domain/constants.ts';
import { Assessment } from '../../../src/shared/domain/models/Assessment.js';
import { databaseBuffer } from '../database-buffer.ts';
import { buildOrganization } from './build-organization.js';
import { buildTargetProfile } from './build-target-profile.js';
import { buildUser } from './build-user.js';

export function buildCampaign({
  id = databaseBuffer.getNextId(),
  name = 'Name',
  code = defaultCode(id),
  title = 'Title',
  idPixLabel,
  externalIdHelpImageUrl = null,
  alternativeTextToExternalIdHelpImage = null,
  customLandingPageText = 'Some landing page text ',
  isForAbsoluteNovice = false,
  archivedAt = null,
  archivedBy = null,
  deletedAt = null,
  deletedBy = null,
  type = CampaignTypes.ASSESSMENT,
  createdAt = new Date('2020-01-01'),
  organizationId = defaultOrganizationId(),
  creatorId = defaultCreatorId(),
  ownerId = defaultOwnerId(),
  assessmentMethod = defaultAssessmentMethod(type),
  targetProfileId = defaultTargetProfileId(type, assessmentMethod),
  customResultPageText = null,
  customResultPageButtonText = null,
  customResultPageButtonUrl = null,
  multipleSendings = false,
} = {}) {
  const values = {
    id,
    name,
    code,
    title,
    createdAt,
    idPixLabel,
    externalIdHelpImageUrl,
    alternativeTextToExternalIdHelpImage,
    customLandingPageText,
    archivedAt,
    archivedBy,
    deletedAt,
    deletedBy,
    type,
    isForAbsoluteNovice,
    organizationId,
    creatorId,
    ownerId,
    targetProfileId,
    customResultPageText,
    customResultPageButtonText,
    customResultPageButtonUrl,
    multipleSendings,
    assessmentMethod,
  };
  return databaseBuffer.pushInsertable({
    tableName: 'campaigns',
    values,
  });
}

/** @param {number} id */
function defaultCode(id) {
  return String(id);
}

/** @param {string} type */
function defaultAssessmentMethod(type) {
  return type === CampaignTypes.ASSESSMENT ? Assessment.methods.SMART_RANDOM : undefined;
}

/**
 *
 * @param {string} type
 * @param {string | undefined} assessmentMethod
 */
function defaultTargetProfileId(type, assessmentMethod) {
  if (
    type === CampaignTypes.ASSESSMENT &&
    (!assessmentMethod || assessmentMethod === Assessment.methods.SMART_RANDOM)
  ) {
    return buildTargetProfile().id;
  }
  return undefined;
}

function defaultOrganizationId() {
  return buildOrganization().id;
}

function defaultCreatorId() {
  return buildUser({ firstName: 'campaignCreator' }).id;
}

function defaultOwnerId() {
  return buildUser({ firstName: 'campaignOwner' }).id;
}
