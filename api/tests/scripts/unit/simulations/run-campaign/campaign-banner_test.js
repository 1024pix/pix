import { expect } from 'chai';

import {
  describeCampaignEnd,
  describeCampaignStart,
  renderBanner,
} from '../../../../../scripts/simulations/run-campaign/campaign-banner.js';
import { buildCampaign, recordCampaignStep } from '../../../../../scripts/simulations/shared/campaigns.js';

const CAMPAIGN = buildCampaign({
  campaignId: 'camp-1',
  createdAt: '2026-12-09T08:00:00.000Z',
  planKey: 'plans/20261203/famille-1.json',
  versionId: 23,
});

describe('Unit | Scripts | Simulations | run-campaign | campaign-banner', function () {
  describe('#renderBanner', function () {
    it('frames the lines in a box as wide as the longest one', function () {
      expect(renderBanner(['CAMPAGNE  camp-1', 'Étape     essai'])).to.equal(
        [
          '╔════════════════════╗',
          '║  CAMPAGNE  camp-1  ║',
          '║  Étape     essai   ║',
          '╚════════════════════╝',
        ].join('\n'),
      );
    });
  });

  describe('#describeCampaignStart', function () {
    it('gives the campaign UUID, its file and the step that runs', function () {
      expect(describeCampaignStart({ campaign: CAMPAIGN, nextStep: CAMPAIGN.nextStep })).to.deep.equal([
        'CAMPAGNE  camp-1',
        'Fichier   rapport/campagnes/20261209/camp-1.json',
        'Étape     essai : Essai : 3 cellules × 10 passations',
      ]);
    });

    it('adds the command on a dry run', function () {
      expect(describeCampaignStart({ campaign: CAMPAIGN, nextStep: CAMPAIGN.nextStep, dryRun: true }).slice(2)).to.deep.equal([
        'À lancer  essai : Essai : 3 cellules × 10 passations',
        'node scripts/simulations/run-campaign/index.js \\',
        '  --campaignId camp-1',
      ]);
    });
  });

  describe('#describeCampaignEnd', function () {
    it('gives the run that ended, then the next step and its command', function () {
      const campaign = recordCampaignStep(
        CAMPAIGN,
        {
          step: 'essai',
          runType: 'simulation',
          runId: 'sim-1',
          status: 'terminee',
          parameters: { from: 0, to: 10, fromAnalysisId: null, reusedSimulationIds: [] },
        },
        '2026-12-09T09:00:00.000Z',
      );

      expect(describeCampaignEnd({ campaign })).to.deep.equal([
        'CAMPAGNE  camp-1',
        'essai sim-1 : terminee',
        'Suivante  analyse-intermediaire : Contrôles préalables de l’essai (analyse intermédiaire)',
        'node scripts/simulations/run-campaign/index.js \\',
        '  --campaignId camp-1',
      ]);
    });
  });
});
