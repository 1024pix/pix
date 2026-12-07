import { expect } from 'chai';
import sinon from 'sinon';

import { StatusesEnumValues } from '../../../../../src/devcomp/domain/models/module/UserModuleStatus.js';
import {
  ORGANIZATION_LEARNER_PARTICIPATION_STATUSES,
  ORGANIZATION_LEARNER_PARTICIPATION_TYPES,
} from '../../../../../src/quest/domain/constants.js';
import { OrganizationLearnerParticipation } from '../../../../../src/quest/domain/models/combined-course-participations/entities/OrganizationLearnerParticipation.ts';

describe('Quest | Unit | Domain | Models | OrganizationLearnerParticipation', function () {
  describe('#buildFromPassage', function () {
    it('should instantiate an OrganizationLearnerParticipation with passage data', function () {
      // given && when
      const organizationLearnerParticipation = OrganizationLearnerParticipation.buildFromPassage({
        id: 12,
        organizationLearnerId: 15,
        createdAt: new Date('2024-01-01'),
        updatedAt: new Date('2025-01-01'),
        terminatedAt: new Date('2025-02-01'),
        deletedAt: new Date('2025-03-01'),
        deletedBy: 13,
        status: StatusesEnumValues.IN_PROGRESS,
        moduleId: 'abcdef-42',
      });

      // then
      expect(organizationLearnerParticipation).instanceOf(OrganizationLearnerParticipation);
      expect(organizationLearnerParticipation.id).to.equal(12);
      expect(organizationLearnerParticipation.organizationLearnerId).to.equal(15);
      expect(organizationLearnerParticipation.createdAt).to.deep.equal(new Date('2024-01-01'));
      expect(organizationLearnerParticipation.updatedAt).to.deep.equal(new Date('2025-01-01'));
      expect(organizationLearnerParticipation.completedAt).to.deep.equal(new Date('2025-02-01'));
      expect(organizationLearnerParticipation.deletedAt).to.deep.equal(new Date('2025-03-01'));
      expect(organizationLearnerParticipation.deletedBy).to.equal(13);
      expect(organizationLearnerParticipation.type).to.equal(ORGANIZATION_LEARNER_PARTICIPATION_TYPES.PASSAGE);
      expect(organizationLearnerParticipation.referenceId).deep.equal('abcdef-42');
    });

    describe('status', function () {
      it('should map IN_PROGRESS to STARTED status on OrganizationLearnerParticipation', function () {
        // given && when
        const organizationLearnerParticipation = OrganizationLearnerParticipation.buildFromPassage({
          organizationLearnerId: 15,
          createdAt: new Date('2024-01-01'),
          updatedAt: new Date('2025-01-01'),
          terminatedAt: null,
          status: StatusesEnumValues.IN_PROGRESS,
          moduleId: 'abcdef-42',
        });

        // then
        expect(organizationLearnerParticipation.status).to.equal(ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED);
      });

      it('should map modules status COMPLETED to OrganizationLearnerParticipation COMPLETED status on OrganizationLearnerParticipation', function () {
        // given && when
        const organizationLearnerParticipation = OrganizationLearnerParticipation.buildFromPassage({
          organizationLearnerId: 15,
          createdAt: new Date('2024-01-01'),
          updatedAt: new Date('2025-01-01'),
          terminatedAt: new Date('2025-02-01'),
          status: StatusesEnumValues.COMPLETED,
          moduleId: 'abcdef-42',
        });

        // then
        expect(organizationLearnerParticipation.status).to.equal(ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED);
      });

      it('should map modules status NOT_STARTED to OrganizationLearnerParticipation NOT_STARTED status on OrganizationLearnerParticipation', function () {
        // given && when
        const organizationLearnerParticipation = OrganizationLearnerParticipation.buildFromPassage({
          organizationLearnerId: 15,
          createdAt: new Date('2024-01-01'),
          updatedAt: new Date('2025-01-01'),
          terminatedAt: null,
          status: StatusesEnumValues.NOT_STARTED,
          moduleId: 'abcdef-42',
        });

        // then
        expect(organizationLearnerParticipation.status).to.equal(
          ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.NOT_STARTED,
        );
      });
    });
  });

  describe('#buildFromCombinedCourse', function () {
    it('should instantiate an OrganizationLearnerParticipation with combined course data', function () {
      // given && when
      const organizationLearnerParticipation = OrganizationLearnerParticipation.buildFromCombinedCourse({
        id: 12,
        organizationLearnerId: 15,
        createdAt: new Date('2024-01-01'),
        updatedAt: new Date('2025-01-01'),
        deletedAt: new Date('2025-03-01'),
        deletedBy: 13,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED,
        combinedCourseId: 666,
      });

      // then
      expect(organizationLearnerParticipation).instanceOf(OrganizationLearnerParticipation);
      expect(organizationLearnerParticipation.id).to.equal(12);
      expect(organizationLearnerParticipation.organizationLearnerId).to.equal(15);
      expect(organizationLearnerParticipation.createdAt).to.deep.equal(new Date('2024-01-01'));
      expect(organizationLearnerParticipation.updatedAt).to.deep.equal(new Date('2025-01-01'));
      expect(organizationLearnerParticipation.completedAt).to.deep.equal(new Date('2025-01-01'));
      expect(organizationLearnerParticipation.deletedAt).to.deep.equal(new Date('2025-03-01'));
      expect(organizationLearnerParticipation.deletedBy).to.equal(13);
      expect(organizationLearnerParticipation.status).to.equal(ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED);
      expect(organizationLearnerParticipation.type).to.equal(ORGANIZATION_LEARNER_PARTICIPATION_TYPES.COMBINED_COURSE);
      expect(organizationLearnerParticipation.referenceId).deep.equal('666');
    });

    it('should instantiate completedAt to null when status is not COMPLETED', function () {
      // given && when
      const organizationLearnerParticipation = OrganizationLearnerParticipation.buildFromCombinedCourse({
        id: 12,
        organizationLearnerId: 15,
        createdAt: new Date('2024-01-01'),
        updatedAt: new Date('2025-01-01'),
        deletedAt: new Date('2025-03-01'),
        deletedBy: 13,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        combinedCourseId: 666,
      });

      // then
      expect(organizationLearnerParticipation.completedAt).to.equal(null);
    });
  });

  describe('fieldsForUpdate', function () {
    it('should return an object with the fields to update', function () {
      // given
      const organizationLearnerParticipation = new OrganizationLearnerParticipation({
        id: 12,
        organizationLearnerId: 15,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED,
        type: ORGANIZATION_LEARNER_PARTICIPATION_TYPES.COMBINED_COURSE,
        referenceId: '666',
        createdAt: new Date('2024-01-01'),
        updatedAt: new Date('2025-01-01'),
        completedAt: new Date('2025-01-01'),
      });

      //when
      const expectedFieldToUpdate = organizationLearnerParticipation.fieldsForUpdate;

      // then
      expect(expectedFieldToUpdate).to.deep.equal({
        id: 12,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED,
        updatedAt: new Date('2025-01-01'),
        completedAt: new Date('2025-01-01'),
      });
    });
  });

  describe('#complete', function () {
    const now = new Date('2025-06-01');

    beforeEach(function () {
      sinon.useFakeTimers({ now, toFake: ['Date'] });
    });

    it('should set status to COMPLETED and update completedAt and updatedAt', function () {
      // given
      const organizationLearnerParticipation = new OrganizationLearnerParticipation({
        id: 12,
        organizationLearnerId: 15,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        type: ORGANIZATION_LEARNER_PARTICIPATION_TYPES.COMBINED_COURSE,
        referenceId: '666',
        createdAt: new Date('2024-01-01'),
        updatedAt: new Date('2025-01-01'),
        completedAt: null,
      });

      // when
      organizationLearnerParticipation.complete();

      // then
      expect(organizationLearnerParticipation.status).to.equal(ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED);
      expect(organizationLearnerParticipation.updatedAt).to.deep.equal(now);
      expect(organizationLearnerParticipation.completedAt).to.deep.equal(now);
    });
  });

  describe('isCompleted', function () {
    [
      { status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED, expected: true },
      { status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.NOT_STARTED, expected: false },
      { status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED, expected: false },
    ].forEach(({ status, expected }) => {
      it(`should return ${expected} if status is ${status}`, function () {
        // given && when
        const organizationLearnerParticipation = new OrganizationLearnerParticipation({
          id: 12,
          organizationLearnerId: 15,
          status,
          type: ORGANIZATION_LEARNER_PARTICIPATION_TYPES.COMBINED_COURSE,
          referenceId: '666',
          createdAt: new Date('2024-01-01'),
          updatedAt: new Date('2025-01-01'),
          completedAt: new Date('2025-01-01'),
        });

        // then
        expect(organizationLearnerParticipation.isCompleted).equal(expected);
      });
    });
  });
});
