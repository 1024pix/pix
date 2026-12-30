import { expect } from 'chai';
import sinon from 'sinon';

import { LtiCampaignParticipationEvent } from '../../../../../../src/prescription/campaign-participation/domain/events/LtiCampaignParticipationEvent.ts';
import { CampaignParticipant } from '../../../../../../src/prescription/campaign-participation/domain/models/CampaignParticipant.js';
import { LtiCampaignParticipationToken } from '../../../../../../src/prescription/campaign-participation/domain/models/LtiCampaignParticipationToken.ts';
import { usecases } from '../../../../../../src/prescription/campaign-participation/domain/usecases/index.js';
import { DomainTransaction } from '../../../../../../src/shared/domain/DomainTransaction.js';
import { KnowledgeElement } from '../../../../../../src/shared/domain/models/KnowledgeElement.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Unit | UseCase | start-campaign-participation', function () {
  const userId = 19837482;
  let campaignRepository;
  let campaignParticipantRepository;
  let campaignParticipationRepository;
  let creditsApi;
  let eventJobPublisherService;
  let learnersApi;

  beforeEach(function () {
    sinon.stub(DomainTransaction, 'execute');
    DomainTransaction.execute.callsFake((callback) => callback());

    campaignRepository = {
      findAllSkills: sinon.stub(),
      areKnowledgeElementsResettable: sinon.stub(),
    };

    campaignParticipantRepository = {
      get: sinon.stub(),
      save: sinon.stub(),
    };
    campaignParticipationRepository = {
      get: sinon.stub(),
    };
    creditsApi = {
      consumeCredit: sinon.stub(),
    };
    eventJobPublisherService = {
      publishEvent: sinon.stub(),
    };
    learnersApi = {
      scheduleCertificabilityComputation: sinon.stub(),
    };
  });

  it('should call job creation', async function () {
    // given
    const campaignToStartParticipation = domainBuilder.buildCampaignToStartParticipation();
    const campaignParticipant = new CampaignParticipant({
      campaignToStartParticipation,
      organizationLearner: { id: null, hasParticipated: false },
      userIdentity: { id: userId },
    });
    const campaignParticipationAttributes = { campaignId: 12, participantExternalId: 'YvoLoL', isReset: false };
    const expectedCampaignParticipation = domainBuilder.prescription.campaignParticipation.buildCampaignParticipation({
      id: 12,
    });

    campaignParticipantRepository.get
      .withArgs({ userId, campaignId: campaignParticipationAttributes.campaignId })
      .resolves(campaignParticipant);

    sinon.stub(campaignParticipant, 'start');

    campaignParticipantRepository.save.withArgs({ campaignParticipant: sinon.match(campaignParticipant) }).resolves(12);

    campaignParticipationRepository.get.withArgs(12).resolves(expectedCampaignParticipation);

    // when
    const { campaignParticipation } = await usecases.startCampaignParticipation({
      campaignParticipation: campaignParticipationAttributes,
      userId,
      campaignRepository,
      campaignParticipantRepository,
      campaignParticipationRepository,
      creditsApi,
      eventJobPublisherService,
      learnersApi,
    });

    // then
    expect(campaignParticipant.start).to.have.been.calledWithExactly({
      participantExternalId: 'YvoLoL',
      isReset: campaignParticipationAttributes.isReset,
    });
    expect(campaignParticipation).to.deep.equal(expectedCampaignParticipation);
    expect(campaignRepository.areKnowledgeElementsResettable).to.have.been.calledWithExactly({
      id: campaignParticipationAttributes.campaignId,
    });
    expect(campaignRepository.findAllSkills).not.to.have.been.called;
  });

  it('consumes a credit for the organization learner of the created participation', async function () {
    // given
    const campaignToStartParticipation = domainBuilder.buildCampaignToStartParticipation({ organizationId: 777 });
    const campaignParticipant = new CampaignParticipant({
      campaignToStartParticipation,
      organizationLearner: { id: null, hasParticipated: false },
      userIdentity: { id: userId },
    });
    const campaignParticipationAttributes = { campaignId: 12, participantExternalId: 'YvoLoL', isReset: false };
    const expectedCampaignParticipation = domainBuilder.prescription.campaignParticipation.buildCampaignParticipation({
      id: 12,
      organizationLearnerId: 456,
    });

    campaignParticipantRepository.get
      .withArgs({ userId, campaignId: campaignParticipationAttributes.campaignId })
      .resolves(campaignParticipant);

    sinon.stub(campaignParticipant, 'start');

    campaignParticipantRepository.save.withArgs({ campaignParticipant: sinon.match(campaignParticipant) }).resolves(12);

    campaignParticipationRepository.get.withArgs(12).resolves(expectedCampaignParticipation);

    // when
    await usecases.startCampaignParticipation({
      campaignParticipation: campaignParticipationAttributes,
      userId,
      campaignRepository,
      campaignParticipantRepository,
      campaignParticipationRepository,
      creditsApi,
      eventJobPublisherService,
      learnersApi,
    });

    // then
    expect(creditsApi.consumeCredit).to.have.been.calledOnceWithExactly({
      organizationLearnerId: 456,
      organizationId: 777,
    });
  });

  context('when there is a reset campaign participation', function () {
    let campaignParticipationAttributes;
    let skills;
    let assessmentRepository;
    let knowledgeElementRepository;
    let competenceEvaluationRepository;
    let knowledgeElement;
    let knowledgeElementToReset;

    beforeEach(function () {
      const campaignToStartParticipation = domainBuilder.buildCampaignToStartParticipation();
      const campaignParticipant = new CampaignParticipant({
        campaignToStartParticipation,
        organizationLearner: { id: null, hasParticipated: false },
        userIdentity: { id: userId },
      });
      campaignParticipationAttributes = { campaignId: 12, participantExternalId: 'YvoLoL' };

      campaignParticipantRepository.get
        .withArgs({ userId, campaignId: campaignParticipationAttributes.campaignId })
        .resolves(campaignParticipant);

      knowledgeElementRepository = {
        findUniqByUserId: sinon.stub(),
        batchSave: sinon.stub(),
      };
      knowledgeElementToReset = domainBuilder.buildKnowledgeElement({ skillId: 'skillToReset' });
      knowledgeElement = domainBuilder.buildKnowledgeElement();
      knowledgeElementRepository.findUniqByUserId
        .withArgs({ userId })
        .resolves([knowledgeElementToReset, knowledgeElement]);

      const knowledgeElements = [KnowledgeElement.reset(knowledgeElementToReset)];

      knowledgeElementRepository.batchSave.withArgs({ knowledgeElements }).resolves();

      competenceEvaluationRepository = {
        findByUserId: sinon.stub(),
      };

      assessmentRepository = {
        setAssessmentsAsStarted: sinon.stub(),
      };

      skills = [{ id: 'skillToReset', tubeId: 'tubeId1', competenceId: 'competenceId1' }];
      campaignRepository.findAllSkills
        .withArgs({ campaignId: campaignParticipationAttributes.campaignId })
        .resolves(skills);

      sinon.stub(campaignParticipant, 'start');
      campaignParticipantRepository.save
        .withArgs({ campaignParticipant: sinon.match(campaignParticipant) })
        .resolves(12);
      campaignParticipationRepository.get.withArgs(12).resolves({ id: 'campaignParticipationId' });
    });

    context('when campaign is resettable', function () {
      beforeEach(function () {
        campaignParticipationAttributes.isReset = true;
        campaignRepository.areKnowledgeElementsResettable
          .withArgs({ id: campaignParticipationAttributes.campaignId })
          .resolves(true);
      });

      it('should retrieve skillIds to reset', async function () {
        // when
        await usecases.startCampaignParticipation({
          campaignParticipation: campaignParticipationAttributes,
          userId,
          campaignRepository,
          campaignParticipantRepository,
          campaignParticipationRepository,
          creditsApi,
          knowledgeElementRepository,
          competenceEvaluationRepository,
          eventJobPublisherService,
          learnersApi,
        });

        // then
        expect(campaignRepository.findAllSkills).to.have.been.calledWithExactly({
          campaignId: campaignParticipationAttributes.campaignId,
        });
      });

      it('should reset knowledgeElements of the campaign', async function () {
        // given
        const expectedKe = KnowledgeElement.reset(knowledgeElementToReset);
        knowledgeElementRepository.batchSave.withArgs({ knowledgeElements: [expectedKe] }).resolves();

        // when
        await usecases.startCampaignParticipation({
          campaignParticipation: campaignParticipationAttributes,
          userId,
          campaignRepository,
          campaignParticipantRepository,
          campaignParticipationRepository,
          creditsApi,
          assessmentRepository,
          knowledgeElementRepository,
          competenceEvaluationRepository,
          eventJobPublisherService,
          learnersApi,
        });

        // then
        expect(knowledgeElementRepository.batchSave).to.have.been.calledOnceWithExactly({
          knowledgeElements: [expectedKe],
        });
      });

      it('should schedule the computation of the certificability once the reset is committed', async function () {
        // given
        DomainTransaction.execute.callsFake(async (callback) => {
          const result = await callback();
          expect(knowledgeElementRepository.batchSave).to.have.been.calledOnce;
          expect(learnersApi.scheduleCertificabilityComputation).to.not.have.been.called;
          return result;
        });

        // when
        await usecases.startCampaignParticipation({
          campaignParticipation: campaignParticipationAttributes,
          userId,
          campaignRepository,
          campaignParticipantRepository,
          campaignParticipationRepository,
          creditsApi,
          assessmentRepository,
          knowledgeElementRepository,
          competenceEvaluationRepository,
          eventJobPublisherService,
          learnersApi,
        });

        // then
        expect(learnersApi.scheduleCertificabilityComputation).to.have.been.calledOnceWithExactly({ userId });
      });

      it('should not schedule the computation of the certificability when there is nothing to reset', async function () {
        // given
        knowledgeElementRepository.findUniqByUserId.withArgs({ userId }).resolves([knowledgeElement]);

        // when
        await usecases.startCampaignParticipation({
          campaignParticipation: campaignParticipationAttributes,
          userId,
          campaignRepository,
          campaignParticipantRepository,
          campaignParticipationRepository,
          creditsApi,
          assessmentRepository,
          knowledgeElementRepository,
          competenceEvaluationRepository,
          eventJobPublisherService,
          learnersApi,
        });

        // then
        expect(learnersApi.scheduleCertificabilityComputation).to.not.have.been.called;
      });

      it('should update assessment on competenceIds', async function () {
        // given
        const expectedUpdatedAssessmentIds = [Symbol('assessmentId1')];
        competenceEvaluationRepository.findByUserId.withArgs(userId).resolves([
          {
            competenceId: skills[0].competenceId,
            assessmentId: expectedUpdatedAssessmentIds[0],
          },
          { assessmentId: Symbol('assessmentId2') },
        ]);

        // when
        await usecases.startCampaignParticipation({
          campaignParticipation: campaignParticipationAttributes,
          userId,
          campaignRepository,
          campaignParticipantRepository,
          campaignParticipationRepository,
          creditsApi,
          assessmentRepository,
          knowledgeElementRepository,
          competenceEvaluationRepository,
          eventJobPublisherService,
          learnersApi,
        });

        // then
        expect(competenceEvaluationRepository.findByUserId).to.have.been.calledOnceWithExactly(userId);
        expect(assessmentRepository.setAssessmentsAsStarted).to.have.been.calledOnceWithExactly({
          assessmentIds: expectedUpdatedAssessmentIds,
        });
      });
    });

    context('when campaign is not resettable', function () {
      it('should not retrieve skillIds to reset', async function () {
        campaignParticipationAttributes.isReset = true;
        campaignRepository.areKnowledgeElementsResettable
          .withArgs({ id: campaignParticipationAttributes.campaignId })
          .resolves(false);

        // when
        await usecases.startCampaignParticipation({
          campaignParticipation: campaignParticipationAttributes,
          userId,
          assessmentRepository,
          campaignRepository,
          campaignParticipantRepository,
          campaignParticipationRepository,
          creditsApi,
          eventJobPublisherService,
          learnersApi,
        });

        // then
        expect(campaignRepository.findAllSkills).not.to.have.been.called;
        expect(learnersApi.scheduleCertificabilityComputation).not.to.have.been.called;
      });
    });
  });

  context('when there is a LtiCampaignParticipationToken', function () {
    it('publishes a LtiCampaignParticipationEvent', async function () {
      // given
      const campaignToStartParticipation = domainBuilder.buildCampaignToStartParticipation({ organizationId: 777 });
      const campaignParticipant = new CampaignParticipant({
        campaignToStartParticipation,
        organizationLearner: { id: null, hasParticipated: false },
        userIdentity: { id: userId },
      });
      const campaignParticipationAttributes = { campaignId: 12, participantExternalId: 'NicoLoL', isReset: false };
      const expectedCampaignParticipation = domainBuilder.prescription.campaignParticipation.buildCampaignParticipation(
        {
          id: 34,
          organizationLearnerId: 456,
          campaign: domainBuilder.prescription.campaign.buildCampaign({ id: 12 }),
        },
      );

      campaignParticipantRepository.get
        .withArgs({ userId, campaignId: campaignParticipationAttributes.campaignId })
        .resolves(campaignParticipant);

      sinon.stub(campaignParticipant, 'start');

      campaignParticipantRepository.save
        .withArgs({ campaignParticipant: sinon.match(campaignParticipant) })
        .resolves(34);

      campaignParticipationRepository.get.withArgs(34).resolves(expectedCampaignParticipation);

      const resourceLink = { type: 'resourceLink' };
      const assignmentAndGradeService = { type: 'assignmentAndGradeService' };
      const ltiCampaignParticipationToken = new LtiCampaignParticipationToken({
        clientId: 'Abcd1234',
        platformUserSub: '123',
        campaignId: 12,
        resourceLink,
        assignmentAndGradeService,
      });

      const expectedLtiCampaignParticipationEvent = new LtiCampaignParticipationEvent({
        clientId: 'Abcd1234',
        platformUserSub: '123',
        campaignId: 12,
        campaignParticipationId: 34,
        resourceLink: { type: 'resourceLink' },
        assignmentAndGradeService: { type: 'assignmentAndGradeService' },
      });

      // when
      await usecases.startCampaignParticipation({
        campaignParticipation: campaignParticipationAttributes,
        userId,
        ltiCampaignParticipationToken,
        campaignRepository,
        campaignParticipantRepository,
        campaignParticipationRepository,
        creditsApi,
        eventJobPublisherService,
        learnersApi,
      });

      // then
      expect(eventJobPublisherService.publishEvent).to.have.been.calledOnceWithExactly(
        expectedLtiCampaignParticipationEvent,
      );
    });

    context('when campaignId in token does not match started campaign', function () {
      it('does not publish an event', async function () {
        // given
        const campaignToStartParticipation = domainBuilder.buildCampaignToStartParticipation({ organizationId: 777 });
        const campaignParticipant = new CampaignParticipant({
          campaignToStartParticipation,
          organizationLearner: { id: null, hasParticipated: false },
          userIdentity: { id: userId },
        });
        const campaignParticipationAttributes = { campaignId: 12, participantExternalId: 'NicoLoL', isReset: false };
        const expectedCampaignParticipation =
          domainBuilder.prescription.campaignParticipation.buildCampaignParticipation({
            id: 34,
            organizationLearnerId: 456,
            campaign: domainBuilder.prescription.campaign.buildCampaign({ id: 12 }),
          });

        campaignParticipantRepository.get
          .withArgs({ userId, campaignId: campaignParticipationAttributes.campaignId })
          .resolves(campaignParticipant);

        sinon.stub(campaignParticipant, 'start');

        campaignParticipantRepository.save
          .withArgs({ campaignParticipant: sinon.match(campaignParticipant) })
          .resolves(34);

        campaignParticipationRepository.get.withArgs(34).resolves(expectedCampaignParticipation);

        const resourceLink = { type: 'resourceLink' };
        const assignmentAndGradeService = { type: 'assignmentAndGradeService' };
        const ltiCampaignParticipationToken = new LtiCampaignParticipationToken({
          clientId: 'Abcd1234',
          platformUserSub: '123',
          campaignId: 21,
          resourceLink,
          assignmentAndGradeService,
        });

        // when
        await usecases.startCampaignParticipation({
          campaignParticipation: campaignParticipationAttributes,
          userId,
          ltiCampaignParticipationToken,
          campaignRepository,
          campaignParticipantRepository,
          campaignParticipationRepository,
          creditsApi,
          eventJobPublisherService,
          learnersApi,
        });

        // then
        expect(eventJobPublisherService.publishEvent).not.to.have.been.called;
      });
    });
  });
});
