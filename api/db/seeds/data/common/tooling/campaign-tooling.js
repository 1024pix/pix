import dayjs from 'dayjs';
import _ from 'lodash';

import {
  CampaignExternalIdTypes,
  CampaignParticipationStatuses,
} from '../../../../../src/prescription/shared/domain/constants.ts';
import { KnowledgeElementCollection } from '../../../../../src/prescription/shared/domain/models/KnowledgeElementCollection.js';
import { stageUsecases } from '../../../../../src/prescription/stages/domain/usecases/index.js';
import { Assessment } from '../../../../../src/shared/domain/models/Assessment.js';
import { KnowledgeElement } from '../../../../../src/shared/domain/models/KnowledgeElement.js';
import { getPlacementProfile } from '../../../../../src/shared/domain/services/placement-profile-service.js';
import { FEATURE_CAMPAIGN_EXTERNAL_ID, FEATURE_CAMPAIGN_RECOMMENDATION_ENGINE_ID } from '../constants.js';
import * as generic from './generic.js';
import * as learningContent from './learning-content.js';
import { acceptPixAppTermsOfService } from './legal-documents.js';
import * as profileTooling from './profile-tooling.js';

export { createAssessmentCampaign, createProfilesCollectionCampaign };

/**
 * Fonction générique pour créer une campagne d'évaluation selon une configuration donnée.
 * Retourne l'ID de la campagne.
 *
 * @param {DatabaseBuilder} databaseBuilder
 * @param {number} campaignId
 * @param {string} name
 * @param {string} code
 * @param {string} title
 * @param {string} externalIdLabel
 * @param {string} externalIdLabelType
 * @param {string} externalIdHelpImageUrl
 * @param {string} alternativeTextToExternalIdHelpImage
 * @param {string} customLandingPageText
 * @param {boolean} isForAbsoluteNovice
 * @param {Date} archivedAt
 * @param {number} archivedBy
 * @param {Date} createdAt
 * @param {number} organizationId
 * @param {number} creatorId
 * @param {number} ownerId
 * @param {number} targetProfileId
 * @param {string} customResultPageText
 * @param {string} customResultPageButtonText
 * @param {string} customResultPageButtonUrl
 * @param {boolean} multipleSendings
 * @param {string} assessmentMethod
 * @param {number[]} highlightedTrainingIds
 * @param configCampaign
 * {
 *  participantCount: number,
 *  completionDistribution: {
 *    started: number,
 *    shared: number,
 *    shared_one_validated_skill: number,
 *    shared_perfect: number,
 *  },
 *  recommendedTrainingsIds: number[]
 * }
 * @returns {Promise<{campaignId: number}>}
 */

