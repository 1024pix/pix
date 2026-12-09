import { StatusesEnumValues } from '../../../../../devcomp/domain/models/module/UserModuleStatus.js';
import type {
  OrganizationLearnerParticipationStatus,
  OrganizationLearnerParticipationType,
} from '../../../constant-types.d.ts';
import {
  ORGANIZATION_LEARNER_PARTICIPATION_STATUSES,
  ORGANIZATION_LEARNER_PARTICIPATION_TYPES,
} from '../../../constants.js';

export type OrganizationLearnerParticipationArgs = {
  id?: number;
  organizationLearnerId: number;
  createdAt?: Date;
  updatedAt?: Date;
  completedAt?: Date | null;
  deletedAt?: Date | null;
  deletedBy?: number | null;
  status: OrganizationLearnerParticipationStatus;
  type: OrganizationLearnerParticipationType;
  referenceId: string;
};

type BuildFromCombinedCourseArgs = {
  id: number;
  organizationLearnerId: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  deletedBy: number | null;
  status: OrganizationLearnerParticipationStatus;
  combinedCourseId: number;
};

type BuildFromPassageArgs = {
  id?: number;
  organizationLearnerId: number;
  createdAt: Date;
  updatedAt: Date;
  terminatedAt: Date | null;
  deletedAt?: Date | null;
  deletedBy?: number | null;
  status: string;
  moduleId: string;
};

export class OrganizationLearnerParticipation {
  id: number | undefined;
  organizationLearnerId: number;
  createdAt: Date | undefined;
  updatedAt: Date | undefined;
  completedAt: Date | null | undefined;
  deletedAt: Date | null | undefined;
  deletedBy: number | null | undefined;
  status: OrganizationLearnerParticipationStatus;
  type: OrganizationLearnerParticipationType;
  referenceId: string;

  constructor({
    id,
    organizationLearnerId,
    createdAt,
    updatedAt,
    completedAt,
    deletedAt,
    deletedBy,
    status,
    type,
    referenceId,
  }: OrganizationLearnerParticipationArgs) {
    this.id = id;
    this.organizationLearnerId = organizationLearnerId;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
    this.completedAt = completedAt;
    this.deletedAt = deletedAt;
    this.deletedBy = deletedBy;
    this.status = status;
    this.type = type;
    this.referenceId = referenceId;
  }

  get isCompleted(): boolean {
    return this.status === ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED;
  }

  complete(): void {
    const now = new Date();
    this.updatedAt = now;
    this.completedAt = now;
    this.status = ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED;
  }

  get fieldsForUpdate() {
    return {
      id: this.id,
      updatedAt: this.updatedAt,
      status: this.status,
      completedAt: this.completedAt,
    };
  }

  static buildFromCombinedCourse({
    id,
    organizationLearnerId,
    createdAt,
    updatedAt,
    deletedAt,
    deletedBy,
    status,
    combinedCourseId,
  }: BuildFromCombinedCourseArgs): OrganizationLearnerParticipation {
    return new OrganizationLearnerParticipation({
      id,
      organizationLearnerId,
      createdAt,
      updatedAt,
      completedAt: status === ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED ? updatedAt : null,
      deletedAt,
      deletedBy,
      status,
      type: ORGANIZATION_LEARNER_PARTICIPATION_TYPES.COMBINED_COURSE,
      referenceId: combinedCourseId.toString(),
    });
  }

  static buildFromPassage({
    id,
    organizationLearnerId,
    createdAt,
    updatedAt,
    terminatedAt,
    deletedAt,
    deletedBy,
    status,
    moduleId,
  }: BuildFromPassageArgs): OrganizationLearnerParticipation {
    let participationStatus: OrganizationLearnerParticipationStatus | undefined;

    if (status === StatusesEnumValues.IN_PROGRESS)
      participationStatus = ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED;
    else if (status === StatusesEnumValues.COMPLETED)
      participationStatus = ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED;
    else participationStatus = ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.NOT_STARTED;

    return new OrganizationLearnerParticipation({
      id,
      organizationLearnerId,
      createdAt,
      updatedAt,
      completedAt: terminatedAt,
      deletedAt,
      deletedBy,
      status: participationStatus,
      type: ORGANIZATION_LEARNER_PARTICIPATION_TYPES.PASSAGE,
      referenceId: moduleId,
    });
  }
}
