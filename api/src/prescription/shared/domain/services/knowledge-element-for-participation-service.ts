import { KnowledgeElement } from '../../../../shared/domain/models/KnowledgeElement.js';
import * as injectedKnowledgeElementRepository from '../../../../shared/infrastructure/repositories/knowledge-element-repository.js';
import * as injectedCampaignRepository from '../../../campaign/infrastructure/repositories/campaign-repository.js';
import * as injectedKnowledgeElementSnapshotRepository from '../../../campaign/infrastructure/repositories/knowledge-element-snapshot-repository.js';
import { KnowledgeElementCollection } from '../models/KnowledgeElementCollection.ts';

type CampaignRepository = Pick<typeof injectedCampaignRepository, 'getByCampaignParticipationId'>;
type KnowledgeElementRepository = Pick<
  typeof injectedKnowledgeElementRepository,
  'batchSave' | 'findUniqByUserId' | 'findUniqByUserIds' | 'findUniqByUserIdsAndSkillIds'
>;
type KnowledgeElementSnapshotRepository = Pick<
  typeof injectedKnowledgeElementSnapshotRepository,
  'save' | 'findByCampaignParticipationIds' | 'findCampaignParticipationKnowledgeElementSnapshots'
>;

type ParticipationInfo = { userId: number; campaignParticipationId: number };

class KnowledgeElementForParticipationService {
  private readonly campaignRepository: CampaignRepository;
  private readonly knowledgeElementRepository: KnowledgeElementRepository;
  private readonly knowledgeElementSnapshotRepository: KnowledgeElementSnapshotRepository;

  constructor({
    campaignRepository = injectedCampaignRepository,
    knowledgeElementSnapshotRepository = injectedKnowledgeElementSnapshotRepository,
    knowledgeElementRepository = injectedKnowledgeElementRepository,
  }: {
    campaignRepository?: CampaignRepository;
    knowledgeElementSnapshotRepository?: KnowledgeElementSnapshotRepository;
    knowledgeElementRepository?: KnowledgeElementRepository;
  } = {}) {
    this.campaignRepository = campaignRepository;
    this.knowledgeElementRepository = knowledgeElementRepository;
    this.knowledgeElementSnapshotRepository = knowledgeElementSnapshotRepository;
  }

  async save({
    knowledgeElements,
    campaignParticipationId,
  }: {
    knowledgeElements: KnowledgeElement[];
    campaignParticipationId: number;
  }): Promise<void> {
    const campaign = await this.campaignRepository.getByCampaignParticipationId(campaignParticipationId);
    if (!campaign) {
      throw new Error(`Invalid campaign participation ${campaignParticipationId}`);
    }
    if (campaign.isAssessment) {
      await this.knowledgeElementRepository.batchSave({ knowledgeElements });
      return;
    }

    if (campaign.isExam) {
      const currentSnapshot = await this.knowledgeElementSnapshotRepository.findByCampaignParticipationIds([
        campaignParticipationId,
      ]);
      const createdAt = new Date();
      const previousKnowledgeElements = currentSnapshot[campaignParticipationId] ?? [];

      const knowledgeElementToSave = previousKnowledgeElements.concat(
        knowledgeElements.map(
          (ke) =>
            new KnowledgeElement({
              ...ke,
              createdAt,
            }),
        ),
      );

      await this.knowledgeElementSnapshotRepository.save({
        snapshot: new KnowledgeElementCollection(knowledgeElementToSave).toSnapshot(),
        campaignParticipationId,
      });
      return;
    }

    throw new Error(`Saving knowledge-elements for campaign of type ${campaign.type} not implemented`);
  }

  async findUniqByUserOrCampaignParticipationId({
    userId,
    campaignParticipationId,
    limitDate,
  }: {
    userId: number;
    campaignParticipationId: number;
    limitDate?: Date | null;
  }): Promise<KnowledgeElement[]> {
    const campaign = await this.campaignRepository.getByCampaignParticipationId(campaignParticipationId);

    if (!campaign) {
      throw new Error(`Invalid campaign participation ${campaignParticipationId}`);
    }

    if (campaign.isProfilesCollection || campaign.isAssessment) {
      const snapshotKnowledgeElements = limitDate ? await this.findSnapshot(campaignParticipationId) : null;
      if (snapshotKnowledgeElements) {
        return snapshotKnowledgeElements;
      }
      return await this.knowledgeElementRepository.findUniqByUserId({ userId, limitDate });
    }

    if (campaign.isExam) {
      const currentKnowledgeElements = (await this.findSnapshot(campaignParticipationId)) ?? [];

      return currentKnowledgeElements.map((ke) => new KnowledgeElement(ke));
    }

    throw new Error(`find knowledge-elements for campaign of type ${campaign.type} not implemented`);
  }

  async findSnapshot(campaignParticipationId: number): Promise<KnowledgeElement[] | null> {
    const snapshots = await this.knowledgeElementSnapshotRepository.findByCampaignParticipationIds([
      campaignParticipationId,
    ]);
    return snapshots[campaignParticipationId] ?? null;
  }

  async findUniqByUsersOrCampaignParticipationIds({
    participationInfos,
    fetchFromSnapshot,
    skillIds,
  }: {
    participationInfos: ParticipationInfo[];
    fetchFromSnapshot: boolean;
    skillIds?: string[];
  }) {
    if (!fetchFromSnapshot) {
      const userIds = participationInfos.map(({ userId }) => userId);
      return skillIds?.length
        ? await this.knowledgeElementRepository.findUniqByUserIdsAndSkillIds({ userIds, skillIds })
        : await this.knowledgeElementRepository.findUniqByUserIds({ userIds });
    }

    return await this.knowledgeElementSnapshotRepository.findCampaignParticipationKnowledgeElementSnapshots(
      participationInfos.map(({ campaignParticipationId }) => campaignParticipationId),
    );
  }
}

const knowledgeElementService = new KnowledgeElementForParticipationService();

export default knowledgeElementService;