async function createAssessmentCampaign({
  databaseBuilder,
  campaignId,
  name,
  code,
  title,
  externalIdLabel,
  externalIdLabelType,
  externalIdHelpImageUrl,
  alternativeTextToExternalIdHelpImage,
  customLandingPageText,
  isForAbsoluteNovice,
  archivedAt,
  archivedBy,
  createdAt,
  organizationId,
  creatorId,
  ownerId,
  targetProfileId,
  customResultPageText,
  customResultPageButtonText,
  customResultPageButtonUrl,
  multipleSendings,
  assessmentMethod,
  configCampaign,
  recommendationEngine,
  highlightedTrainingIds,
}) {
  const { realCampaignId, realOrganizationId, realCreatedAt } = _buildCampaign({
    databaseBuilder,
    campaignId,
    name,
    code,
    title,
    externalIdLabel,
    externalIdLabelType,
    externalIdHelpImageUrl,
    alternativeTextToExternalIdHelpImage,
    customLandingPageText,
    isForAbsoluteNovice,
    archivedAt,
    archivedBy,
    type: 'ASSESSMENT',
    createdAt,
    organizationId,
    creatorId,
    ownerId,
    targetProfileId,
    customResultPageText,
    customResultPageButtonText,
    customResultPageButtonUrl,
    multipleSendings,
    assessmentMethod,
    recommendationEngine,
    highlightedTrainingIds,
  });

  const campaignSkills = await _buildCampaignSkills({
    databaseBuilder,
    campaignId: realCampaignId,
    targetProfileId,
  });

  const createdAssessments = [];

  if (configCampaign) {
    if (configCampaign.anonymousParticipation) {
      _createAnonymousParticipation(databaseBuilder, realOrganizationId, realCampaignId, realCreatedAt);
    }

    const completionDistribution = [
      ...Array(configCampaign.completionDistribution?.started || 0).fill('STARTED'),
      ...Array(configCampaign.completionDistribution?.shared || 0).fill('SHARED'),
      ...Array(configCampaign.completionDistribution?.shared_one_validated_skill || 0).fill(
        'SHARED_ONE_VALIDATED_SKILL',
      ),
      ...Array(configCampaign.completionDistribution?.shared_perfect || 0).fill('SHARED_PERFECT'),
    ];

    if (completionDistribution.length < configCampaign.participantCount)
      completionDistribution.push(
        ...Array(configCampaign.participantCount - completionDistribution.length).fill('SHARED'),
      );

    const userAndLearnerIds = await _createOrRetrieveUsersAndLearners(
      databaseBuilder,
      realOrganizationId,
      configCampaign.participantCount,
    );

    for (const { userId, organizationLearnerId } of userAndLearnerIds) {
      const createdDate = dayjs(realCreatedAt)
        .add(_.random(0, _numberOfDaysBetweenNowAndCreationDate(realCreatedAt)), 'days')
        .toDate();
      const sharedDate = dayjs(createdDate)
        .add(_.random(0, _numberOfDaysBetweenNowAndCreationDate(createdDate)), 'days')
        .toDate();

      const { status, answersAndKnowledgeElements, validatedSkillsCount, masteryRate, pixScore, buildBadgeIds } =
        await _getCompletionCampaignParticipationData(
          completionDistribution.shift(),
          campaignSkills,
          targetProfileId,
          databaseBuilder,
        );

      const isStarted = status === CampaignParticipationStatuses.STARTED;
      const isShared = status === CampaignParticipationStatuses.SHARED;
      const sharedAt = isShared ? sharedDate : null;

      const campaignParticipationId = databaseBuilder.factory.buildCampaignParticipation({
        campaignId: realCampaignId,
        userId,
        organizationLearnerId,
        sharedAt,
        createdAt: createdDate,
        validatedSkillsCount,
        masteryRate,
        pixScore,
        status,
        isImproved: false,
        isCertifiable: null,
      }).id;

      const assessment = databaseBuilder.factory.buildAssessment({
        userId,
        type: Assessment.types.CAMPAIGN,
        createdAt: createdDate,
        state: isStarted ? Assessment.states.STARTED : Assessment.states.COMPLETED,
        isImproving: false,
        lastQuestionDate: new Date(),
        lastQuestionState: isStarted ? null : Assessment.statesOfLastQuestion.ASKED,
        competenceId: null,
        campaignParticipationId,
      });

      createdAssessments.push(assessment);

      const assessmentId = assessment.id;

      const keDataForSnapshot = [];

      for (const { answerData, keData } of answersAndKnowledgeElements) {
        const answerId = databaseBuilder.factory.buildAnswer({
          assessmentId,
          answerData,
          createdAt: createdDate,
        }).id;

        keDataForSnapshot.push(
          databaseBuilder.factory.buildKnowledgeElement({
            assessmentId,
            answerId,
            userId,
            ...keData,
            createdAt: dayjs(sharedDate).subtract(1, 'day'),
          }),
        );
      }

      if (!isStarted && buildBadgeIds) {
        for (const badgeId of buildBadgeIds) {
          databaseBuilder.factory.buildBadgeAcquisition({
            badgeId,
            userId,
            campaignParticipationId,
          });
        }
      }

      if (isShared) {
        databaseBuilder.factory.buildKnowledgeElementSnapshot({
          snapshot: new KnowledgeElementCollection(keDataForSnapshot).toSnapshot(),
          campaignParticipationId,
        });

        if (configCampaign.recommendedTrainingsIds?.length > 0) {
          for (const trainingId of configCampaign.recommendedTrainingsIds) {
            databaseBuilder.factory.buildUserRecommendedTraining({
              userId,
              trainingId,
              campaignParticipationId,
              createdAt: sharedAt,
              updatedAt: sharedAt,
            });
          }
        }
      }
    }
  }

  await databaseBuilder.commit();

  // Create stage acquisitions for each participation
  for (const assessment of createdAssessments) {
    await stageUsecases.handleStageAcquisition({ assessment: new Assessment(assessment) });
  }

  return { campaignId: realCampaignId, targetProfileId };
}

