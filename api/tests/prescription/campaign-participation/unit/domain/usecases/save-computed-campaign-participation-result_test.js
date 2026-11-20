import { expect } from 'chai';
import sinon from 'sinon';

import { CantCalculateCampaignParticipationResultError } from '../../../../../../src/prescription/campaign-participation/domain/errors.js';
import { saveComputedCampaignParticipationResult } from '../../../../../../src/prescription/campaign-participation/domain/usecases/save-computed-campaign-participation-result.js';
import { CampaignSharedEvent } from '../../../../../../src/shared/domain/events/CampaignSharedEvent.ts';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Unit | Domain | UseCases | SaveComputedCompaignParticipationResult', function () {
  it('should throw an error if participation is not shared', async function () {
    // given
    const campaignParticipationRepository = {
      get: sinon.stub().resolves({ isShared: false }),
    };

    // when
    const error = await catchErr(saveComputedCampaignParticipationResult)({
      campaignParticipationRepository,
      campaignParticipationId: 1,
    });

    // then
    expect(error).to.be.instanceof(CantCalculateCampaignParticipationResultError);
  });

  it('should compute results and save', async function () {
    // given
    const participationResultsShared = Symbol('participation results shared');
    const participantResultsSharedRepository = {
      get: sinon.stub().resolves(participationResultsShared),
      save: sinon.stub(),
    };
    const campaignParticipationRepository = {
      get: sinon.stub().resolves({ isShared: true }),
    };
    const eventJobPublisherService = { publishEvent: sinon.stub() };

    // when
    await saveComputedCampaignParticipationResult({
      campaignParticipationRepository,
      participantResultsSharedRepository,
      eventJobPublisherService,
      campaignParticipationId: 1,
    });

    // then
    expect(participantResultsSharedRepository.get).to.have.been.calledWithExactly(1);
    expect(participantResultsSharedRepository.save).to.have.been.calledWithExactly(participationResultsShared);
  });

  it('publishes a CampaignSharedEvent once the results are saved', async function () {
    // given
    const sharedAt = new Date('2026-01-01');
    const participantResultsShared = Symbol('participation results shared');
    const participantResultsSharedRepository = {
      get: sinon.stub().resolves(participantResultsShared),
      save: sinon.stub().resolves(),
    };
    const campaignParticipationRepository = {
      get: sinon.stub().resolves({ isShared: true, campaignId: 789, userId: 123, sharedAt }),
    };
    const eventJobPublisherService = { publishEvent: sinon.stub().resolves() };

    // when
    await saveComputedCampaignParticipationResult({
      campaignParticipationRepository,
      participantResultsSharedRepository,
      eventJobPublisherService,
      campaignParticipationId: 456,
    });

    // then
    expect(eventJobPublisherService.publishEvent).to.have.been.calledOnce;
    expect(eventJobPublisherService.publishEvent).to.have.been.calledAfter(participantResultsSharedRepository.save);
    const [publishedEvent] = eventJobPublisherService.publishEvent.firstCall.args;
    expect(publishedEvent).to.be.instanceOf(CampaignSharedEvent);
    expect(publishedEvent.payload).to.deep.equal({
      campaignId: 789,
      campaignParticipationId: 456,
      userId: 123,
      sharedAt,
    });
  });

  context('when participation is not shared', function () {
    it('does not publish any event', async function () {
      // given
      const campaignParticipationRepository = { get: sinon.stub().resolves({ isShared: false }) };
      const eventJobPublisherService = { publishEvent: sinon.stub() };

      // when
      await catchErr(saveComputedCampaignParticipationResult)({
        campaignParticipationRepository,
        eventJobPublisherService,
        campaignParticipationId: 1,
      });

      // then
      expect(eventJobPublisherService.publishEvent).to.not.have.been.called;
    });
  });
});
