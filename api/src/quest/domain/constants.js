import { CsvColumn } from '../../shared/infrastructure/serializers/csv/csv-column.js';

export const REWARD_TYPES = { ATTESTATION: 'attestations' };

export const COMBINED_COURSE_ITEM_TYPES = {
  MODULE: 'module',
  CAMPAIGN: 'campaign',
  FORMATION: 'formation',
};

export const COURSE_ITEM_TYPES = {
  TARGET_PROFILE: 'targetProfile',
  BLUEPRINT: 'blueprint',
};

export const QUEST_HEADER = {
  columns: [
    new CsvColumn({
      property: 'questId',
      name: 'Quest ID',
      isRequired: true,
    }),
    new CsvColumn({
      property: 'content',
      name: 'Json configuration for quest',
      isRequired: true,
    }),
    new CsvColumn({
      property: 'deleteQuest',
      name: 'Delete quest',
      isRequired: false,
    }),
  ],
};
export const COMBINED_COURSE_HEADER = {
  columns: [
    new CsvColumn({
      property: 'organizationIds',
      name: 'Identifiant des organisations*',
      isRequired: true,
    }),
    new CsvColumn({
      property: 'content',
      name: 'Json configuration for quest*',
      isRequired: true,
    }),
    new CsvColumn({
      property: 'creatorId',
      name: 'Identifiant du createur des campagnes*',
      isRequired: false,
    }),
    new CsvColumn({
      property: 'combinedCourseBlueprintId',
      name: 'Identifiant du schéma de parcours*',
      isRequired: true,
    }),
  ],
};
export const ORGANIZATION_LEARNER_PARTICIPATION_TYPES = {
  PASSAGE: 'PASSAGE',
  COMBINED_COURSE: 'COMBINED_COURSE',
};

export const ORGANIZATION_LEARNER_PARTICIPATION_STATUSES = {
  NOT_STARTED: 'NOT_STARTED',
  STARTED: 'STARTED',
  COMPLETED: 'COMPLETED',
};

export const COMBINED_COURSE_DURATION_OPTIONS = {
  VERY_SHORT: 'very_short',
  SHORT: 'short',
  MEDIUM: 'medium',
  LONG: 'long',
  VERY_LONG: 'very_long',
};