function _numberOfDaysBetweenNowAndCreationDate(date) {
  return dayjs().diff(date, 'day');
}

/**
 * Fonction générique pour créer une campagne de collecte de profils selon une configuration donnée.
 * Retourne l'ID de la campagne.
 *
 * @param {DatabaseBuilder} databaseBuilder
 * @param {number} campaignId
 * @param {string} name
 * @param {string} code
 * @param {string} title
 * @param {string} externalIdLabel
 * @param {string} externalIdHelpImageUrl
 * @param {string} alternativeTextToExternalIdHelpImage
 * @param {string} customLandingPageText
 * @param {boolean} isForAbsoluteNovice
 * @param {Date} archivedAt
 * @param {number} archivedBy
 * @param {Date} createdAt
 * @param {number} organizationId
 * @param {number} creatorId
 * @param {number} ownerId
 * @param {string} customResultPageText
 * @param {string} customResultPageButtonText
 * @param {string} customResultPageButtonUrl
 * @param {boolean} multipleSendings
 * @param {string} assessmentMethod
 * @param configCampaign { participantCount: number, profileDistribution: { beginner: number, intermediate: number, advanced: number, perfect: number } }
 * @returns {Promise<{campaignId: number}>}
 */
async function createProfilesCollectionCampaign({
  databaseBuilder,
  campaignId,
  name,
  code,
  title,
  externalIdLabel,
  externalIdHelpImageUrl,
  alternativeTextToExternalIdHelpImage,
  customLandingPageText,
  isForAbsoluteNovice,
  archivedAt,
  archivedBy,
  createdAt,
  sharedAt = new Date(),
  organizationId,
  creatorId,
  ownerId,
  customResultPageText,
  customResultPageButtonText,
  customResultPageButtonUrl,
  multipleSendings,
  assessmentMethod,
  configCampaign,
}) {
  const { realCampaignId, realOrganizationId } = _buildCampaign({
    databaseBuilder,
    campaignId,
    name,
    code,
    title,
    externalIdLabel,
    externalIdHelpImageUrl,
    alternativeTextToExternalIdHelpImage,
    customLandingPageText,
    isForAbsoluteNovice,
    archivedAt,
    archivedBy,
    type: 'PROFILES_COLLECTION',
    createdAt,
    organizationId,
    creatorId,
    ownerId,
    targetProfileId: null,
    customResultPageText,
    customResultPageButtonText,
    customResultPageButtonUrl,
    multipleSendings,
    assessmentMethod,
  });

  if (configCampaign) {
    const userAndLearnerIds = await _createOrRetrieveUsersAndLearners(
      databaseBuilder,
      realOrganizationId,
      configCampaign.participantCount,
    );
    const profileDistribution = [
      ...Array(configCampaign.profileDistribution.blank || 0).fill('BLANK'),
      ...Array(configCampaign.profileDistribution.beginner || 0).fill('BEGINNER'),
      ...Array(configCampaign.profileDistribution.intermediate || 0).fill('INTERMEDIATE'),
      ...Array(configCampaign.profileDistribution.advanced || 0).fill('ADVANCED'),
      ...Array(configCampaign.profileDistribution.perfect || 0).fill('PERFECT'),
    ];
    if (profileDistribution.length < configCampaign.participantCount)
      profileDistribution.push(...Array(configCampaign.participantCount - profileDistribution.length).fill('BEGINNER'));

    for (const { userId, organizationLearnerId } of userAndLearnerIds) {
      const answersAndKnowledgeElementsForProfile = await _getProfile(profileDistribution.shift());

      const campaignParticipationId = databaseBuilder.factory.buildCampaignParticipation({
        campaignId: realCampaignId,
        userId,
        organizationLearnerId,
        sharedAt,
        masteryRate: null,
        pixScore: _.floor(_.sumBy(answersAndKnowledgeElementsForProfile, ({ keData }) => keData.earnedPix)),
        status: CampaignParticipationStatuses.SHARED,
        isImproved: false,
      }).id;
      const assessmentId = databaseBuilder.factory.buildAssessment({
        userId,
        type: Assessment.types.CAMPAIGN,
        state: Assessment.states.COMPLETED,
        isImproving: false,
        lastQuestionDate: new Date(),
        lastQuestionState: Assessment.statesOfLastQuestion.ASKED,
        competenceId: null,
        campaignParticipationId,
      }).id;
      const keDataForSnapshot = [];
      for (const { answerData, keData } of answersAndKnowledgeElementsForProfile) {
        const answerId = databaseBuilder.factory.buildAnswer({
          assessmentId,
          answerData,
        }).id;
        keDataForSnapshot.push(
          databaseBuilder.factory.buildKnowledgeElement({
            assessmentId,
            answerId,
            userId,
            ...keData,
            createdAt: dayjs().subtract(1, 'day'),
          }),
        );
      }
      databaseBuilder.factory.buildKnowledgeElementSnapshot({
        snapshot: new KnowledgeElementCollection(keDataForSnapshot).toSnapshot(),
        campaignParticipationId,
      });

      await databaseBuilder.commit();
      const placementProfile = await getPlacementProfile({ userId, limitDate: sharedAt });

      await databaseBuilder
        .knex('campaign-participations')
        .where('id', campaignParticipationId)
        .update('isCertifiable', placementProfile.isCertifiable());
    }
  }

  await databaseBuilder.commit();
  return { campaignId: realCampaignId };
}

