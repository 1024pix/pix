import { KnowledgeElement } from '../../../../shared/domain/models/KnowledgeElement.js';

class CampaignParticipationKnowledgeElementSnapshots {
  knowledgeElements: KnowledgeElement[];
  campaignParticipationId: number;

  constructor(knowledgeElements: KnowledgeElement[], campaignParticipationId: number) {
    this.knowledgeElements = knowledgeElements;
    this.campaignParticipationId = campaignParticipationId;
  }
}

export { CampaignParticipationKnowledgeElementSnapshots };
