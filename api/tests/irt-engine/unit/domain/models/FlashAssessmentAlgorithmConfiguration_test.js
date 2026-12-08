import { expect } from 'chai';
import { ZodError } from 'zod';

import { FlashAssessmentAlgorithmConfiguration } from '../../../../../src/irt-engine/domain/models/FlashAssessmentAlgorithmConfiguration.ts';
import { catchErrSync } from '../../../../tooling/test-utils/error.ts';

describe('Unit | Domain | Models | FlashAssessmentAlgorithmConfiguration', function () {
  context('class invariants', function () {
    const params = {
      maximumAssessmentLength: 30,
      challengesBetweenSameCompetence: 2,
      limitToOneQuestionPerTube: false,
      enablePassageByAllCompetences: false,
      variationPercent: 0.2,
      defaultCandidateCapacity: -3,
      defaultProbabilityToPickChallenge: 100,
    };

    context('maximumAssessmentLength', function () {
      it('should throw an ZodError if it is missing', function () {
        // given
        delete params.maximumAssessmentLength;

        // when
        const err = catchErrSync(() => new FlashAssessmentAlgorithmConfiguration(params))();

        // then
        expect(err).to.be.an.instanceOf(ZodError);
      });

      it('should throw an ZodError if it is null', function () {
        // given
        params.maximumAssessmentLength = null;

        // when
        const err = catchErrSync(() => new FlashAssessmentAlgorithmConfiguration(params))();

        // then
        expect(err).to.be.an.instanceOf(ZodError);
      });

      it('should throw an ZodError if it is not an integer', function () {
        // given
        params.maximumAssessmentLength = 1.5;

        // when
        const err = catchErrSync(() => new FlashAssessmentAlgorithmConfiguration(params))();

        // then
        expect(err).to.be.an.instanceOf(ZodError);
      });

      it('should throw an ZodError if it is less than 0', function () {
        // given
        params.maximumAssessmentLength = -1;

        // when
        const err = catchErrSync(() => new FlashAssessmentAlgorithmConfiguration(params))();

        // then
        expect(err).to.be.an.instanceOf(ZodError);
      });
    });

    context('challengesBetweenSameCompetence', function () {
      it('should throw an ZodError if it is missing', function () {
        // given
        delete params.challengesBetweenSameCompetence;

        // when
        const err = catchErrSync(() => new FlashAssessmentAlgorithmConfiguration(params))();

        // then
        expect(err).to.be.an.instanceOf(ZodError);
      });

      it('should throw an ZodError if it is not an integer', function () {
        // given
        params.challengesBetweenSameCompetence = 1.5;

        // when
        const err = catchErrSync(() => new FlashAssessmentAlgorithmConfiguration(params))();

        // then
        expect(err).to.be.an.instanceOf(ZodError);
      });

      it('should throw an ZodError if it is less than 0', function () {
        // given
        params.challengesBetweenSameCompetence = -1;

        // when
        const err = catchErrSync(() => new FlashAssessmentAlgorithmConfiguration(params))();

        // then
        expect(err).to.be.an.instanceOf(ZodError);
      });
    });

    context('limitToOneQuestionPerTube', function () {
      it('should throw an ZodError if it is missing', function () {
        // given
        delete params.limitToOneQuestionPerTube;

        // when
        const err = catchErrSync(() => new FlashAssessmentAlgorithmConfiguration(params))();

        // then
        expect(err).to.be.an.instanceOf(ZodError);
      });
      it('should throw an ZodError if it is not a boolean', function () {
        // given
        params.limitToOneQuestionPerTube = 'string';

        // when
        const err = catchErrSync(() => new FlashAssessmentAlgorithmConfiguration(params))();

        // then
        expect(err).to.be.an.instanceOf(ZodError);
      });
    });

    context('enablePassageByAllCompetences', function () {
      it('should throw an ZodError if it is missing', function () {
        // given
        delete params.enablePassageByAllCompetences;

        // when
        const err = catchErrSync(() => new FlashAssessmentAlgorithmConfiguration(params))();

        // then
        expect(err).to.be.an.instanceOf(ZodError);
      });
      it('should throw an ZodError if it is not a boolean', function () {
        // given
        params.enablePassageByAllCompetences = 'string';

        // when
        const err = catchErrSync(() => new FlashAssessmentAlgorithmConfiguration(params))();

        // then
        expect(err).to.be.an.instanceOf(ZodError);
      });
    });

    context('variationPercent', function () {
      it('should throw an ZodError if it is not a number', function () {
        // given
        params.variationPercent = 'not a number';

        // when
        const err = catchErrSync(() => new FlashAssessmentAlgorithmConfiguration(params))();

        // then
        expect(err).to.be.an.instanceOf(ZodError);
      });

      it('should throw an ZodError if it is less than 0', function () {
        // given
        params.variationPercent = -0.1;

        // when
        const err = catchErrSync(() => new FlashAssessmentAlgorithmConfiguration(params))();

        // then
        expect(err).to.be.an.instanceOf(ZodError);
      });

      it('should throw an ZodError if it is greater than 1', function () {
        // given
        params.variationPercent = 1.1;

        // when
        const err = catchErrSync(() => new FlashAssessmentAlgorithmConfiguration(params))();

        // then
        expect(err).to.be.an.instanceOf(ZodError);
      });
    });

    context('defaultCandidateCapacity', function () {
      it('should throw an ZodError if it is missing', function () {
        // given
        delete params.defaultCandidateCapacity;

        // when
        const err = catchErrSync(() => new FlashAssessmentAlgorithmConfiguration(params))();

        // then
        expect(err).to.be.an.instanceOf(ZodError);
      });

      it('should throw an ZodError if it is not a number', function () {
        // given
        params.defaultCandidateCapacity = 'not a number';

        // when
        const err = catchErrSync(() => new FlashAssessmentAlgorithmConfiguration(params))();

        // then
        expect(err).to.be.an.instanceOf(ZodError);
      });
    });
    context('defaultProbabilityToPickChallenge', function () {
      it('should throw an ZodError if it is missing', function () {
        // given
        delete params.defaultProbabilityToPickChallenge;

        // when
        const err = catchErrSync(() => new FlashAssessmentAlgorithmConfiguration(params))();

        // then
        expect(err).to.be.an.instanceOf(ZodError);
      });

      it('should throw an ZodError if it is not a number', function () {
        // given
        params.defaultProbabilityToPickChallenge = 'not a number';

        // when
        const err = catchErrSync(() => new FlashAssessmentAlgorithmConfiguration(params))();

        // then
        expect(err).to.be.an.instanceOf(ZodError);
      });
    });
  });
});