async function _buildCampaignSkills({ databaseBuilder, campaignId, targetProfileId }) {
  const skills = [];
  const cappedTubes = await databaseBuilder
    .knex('target-profile_tubes')
    .select('tubeId', 'level')
    .where({ targetProfileId });

  for (const cappedTube of cappedTubes) {
    const skillsForTube = await learningContent.findActiveSkillsByTubeId(cappedTube.tubeId);
    const skillsCapped = skillsForTube.filter((skill) => skill.difficulty <= parseInt(cappedTube.level));
    skillsCapped.forEach((skill) => {
      skills.push(skill);
      databaseBuilder.factory.buildCampaignSkill({ campaignId, skillId: skill.id });
    });
  }

  return skills;
}

function _buildCampaign({
  databaseBuilder,
  campaignId,
  name,
  code,
  title,
  externalIdLabel,
  externalIdLabelType,
  externalIdHelpImageUrl,
  alternativeTextToExternalIdHelpImage,
  customLandingPageText,
  isForAbsoluteNovice,
  archivedAt,
  archivedBy,
  type,
  createdAt,
  organizationId,
  creatorId,
  ownerId,
  targetProfileId,
  customResultPageText,
  customResultPageButtonText,
  customResultPageButtonUrl,
  multipleSendings,
  assessmentMethod,
  recommendationEngine,
  highlightedTrainingIds,
}) {
  const {
    id: realCampaignId,
    organizationId: realOrganizationId,
    createdAt: realCreatedAt,
  } = databaseBuilder.factory.buildCampaign({
    id: campaignId,
    name,
    code,
    title,
    externalIdHelpImageUrl,
    alternativeTextToExternalIdHelpImage,
    customLandingPageText,
    externalIdLabel: null,
    isForAbsoluteNovice,
    archivedAt,
    archivedBy,
    type,
    createdAt,
    organizationId,
    creatorId,
    ownerId,
    targetProfileId,
    customResultPageText,
    customResultPageButtonText,
    customResultPageButtonUrl,
    multipleSendings,
    assessmentMethod,
  });
  if (externalIdLabel) {
    const type = Object.values(CampaignExternalIdTypes).includes(externalIdLabelType)
      ? externalIdLabelType
      : CampaignExternalIdTypes.STRING;
    databaseBuilder.factory.buildCampaignFeature({
      campaignId: realCampaignId,
      featureId: FEATURE_CAMPAIGN_EXTERNAL_ID,
      params: { type, label: externalIdLabel },
    });
  }
  if (recommendationEngine) {
    databaseBuilder.factory.buildCampaignFeature({
      campaignId: realCampaignId,
      featureId: FEATURE_CAMPAIGN_RECOMMENDATION_ENGINE_ID,
      params: highlightedTrainingIds ? { highlightedTrainingIds } : undefined,
    });
  }
  return { realCampaignId, realOrganizationId, realCreatedAt };
}

const emailIndexesByOrganizationId = new Map();

