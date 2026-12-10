import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { NotFoundError } from '../../../../shared/domain/errors.js';
import { Stage } from '../../domain/models/Stage.js';
import { StageCollection } from '../../domain/models/StageCollection.js';

/**
 * @typedef stageData
 * @type {object}
 * @property {number} id
 * @property {string} title
 * @property {string} message
 * @property {number|undefined} threshold
 * @property {number|undefined} level
 * @property {string} prescriberTitle
 * @property {string} prescriberDescription
 * @property {number} targetProfileId
 * @property {boolean} isFirstSkill
 */

/**
 * @param {stageData[]} stageData
 * @returns {StageCollection}
 */
const toDomain = (stageData) => new StageCollection({ stages: stageData.map((stage) => new Stage(stage)) });

const buildBaseQuery = (knexConnection) => {
  return knexConnection('stages')
    .select('stages.*')
    .join('campaigns', 'campaigns.targetProfileId', 'stages.targetProfileId');
};

/**
 * Return a stage for a given id
 *
 * @param {number} id
 *
 * @returns Promise<Stage>
 */
const get = async (id) => {
  const knexConnection = DomainTransaction.getConnection();
  const [stage] = await knexConnection('stages').select('stages.*').where({ id });

  if (!stage) throw new NotFoundError('Erreur, palier introuvable');

  return new Stage(stage);
};

/**
 * Return stage collection for multiple campaign ids
 *
 * @param {number[]} campaignIds
 *
 * @returns Promise<StageCollection>
 */
const getByCampaignIds = async (campaignIds) => {
  const knexConnection = DomainTransaction.getConnection();
  return toDomain(await buildBaseQuery(knexConnection).whereIn('campaigns.id', campaignIds));
};

/**
 * Return stage collection for one campaign id
 *
 * @param {number} campaignId
 *
 * @returns Promise<StageCollection>
 */
const getByCampaignId = async (campaignId) => {
  const knexConnection = DomainTransaction.getConnection();
  return toDomain(await buildBaseQuery(knexConnection).where('campaigns.id', campaignId));
};

/**
 * Return campaign stage collection for a campaign participation id
 *
 * @param {number} campaignParticipationId
 *
 * @returns Promise<StageCollection>
 */
const getByCampaignParticipationId = async (campaignParticipationId) => {
  const knexConnection = DomainTransaction.getConnection();
  return toDomain(
    await buildBaseQuery(knexConnection)
      .join('campaign-participations', 'campaign-participations.campaignId', 'campaigns.id')
      .where('campaign-participations.id', campaignParticipationId),
  );
};

/**
 * Return campaign stages for several target profile ids,
 * this is convenient for campaign overviews
 *
 * @param {[number]} targetProfileIds
 *
 * @returns Promise<Stage[]>
 */
const getByTargetProfileIds = async (targetProfileIds) => {
  const knexConnection = DomainTransaction.getConnection();
  const result = await knexConnection('stages').select('stages.*').whereIn('stages.targetProfileId', targetProfileIds);
  return result.map((stage) => new Stage(stage));
};

const update = async ({ id, attributesToUpdate }) => {
  const knexConnection = DomainTransaction.getConnection();
  const [stageToUpdate] = await knexConnection('stages')
    .where({ id })
    .update({ ...attributesToUpdate, updatedAt: new Date() })
    .returning('*');

  return new Stage(stageToUpdate);
};

const saveAll = async (stages) => {
  const knexConnection = DomainTransaction.getConnection();
  const createdStages = await knexConnection('stages').insert(stages).returning('*');
  return toDomain(createdStages);
};

export { get, getByCampaignId, getByCampaignIds, getByCampaignParticipationId, getByTargetProfileIds, saveAll, update };
