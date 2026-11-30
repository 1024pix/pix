import { expect } from 'chai';
import sinon from 'sinon';

import { combinedCourseController } from '../../../../src/quest/application/combined-course-controller.js';
import { usecases } from '../../../../src/quest/domain/usecases/index.js';
import { hFake } from '../../../tooling/mocks/hapi.mock.js';

describe('Unit | Quest | Application | Controller | CombinedCourse', function () {
  describe('#getById', function () {
    it('should call getCombinedCourseById usecase with combinedCourseId', async function () {
      // given
      const combinedCourseId = 'combinedCourseId123';
      const combinedCourse = Symbol('combinedCourse');
      const serializedCombinedCourse = Symbol('serializedCombinedCourse');
      const request = {
        params: { combinedCourseId },
      };

      sinon.stub(usecases, 'getCombinedCourseById').resolves(combinedCourse);
      const combinedCourseDetailsSerializer = { serialize: sinon.stub() };
      combinedCourseDetailsSerializer.serialize.withArgs(combinedCourse).returns(serializedCombinedCourse);

      // when
      const result = await combinedCourseController.getById(request, null, { combinedCourseDetailsSerializer });

      // then
      expect(usecases.getCombinedCourseById).to.have.been.calledOnceWithExactly({ combinedCourseId });
      expect(combinedCourseDetailsSerializer.serialize).to.have.been.calledOnceWithExactly(combinedCourse);
      expect(result).to.equal(serializedCombinedCourse);
    });
  });

  describe('#getCombinedCourseParticipationById', function () {
    it('should call getCombinedCourseParticipationById usecase with participationId', async function () {
      // given
      const participationId = Symbol('participationId');
      const combinedCourseId = Symbol('combinedCourseId');
      const combinedCourseDetails = Symbol('combinedCourseDetails');
      const serializedCombinedCourseParticipation = Symbol('serializedCombinedCourseParticipation');
      const request = {
        params: { participationId, combinedCourseId },
      };

      sinon
        .stub(usecases, 'getCombinedCourseParticipationById')
        .withArgs({ participationId, combinedCourseId })
        .resolves(combinedCourseDetails);

      const combinedCourseParticipationDetailSerializer = { serialize: sinon.stub() };
      combinedCourseParticipationDetailSerializer.serialize
        .withArgs(combinedCourseDetails)
        .returns(serializedCombinedCourseParticipation);

      // when
      const result = await combinedCourseController.getCombinedCourseParticipationById(request, null, {
        combinedCourseParticipationDetailSerializer,
      });

      // then
      expect(combinedCourseParticipationDetailSerializer.serialize).to.have.been.calledOnceWithExactly(
        combinedCourseDetails,
      );
      expect(result).to.equal(serializedCombinedCourseParticipation);
    });
  });

  describe('#findParticipations', function () {
    it('should call findCombinedCourseParticipation usecase with combinedCourseId', async function () {
      // given
      const combinedCourseId = 'combinedCourseId123';
      const combinedCourseParticipations = Symbol('combinedCourseParticipations');
      const serializedCombinedCourseParticipations = Symbol('serializedCombinedCourseParticipations');
      const page = Symbol('page');
      const meta = Symbol('meta');
      const filters = Symbol('filters');
      const request = {
        params: { combinedCourseId },
        query: { page, filters },
      };

      sinon
        .stub(usecases, 'findCombinedCourseParticipations')
        .withArgs({ combinedCourseId, page, filters })
        .resolves({ combinedCourseParticipations, meta });
      const combinedCourseParticipationSerializer = { serialize: sinon.stub() };
      combinedCourseParticipationSerializer.serialize
        .withArgs(combinedCourseParticipations, meta)
        .returns(serializedCombinedCourseParticipations);

      // when
      const result = await combinedCourseController.findParticipations(request, null, {
        combinedCourseParticipationSerializer,
      });

      // then
      expect(result).to.equal(serializedCombinedCourseParticipations);
    });
  });

  describe('#getStatistics', function () {
    it('should call getCombinedCourseStatistics usecase with combinedCourseId', async function () {
      // given
      const combinedCourseId = 'combinedCourseId123';
      const combinedCourseStatistics = Symbol('combinedCourseStatistics');
      const serializedCombinedCourseStatistics = Symbol('serializedCombinedCourseStatistics');
      const request = {
        params: { combinedCourseId },
      };

      sinon
        .stub(usecases, 'getCombinedCourseStatistics')
        .withArgs({ combinedCourseId })
        .resolves(combinedCourseStatistics);
      const combinedCourseStatisticsSerializer = { serialize: sinon.stub() };
      combinedCourseStatisticsSerializer.serialize
        .withArgs(combinedCourseStatistics)
        .returns(serializedCombinedCourseStatistics);

      // when
      const result = await combinedCourseController.getStatistics(request, null, {
        combinedCourseStatisticsSerializer: combinedCourseStatisticsSerializer,
      });

      // then
      expect(result).to.equal(serializedCombinedCourseStatistics);
    });
  });

  describe('#findCombinedCourseParticipationForUser', function () {
    it('should return a 403 status code when user credentials are missing', async function () {
      // given
      const request = {};

      const usecaseStub = sinon.stub(usecases, 'findCombinedCourseParticipationsForUser');

      // when
      const response = await combinedCourseController.findCombinedCourseParticipationForUser(request, hFake, {});

      // then
      expect(usecaseStub).to.not.have.been.called;
      expect(response.statusCode).to.equal(403);
    });
    it('should return the serialized participations when the user is connected', async function () {
      // given
      const userId = Symbol('userId');
      const request = {
        auth: { credentials: { userId } },
      };

      const usecaseParticipations = Symbol('exploreIAParticipations');
      const serializedParticipations = Symbol('serializedParticipations');

      sinon
        .stub(usecases, 'findCombinedCourseParticipationsForUser')
        .withArgs({ userId })
        .resolves(usecaseParticipations);
      const exploreIAParticipationsSerializer = { serialize: sinon.stub() };
      exploreIAParticipationsSerializer.serialize.withArgs(usecaseParticipations).returns(serializedParticipations);

      // when
      const response = await combinedCourseController.findCombinedCourseParticipationForUser(request, hFake, {
        exploreIAParticipationsSerializer,
      });

      // then
      expect(response).to.equal(serializedParticipations);
    });
  });
});
