import { databaseBuffer } from '../database-buffer.ts';
import { buildCampaign } from './build-campaign.js';

export function buildCampaignSkill({ campaignId = defaultCampaignId(), skillId = 'recSKI456' } = {}) {
  const values = {
    campaignId,
    skillId,
  };
  return databaseBuffer.pushInsertable({
    tableName: 'campaign_skills',
    values,
  });
}

function defaultCampaignId() {
  return buildCampaign().id;
}