function _createAnonymousParticipation(databaseBuilder, organizationId, campaignId, createdAt) {
  const createdDate = dayjs(createdAt)
    .add(_.random(0, _numberOfDaysBetweenNowAndCreationDate(createdAt)), 'days')
    .toDate();

  const anonymousUserId = databaseBuilder.factory.buildUser({ lastName: '', firstName: '', isAnonymous: true }).id;
  const organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({
    firstName: ``,
    lastName: ``,
    sex: null,
    birthdate: null,
    birthCity: null,
    birthCityCode: null,
    birthCountryCode: null,
    birthProvinceCode: null,
    isDisabled: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    organizationId,
    userId: anonymousUserId,
  }).id;

  databaseBuilder.factory.buildCampaignParticipation({
    campaignId,
    userId: anonymousUserId,
    organizationLearnerId,
    sharedAt: null,
    createdAt: createdDate,
    validatedSkillsCount: 0,
    masteryRate: 0,
    pixScore: 0,
    status: CampaignParticipationStatuses.STARTED,
    isImproved: false,
    isCertifiable: null,
  });
}

async function _createOrRetrieveUsersAndLearners(databaseBuilder, organizationId, requiredParticipantCount) {
  const userAndLearnerIds = [];

  if (!emailIndexesByOrganizationId.has(organizationId)) {
    emailIndexesByOrganizationId.set(organizationId, 0);
  }

  let emailIndex = emailIndexesByOrganizationId.get(organizationId);

  const result = await databaseBuilder
    .knex('organizations')
    .select('type', 'isManagingStudents')
    .where({ id: organizationId })
    .first();
  const existingReconciliatedOrganizationLearnerIds = await databaseBuilder
    .knex('view-active-organization-learners')
    .select({
      organizationLearnerId: 'id',
      userId: 'userId',
    })
    .where({ organizationId })
    .whereNotNull('userId')
    .limit(requiredParticipantCount);
  userAndLearnerIds.push(...existingReconciliatedOrganizationLearnerIds);
  const learnersCountToCreate = requiredParticipantCount - userAndLearnerIds.length;
  const groups = ['1ere A', '2nde B', 'Terminale C'];
  const divisions = ['3eme A', '4eme A', '5eme A', '6eme A', '3eme B', '4eme B', '5eme B', '6eme B'];
  for (let i = 0; i < learnersCountToCreate; ++i) {
    let division = null,
      group = null,
      studentNumber = null,
      nationalStudentId = null;

    if (result.type === 'SCO' && result.isManagingStudents) {
      division = divisions[emailIndex + (i % divisions.length)];
      nationalStudentId = emailIndex + '_SCO';
    } else if (result.type === 'SUP' && result.isManagingStudents) {
      group = groups[emailIndex + (i % groups.length)];
      studentNumber = emailIndex + '_SUP';
    }

    const userId = databaseBuilder.factory.buildUser.withRawPassword({
      firstName: `first-name${emailIndex}`,
      lastName: `last-name${emailIndex}`,
      email: `learneremail${organizationId}_${emailIndex}@example.net`,
      hasSeenAssessmentInstructions: true,
      shouldChangePassword: false,
    }).id;
    if (!(result.type === 'SCO' && result.isManagingStudents)) {
      acceptPixAppTermsOfService(databaseBuilder, userId);
    }
    const organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({
      firstName: `first-name${emailIndex}`,
      lastName: `last-name${emailIndex}`,
      sex: 'M',
      birthdate: '2000-01-01',
      birthCity: null,
      birthCityCode: '75115',
      birthCountryCode: '100',
      birthProvinceCode: null,
      division,
      group,
      studentNumber,
      nationalStudentId,
      isDisabled: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      organizationId,
      userId,
    }).id;
    userAndLearnerIds.push({ userId, organizationLearnerId });
    emailIndex++;
  }
  emailIndexesByOrganizationId.set(organizationId, emailIndex);
  return userAndLearnerIds;
}

async function _getProfile(profileName) {
  let answersAndKnowledgeElements;
  switch (profileName) {
    case 'BEGINNER':
      answersAndKnowledgeElements = await profileTooling.getAnswersAndKnowledgeElementsForBeginnerProfile();
      break;
    case 'INTERMEDIATE':
      answersAndKnowledgeElements = await profileTooling.getAnswersAndKnowledgeElementsForIntermediateProfile();
      break;
    case 'ADVANCED':
      answersAndKnowledgeElements = await profileTooling.getAnswersAndKnowledgeElementsForAdvancedProfile();
      break;
    case 'PERFECT':
      answersAndKnowledgeElements = await profileTooling.getAnswersAndKnowledgeElementsForPerfectProfile();
      break;
    default:
      answersAndKnowledgeElements = [];
  }
  return answersAndKnowledgeElements;
}

