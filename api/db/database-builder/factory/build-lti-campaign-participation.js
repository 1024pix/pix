import { databaseBuffer } from '../database-buffer.ts';

export function buildLtiCampaignParticipation({
  id = databaseBuffer.getNextId(),
  clientId,
  platformUserSub = '1234',
  campaignParticipationId,
  assignmentAndGradeService = {
    scope: [
      'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem',
      'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem.readonly',
      'https://purl.imsglobal.org/spec/lti-ags/scope/result.readonly',
      'https://purl.imsglobal.org/spec/lti-ags/scope/score',
    ],
    lineitems: 'https://moodle.example.net/mod/lti/services.php/2/lineitems?type_id=2',
  },
  resourceLink = {
    title: "Campagne d'évaluation SCO",
    description: 'Pix (Niv1 ~ 5)',
    id: '3',
  },
  createdAt = new Date('2024-01-01'),
  updatedAt = new Date('2024-01-01'),
} = {}) {
  return databaseBuffer.pushInsertable({
    tableName: 'lti_campaign_participations',
    values: {
      id,
      clientId,
      platformUserSub,
      campaignParticipationId,
      assignmentAndGradeService,
      resourceLink,
      createdAt,
      updatedAt,
    },
  });
}
