export const FRANCE_COMPETENCES_PROFESSIONAL_START_DATE = new Date('2022-01-01');
export const MAX_LEVEL = 8;
export const MAX_REACHABLE_SCORE = 895;

export const CERTIFICATION_RESULT_STATUSES = {
  VALIDATED: 'validated',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
  CANCELLED_BY_JURY: 'cancelled_by_jury',
} as const;

export const PENDING_CERTIFICATION_RESULT_STATUS = 'pending';
