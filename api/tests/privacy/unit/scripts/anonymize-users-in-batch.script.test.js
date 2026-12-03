import { expect } from 'chai';
import sinon from 'sinon';

import { AnonymizeUsersInBatchScript } from '../../../../src/privacy/scripts/anonymize-users-in-batch.script.js';
import { UserNotFoundError } from '../../../../src/shared/domain/errors.js';

describe('Unit | Privacy | Scripts | Anonymize users in batch', function () {
  let script;
  let logger;
  let anonymizeUser;
  let jobClient;
  let userRepository;

  beforeEach(function () {
    script = new AnonymizeUsersInBatchScript();
    logger = {
      info: sinon.spy(),
      error: sinon.spy(),
    };
    anonymizeUser = sinon.stub();
    jobClient = { initialize: sinon.stub(), stop: sinon.stub() };
    userRepository = { get: sinon.stub().resolves({ id: 1234 }) };
  });

  describe('#handle', function () {
    context('when the anonymizer user does not exist', function () {
      it('throws an error and does not anonymize any user', async function () {
        // given
        const file = [{ userId: 1 }, { userId: 2 }, { userId: 3 }];
        const error = new UserNotFoundError('User not found for ID 1234');
        userRepository.get.withArgs(1234).rejects(error);

        // when // then
        await expect(
          script.handle({
            options: {
              file: async (callback) => {
                await callback(file);
              },
              dryRun: false,
              anonymizerId: 1234,
            },
            logger,
            anonymizeUser,
            userRepository,
            jobClient,
            delay: 0,
          }),
        ).to.be.rejectedWith(error);

        expect(anonymizeUser).to.not.have.been.called;
        expect(jobClient.initialize).to.not.have.been.called;
      });
    });

    context('dryRun mode', function () {
      it('displays the dryRun message', async function () {
        // given
        const file = [{ userId: 1 }, { userId: 2 }, { userId: 3 }];

        // when
        await script.handle({
          options: {
            file: async (callback) => {
              await callback(file);
            },
            dryRun: true,
            anonymizerId: 1234,
          },
          logger,
          anonymizeUser,
          userRepository,
          jobClient,
          delay: 0,
        });

        // then
        expect(logger.info).to.have.been.calledWith(`DryRun mode, 3 user accounts to be processed.`);
      });
    });

    context('without dryRun mode', function () {
      it('returns anonymizes successfully', async function () {
        // given
        const file = [{ userId: 1 }, { userId: 2 }, { userId: 3 }];

        // when
        await script.handle({
          options: {
            file: async (callback) => {
              await callback(file);
            },
            dryRun: false,
            anonymizerId: 1234,
          },
          logger,
          anonymizeUser,
          userRepository,
          jobClient,
          delay: 0,
        });

        // then
        expect(userRepository.get).to.have.been.calledOnceWithExactly(1234);
        expect(anonymizeUser.callCount).to.equal(3);
        expect(anonymizeUser).to.have.been.calledWith({ userId: 1, updatedByUserId: 1234, force: undefined });
        expect(anonymizeUser).to.have.been.calledWith({ userId: 2, updatedByUserId: 1234, force: undefined });
        expect(anonymizeUser).to.have.been.calledWith({ userId: 3, updatedByUserId: 1234, force: undefined });
        expect(logger.info).to.have.been.calledWith('3 user accounts processed successfully.');
      });

      context('with the force option', function () {
        it('passes the force option to the usecase', async function () {
          // given
          const file = [{ userId: 1 }, { userId: 2 }, { userId: 3 }];

          // when
          await script.handle({
            options: {
              file: async (callback) => {
                await callback(file);
              },
              anonymizerId: 1234,
              force: true,
              dryRun: false,
            },
            logger,
            anonymizeUser,
            userRepository,
            jobClient,
            delay: 0,
          });

          // then
          expect(anonymizeUser).to.have.been.calledWith({ userId: 1, updatedByUserId: 1234, force: true });
          expect(anonymizeUser).to.have.been.calledWith({ userId: 2, updatedByUserId: 1234, force: true });
          expect(anonymizeUser).to.have.been.calledWith({ userId: 3, updatedByUserId: 1234, force: true });
        });
      });

      context('when there are errors', function () {
        it('continues the process and reports the errors', async function () {
          // given
          const file = [{ userId: 1 }, { userId: 2 }, { userId: 3 }];
          const error = new Error('An error occurred');
          anonymizeUser.onCall(1).rejects(error);

          // when // then
          await expect(
            script.handle({
              options: {
                file: async (callback) => {
                  await callback(file);
                },
                dryRun: false,
                anonymizerId: 1234,
              },
              logger,
              anonymizeUser,
              userRepository,
              jobClient,
              delay: 0,
            }),
          ).to.be.rejectedWith('There was some errors during the process.');

          // then
          expect(anonymizeUser.callCount).to.equal(file.length);
          expect(logger.info).to.have.been.calledWith(`2 user accounts processed successfully.`);
          expect(logger.error).to.have.been.calledWith(`Error on line 2. ${error}`);
          expect(script.successLines).to.equal(2);
        });
      });
    });
  });
});