async function _getCompletionCampaignParticipationData(
  completionName,
  campaignSkills,
  targetProfileId,
  databaseBuilder,
) {
  let answersAndKnowledgeElements,
    status,
    computedScore,
    validatedSkillsCount = 0,
    masteryRate = 0,
    buildBadgeIds = [],
    pixScore = 0;

  const randomValidatedSkill = generic.pickOneRandomAmong(_.range(campaignSkills.length));
  const allBadges = await databaseBuilder
    .knex('badges')
    .select('badges.id')
    .max('threshold as threshold')
    .join('badge-criteria', 'badgeId', 'badges.id')
    .groupBy('badges.id')
    .where({ targetProfileId });

  switch (completionName) {
    case 'STARTED':
      answersAndKnowledgeElements = [];
      status = CampaignParticipationStatuses.STARTED;
      break;
    case 'SHARED':
      answersAndKnowledgeElements = await _getKnowledgeElementFromSkills(campaignSkills, randomValidatedSkill);
      status = CampaignParticipationStatuses.SHARED;
      computedScore = _getCampaignParticipationResults(answersAndKnowledgeElements);
      validatedSkillsCount = computedScore.validatedSkillsCount;
      pixScore = computedScore.pixScore;
      masteryRate = computedScore.masteryRate;
      buildBadgeIds = allBadges.flatMap(({ id, threshold }) => (masteryRate * 100 >= threshold ? [id] : []));
      break;
    case 'SHARED_ONE_VALIDATED_SKILL':
      answersAndKnowledgeElements = await _getKnowledgeElementFromSkills(campaignSkills, 1);
      status = CampaignParticipationStatuses.SHARED;

      computedScore = _getCampaignParticipationResults(answersAndKnowledgeElements);
      validatedSkillsCount = computedScore.validatedSkillsCount;
      pixScore = computedScore.pixScore;
      masteryRate = computedScore.masteryRate;
      break;
    case 'SHARED_PERFECT':
      answersAndKnowledgeElements = await _getKnowledgeElementFromSkills(campaignSkills, campaignSkills.length);
      status = CampaignParticipationStatuses.SHARED;
      buildBadgeIds = allBadges.map(({ id }) => id);

      computedScore = _getCampaignParticipationResults(answersAndKnowledgeElements);
      validatedSkillsCount = computedScore.validatedSkillsCount;
      pixScore = computedScore.pixScore;
      masteryRate = computedScore.masteryRate;
      break;
  }

  return {
    status,
    answersAndKnowledgeElements,
    validatedSkillsCount,
    masteryRate,
    pixScore,
    buildBadgeIds,
  };
}

function _getCampaignParticipationResults(answersAndKnowledgeElements) {
  const validatedSkills = answersAndKnowledgeElements.filter(({ keData }) => keData.status === 'validated');

  const pixScore = _.floor(_.sumBy(validatedSkills, ({ keData }) => keData.earnedPix));
  const validatedSkillsCount = validatedSkills.length;
  const masteryRate = validatedSkillsCount / answersAndKnowledgeElements.length;

  return { pixScore, validatedSkillsCount, masteryRate };
}

async function _getKnowledgeElementFromSkills(skills, validatedSkill = 0) {
  const answersAndKnowledgeElements = [];
  const orderedSkills = _.sortBy(skills, 'level');

  let i = 0;
  for (const skill of orderedSkills) {
    const isOk = i < validatedSkill;

    const challenge = await learningContent.findFirstValidatedChallengeBySkillId(skill.id);
    if (!challenge) {
      continue;
    }

    const answerData = {
      value: 'dummy value',
      result: isOk ? 'ok' : 'ko',
      challengeId: challenge.id,
      timeout: null,
      resultDetails: 'dummy value',
    };

    const keData = {
      source: 'direct',
      status: isOk ? KnowledgeElement.StatusType.VALIDATED : KnowledgeElement.StatusType.INVALIDATED,
      skillId: skill.id,
      earnedPix: isOk ? skill.pixValue : 0,
      competenceId: skill.competenceId,
    };
    answersAndKnowledgeElements.push({ answerData, keData });
    i++;
  }

  return answersAndKnowledgeElements;
}
