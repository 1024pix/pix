import { expect } from 'chai';
import sinon from 'sinon';

import { QCMForAnswerVerification } from '../../../../../../src/devcomp/domain/models/element/QCM-for-answer-verification.js';
import { QcmCorrectionResponse } from '../../../../../../src/devcomp/domain/models/QcmCorrectionResponse.js';
import { ValidatorQCM } from '../../../../../../src/devcomp/domain/models/validator/ValidatorQCM.js';
import { EntityValidationError } from '../../../../../../src/shared/domain/errors.js';
import { catchErrSync } from '../../../../../tooling/test-utils/error.ts';

describe('Unit | Devcomp | Domain | Models | Element | QcmForAnswerVerification', function () {
  describe('#constructor', function () {
    it('should instanciate a QCM For Verification with right attributes', function () {
      // Given
      const feedbacks = { valid: { state: 'valid' }, invalid: { state: 'invalid' } };
      const solutions = [Symbol('proposal1')];
      const expectedSolution = { value: solutions };

      // When
      const qcm = new QCMForAnswerVerification({
        id: '123',
        feedbacks,
        solutions,
      });

      // Then
      expect(qcm.id).equal('123');
      expect(qcm.solution).deep.equal(expectedSolution);
      expect(qcm.feedbacks).deep.equal(feedbacks);
      expect(qcm.validator).to.be.instanceof(ValidatorQCM);
    });
  });

  describe('#assess', function () {
    it('should return a QcmCorrectionResponse for a valid answer', function () {
      // given
      const stubedIsOk = sinon.stub().returns(true);
      const assessResult = { result: { isOK: stubedIsOk } };
      const qcmSolution1 = Symbol('correctSolution1');
      const qcmSolution2 = Symbol('correctSolution2');
      const qcmSolutions = [qcmSolution1, qcmSolution2];
      const userResponse = [qcmSolution1, qcmSolution2];

      const validator = {
        assess: sinon.stub(),
      };
      const qcm = new QCMForAnswerVerification({
        id: 'qcm-id',
        instruction: '',
        proposals: [{ id: qcmSolution1 }, { id: qcmSolution2 }, { id: Symbol('proposal3') }],
        feedbacks: { valid: { state: 'OK' }, invalid: { state: 'KO' } },
        solutions: qcmSolutions,
        validator,
      });
      qcm.userResponse = userResponse;

      validator.assess
        .withArgs({
          answer: {
            value: userResponse,
          },
        })
        .returns(assessResult);

      const expectedCorrection = {
        status: assessResult.result,
        feedback: qcm.feedbacks.valid,
        solution: qcmSolutions,
      };

      // when
      const correction = qcm.assess();

      // then
      expect(correction).to.deep.equal(expectedCorrection);
      expect(correction).to.deepEqualInstance(new QcmCorrectionResponse(expectedCorrection));
    });

    it('should return a QcmCorrectionResponse for a invalid answer', function () {
      // given
      const stubedIsOk = sinon.stub().returns(false);
      const assessResult = { result: { isOK: stubedIsOk } };
      const qcmSolution1 = Symbol('correctSolution1');
      const qcmSolution2 = Symbol('correctSolution2');
      const qcmSolutions = [qcmSolution1, qcmSolution2];
      const userResponse = ['wrongAnswer'];

      const validator = {
        assess: sinon.stub(),
      };
      const qcm = new QCMForAnswerVerification({
        id: 'qcm-id',
        instruction: '',
        proposals: [{ id: qcmSolution1 }, { id: qcmSolution2 }, { id: Symbol('proposal3') }],
        feedbacks: { valid: { state: 'OK' }, invalid: { state: 'KO' } },
        solutions: qcmSolutions,
        validator,
      });
      qcm.userResponse = userResponse;

      validator.assess
        .withArgs({
          answer: {
            value: userResponse,
          },
        })
        .returns(assessResult);

      const expectedCorrection = {
        status: assessResult.result,
        feedback: qcm.feedbacks.invalid,
        solution: qcmSolutions,
      };

      // when
      const correction = qcm.assess();

      // then
      expect(correction).to.deep.equal(expectedCorrection);
      expect(correction).to.deepEqualInstance(new QcmCorrectionResponse(expectedCorrection));
    });
  });

  describe('#setUserResponse', function () {
    describe('if userResponse is valid', function () {
      it('should return the user response value', function () {
        // given
        const qcmSolution1 = '1';
        const qcmSolution2 = '2';
        const qcmSolutions = [qcmSolution1, qcmSolution2];
        const userResponse = [qcmSolution1, qcmSolution2];
        const expectedUserResponse = userResponse;

        const qcm = new QCMForAnswerVerification({
          id: 'qcm-id',
          instruction: '',
          proposals: [{ id: qcmSolution1 }, { id: qcmSolution2 }, { id: '3' }],
          feedbacks: { valid: { state: 'OK' }, invalid: { state: 'KO' } },
          solutions: qcmSolutions,
        });

        // when
        qcm.setUserResponse(userResponse);

        // then
        expect(qcm.userResponse).to.deep.equal(expectedUserResponse);
      });
    });

    describe('if userResponse is not valid', function () {
      const cases = [
        {
          case: 'When the response number is not a string',
          userResponse: [1, 3],
        },
        {
          case: 'When the response is not a stringified number',
          userResponse: ['not a number', 'not a number'],
        },
        {
          case: 'When there are less than two response',
          userResponse: ['1'],
        },
        {
          case: 'When list of responses is empty',
          userResponse: [],
        },
        {
          case: 'When response is not an array',
          userResponse: {},
        },
        {
          case: 'When the list of responses is undefined',
          userResponse: undefined,
        },
      ];

      cases.forEach((testCase) => {
        it(`${testCase.case}, should throw error`, function () {
          // given
          const userResponse = testCase.userResponse;
          const qcmSolution1 = Symbol('correctSolution1');
          const qcmSolution2 = Symbol('correctSolution2');
          const qcmSolutions = [qcmSolution1, qcmSolution2];

          const qcm = new QCMForAnswerVerification({
            id: 'qcm-id',
            instruction: '',
            proposals: [{ id: qcmSolution1 }, { id: qcmSolution2 }, { id: '3' }],
            feedbacks: { valid: { state: 'OK' }, invalid: { state: 'KO' } },
            solutions: qcmSolutions,
          });

          // when
          const error = catchErrSync(() => qcm.setUserResponse(userResponse))();

          // then
          expect(error).to.be.instanceOf(EntityValidationError);
          expect(error.message).to.equal("Échec de validation de l'entité.");
        });
      });
    });
  });
});
