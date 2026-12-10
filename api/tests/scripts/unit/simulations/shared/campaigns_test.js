import { expect } from 'chai';

import {
  buildCampaign,
  buildCampaignKey,
  describeNextStep,
  findCampaignKey,
  recordCampaignStep,
  toAnalysisStep,
  toSimulationStep,
} from '../../../../../scripts/simulations/shared/campaigns.js';

const CAMPAIGN = buildCampaign({
  campaignId: 'camp-1',
  createdAt: '2026-12-09T08:00:00.000Z',
  planKey: 'plans/20261203/famille-1.json',
  versionId: 23,
  batchSize: 100,
  reusedSimulationIds: { firstRound: ['old-1'], secondRound: ['old-2'] },
});

function buildSimulationManifest({
  simulationId,
  kind,
  status = 'terminee',
  from = 0,
  to = 200,
  fromAnalysisId = null,
}) {
  return {
    type: 'simulation',
    simulationId,
    kind,
    status,
    startedAt: '2026-12-09T09:00:00.000Z',
    endedAt: status === 'en-cours' ? null : '2026-12-09T10:00:00.000Z',
    resumedAt: [],
    parameters: { from, to, numberOfCells: 250, batchSize: 100 },
    links: { fromAnalysisId, reusedSimulationIds: [], reusedPassations: [], campaignId: 'camp-1' },
    outputs: { numberOfPassations: 50_000, files: [] },
  };
}

function buildAnalysisManifest({
  analysisId,
  stage,
  simulationIds,
  status = 'terminee',
  summary = { cellsToComplete: 12 },
  referenceSimulationIds = [],
}) {
  return {
    type: 'analysis',
    analysisId,
    stage,
    status,
    startedAt: '2026-12-09T11:00:00.000Z',
    endedAt: '2026-12-09T11:05:00.000Z',
    links: { simulationIds, referenceAnalysisId: null, referenceSimulationIds, campaignId: 'camp-1' },
    outputs: { files: [], summary },
  };
}

function withSteps(steps) {
  return steps.reduce((campaign, step) => recordCampaignStep(campaign, step, '2026-12-09T12:00:00.000Z'), CAMPAIGN);
}

describe('Unit | Scripts | Simulations | shared | campaigns', function () {
  describe('#buildCampaignKey and #findCampaignKey', function () {
    it('files a campaign under its UTC creation date, and finds it by UUID alone', function () {
      const key = buildCampaignKey(CAMPAIGN);

      expect(key).to.equal('rapport/campagnes/20261209/camp-1.json');
      expect(findCampaignKey(['rapport/index.json', key, 'rapport/campagnes/20261210/camp-2.json'], 'camp-1')).to.equal(
        key,
      );
      expect(findCampaignKey(['rapport/campagnes/20261209/camp-10.json'], 'camp-1')).to.be.null;
    });
  });

  describe('#recordCampaignStep', function () {
    it('adds a new run, updates a recorded one in place, and recomputes the next step', function () {
      const started = withSteps([
        toSimulationStep(buildSimulationManifest({ simulationId: 'sim-1', kind: 'essai', status: 'en-cours' })),
      ]);
      const ended = recordCampaignStep(
        started,
        toSimulationStep(buildSimulationManifest({ simulationId: 'sim-1', kind: 'essai' })),
        '2026-12-09T13:00:00.000Z',
      );

      expect(started.nextStep.waiting).to.be.true;
      expect(ended.steps).to.have.lengthOf(1);
      expect(ended.steps[0]).to.deep.include({ runId: 'sim-1', status: 'terminee' });
      expect(ended.updatedAt).to.equal('2026-12-09T13:00:00.000Z');
      expect(ended.nextStep.step).to.equal('analyse-intermediaire');
      expect(CAMPAIGN.steps).to.be.empty;
    });
  });

  describe('#describeNextStep', function () {
    it('starts with the essai, with the same command at every step', function () {
      expect(CAMPAIGN.nextStep).to.deep.equal({
        step: 'essai',
        description: 'Essai : 3 cellules × 10 passations',
        waiting: false,
        run: {
          type: 'simulation',
          options: {
            versionId: 23,
            planKey: 'plans/20261203/famille-1.json',
            kind: 'essai',
            from: 0,
            to: 10,
            smokeTest: true,
          },
        },
        command: 'node scripts/simulations/run-campaign/index.js --campaignId camp-1',
      });
    });

    it('chains essai, its analysis, temps 1, intermediate analysis, temps 2 and final analysis', function () {
      const essai = toSimulationStep(buildSimulationManifest({ simulationId: 'sim-essai', kind: 'essai', to: 10 }));
      const essaiAnalysis = toAnalysisStep(
        buildAnalysisManifest({ analysisId: 'ana-essai', stage: 'intermediaire', simulationIds: ['sim-essai'] }),
      );
      const firstRound = toSimulationStep(buildSimulationManifest({ simulationId: 'sim-t1', kind: 'temps-1' }));
      const intermediate = toAnalysisStep(
        buildAnalysisManifest({ analysisId: 'ana-t1', stage: 'intermediaire', simulationIds: ['sim-t1'] }),
      );
      const secondRound = toSimulationStep(
        buildSimulationManifest({
          simulationId: 'sim-t2',
          kind: 'temps-2',
          from: 200,
          to: 500,
          fromAnalysisId: 'ana-t1',
        }),
      );
      const finalAnalysis = toAnalysisStep(
        buildAnalysisManifest({ analysisId: 'ana-finale', stage: 'finale', simulationIds: ['sim-t1', 'sim-t2'] }),
      );

      expect(withSteps([essai]).nextStep.run).to.deep.equal({
        type: 'analysis',
        options: { stage: 'intermediaire', simulationIds: 'sim-essai' },
      });
      expect(withSteps([essai, essaiAnalysis]).nextStep.run.options).to.deep.equal({
        versionId: 23,
        planKey: 'plans/20261203/famille-1.json',
        kind: 'temps-1',
        from: 0,
        to: 200,
        smokeTest: false,
        batchSize: 100,
        reuseSimulationIds: 'old-1',
      });
      expect(withSteps([essai, essaiAnalysis, firstRound]).nextStep.run.options).to.deep.equal({
        stage: 'intermediaire',
        simulationIds: 'sim-t1',
      });
      expect(withSteps([essai, essaiAnalysis, firstRound, intermediate]).nextStep.run.options).to.deep.include({
        kind: 'temps-2',
        from: 200,
        to: 500,
        fromAnalysisId: 'ana-t1',
        reuseSimulationIds: 'old-2',
      });
      expect(
        withSteps([essai, essaiAnalysis, firstRound, intermediate, secondRound]).nextStep.run.options,
      ).to.deep.equal({
        stage: 'finale',
        simulationIds: 'sim-t1,sim-t2',
      });
      expect(
        withSteps([essai, essaiAnalysis, firstRound, intermediate, secondRound, finalAnalysis]).nextStep,
      ).to.deep.equal({
        step: null,
        description: 'Campagne terminée : résultats dans analyses/ana-finale/rapport.html',
        waiting: false,
        run: null,
        command: null,
      });
    });

    it('resumes an interrupted simulation under its UUID, with its own options', function () {
      const interrupted = toSimulationStep(
        buildSimulationManifest({
          simulationId: 'sim-t2',
          kind: 'temps-2',
          status: 'interrompue',
          from: 200,
          to: 500,
          fromAnalysisId: 'ana-t1',
        }),
      );

      const nextStep = withSteps([interrupted]).nextStep;

      expect(nextStep).to.deep.include({ step: 'temps-2', waiting: false });
      expect(nextStep.run.options).to.deep.include({
        kind: 'temps-2',
        from: 200,
        to: 500,
        fromAnalysisId: 'ana-t1',
        resumeSimulationId: 'sim-t2',
      });
      expect(nextStep.run.options).not.to.have.property('reuseSimulationIds');
    });

    it('runs again an interrupted analysis, and waits for a step in progress', function () {
      const interruptedAnalysis = toAnalysisStep(
        buildAnalysisManifest({
          analysisId: 'ana-t1',
          stage: 'intermediaire',
          simulationIds: ['sim-t1'],
          status: 'interrompue',
        }),
      );
      const inProgress = toSimulationStep(
        buildSimulationManifest({ simulationId: 'sim-t1', kind: 'temps-1', status: 'en-cours' }),
      );

      expect(withSteps([interruptedAnalysis]).nextStep.run).to.deep.equal({
        type: 'analysis',
        options: { stage: 'intermediaire', simulationIds: 'sim-t1' },
      });
      expect(withSteps([inProgress]).nextStep).to.deep.include({ step: 'temps-1', waiting: true });
      expect(withSteps([inProgress]).nextStep.run.options.resumeSimulationId).to.equal('sim-t1');
    });

    it('starts the second round where the first one ended, without batch size when the campaign has none', function () {
      const campaign = buildCampaign({
        campaignId: 'camp-2',
        createdAt: '2026-12-09T08:00:00.000Z',
        planKey: 'plan.json',
        versionId: 23,
        rounds: { firstRoundTo: 2, secondRoundTo: 4 },
      });
      const firstRound = toSimulationStep(buildSimulationManifest({ simulationId: 'sim-t1', kind: 'temps-1', to: 2 }));
      const intermediate = toAnalysisStep(
        buildAnalysisManifest({ analysisId: 'ana-t1', stage: 'intermediaire', simulationIds: ['sim-t1'] }),
      );

      const nextStep = describeNextStep(
        [firstRound, intermediate].reduce((current, step) => recordCampaignStep(current, step, 'now'), campaign),
      );

      expect(nextStep.run.options).to.deep.equal({
        versionId: 23,
        planKey: 'plan.json',
        kind: 'temps-2',
        from: 2,
        to: 4,
        smokeTest: false,
        fromAnalysisId: 'ana-t1',
      });
    });
  });

  describe('family 2: complement of the family 1 twins', function () {
    const FAMILY_2_CAMPAIGN = buildCampaign({
      campaignId: 'camp-2',
      createdAt: '2026-12-10T08:00:00.000Z',
      planKey: 'plans/20261210/famille-2.json',
      versionId: 23,
      reference: { analysisId: 'ana-f1', planKey: 'plans/20261203/famille-1.json' },
    });

    function withFamily2Steps({ referenceCellsToComplete }) {
      const firstRound = toSimulationStep(buildSimulationManifest({ simulationId: 'sim-t1', kind: 'temps-1' }));
      const intermediate = toAnalysisStep(
        buildAnalysisManifest({
          analysisId: 'ana-t1',
          stage: 'intermediaire',
          simulationIds: ['sim-t1'],
          summary: { cellsToComplete: 5, referenceCellsToComplete },
        }),
      );
      const secondRound = toSimulationStep(
        buildSimulationManifest({
          simulationId: 'sim-t2',
          kind: 'temps-2',
          from: 200,
          to: 500,
          fromAnalysisId: 'ana-t1',
        }),
      );
      return [firstRound, intermediate, secondRound].reduce(
        (campaign, step) => recordCampaignStep(campaign, step, '2026-12-10T12:00:00.000Z'),
        FAMILY_2_CAMPAIGN,
      );
    }

    it('completes the family 1 twins with the family 1 plan after the second round', function () {
      const { nextStep } = withFamily2Steps({ referenceCellsToComplete: 3 });

      expect(nextStep.step).to.equal('complement-appariement');
      expect(nextStep.run.options).to.deep.equal({
        versionId: 23,
        planKey: 'plans/20261203/famille-1.json',
        kind: 'complement-appariement',
        from: 200,
        to: 500,
        smokeTest: false,
        fromAnalysisId: 'ana-t1',
      });
    });

    it('gives the target count of the second round to the intermediate analysis', function () {
      const firstRound = toSimulationStep(buildSimulationManifest({ simulationId: 'sim-t1', kind: 'temps-1' }));

      const { nextStep } = recordCampaignStep(FAMILY_2_CAMPAIGN, firstRound, '2026-12-10T12:00:00.000Z');

      expect(nextStep.run.options).to.deep.equal({
        stage: 'intermediaire',
        simulationIds: 'sim-t1',
        referenceTargetCount: 500,
      });
    });

    it('goes straight to the final analysis when no twin is to complete', function () {
      const { nextStep } = withFamily2Steps({ referenceCellsToComplete: 0 });

      expect(nextStep.step).to.equal('analyse-finale');
      expect(nextStep.run.options).to.deep.equal({ stage: 'finale', simulationIds: 'sim-t1,sim-t2' });
    });

    it('gives the complement to the final analysis, and keeps it when the analysis is run again', function () {
      const complement = toSimulationStep(
        buildSimulationManifest({
          simulationId: 'sim-f1',
          kind: 'complement-appariement',
          from: 200,
          to: 500,
          fromAnalysisId: 'ana-t1',
        }),
      );
      const afterComplement = recordCampaignStep(
        withFamily2Steps({ referenceCellsToComplete: 3 }),
        complement,
        '2026-12-10T13:00:00.000Z',
      );
      const interruptedFinal = recordCampaignStep(
        afterComplement,
        toAnalysisStep(
          buildAnalysisManifest({
            analysisId: 'ana-final',
            stage: 'finale',
            simulationIds: ['sim-t1', 'sim-t2'],
            referenceSimulationIds: ['sim-f1'],
            status: 'interrompue',
          }),
        ),
        '2026-12-10T14:00:00.000Z',
      );

      expect(afterComplement.nextStep.run.options).to.deep.equal({
        stage: 'finale',
        simulationIds: 'sim-t1,sim-t2',
        referenceSimulationIds: 'sim-f1',
      });
      expect(interruptedFinal.nextStep.run.options).to.deep.equal(afterComplement.nextStep.run.options);
    });

    it('resumes an interrupted complement with the family 1 plan', function () {
      const interruptedComplement = toSimulationStep(
        buildSimulationManifest({
          simulationId: 'sim-f1',
          kind: 'complement-appariement',
          status: 'interrompue',
          from: 200,
          to: 500,
          fromAnalysisId: 'ana-t1',
        }),
      );

      const { nextStep } = recordCampaignStep(
        withFamily2Steps({ referenceCellsToComplete: 3 }),
        interruptedComplement,
        '2026-12-10T13:00:00.000Z',
      );

      expect(nextStep.run.options).to.deep.include({
        planKey: 'plans/20261203/famille-1.json',
        resumeSimulationId: 'sim-f1',
        fromAnalysisId: 'ana-t1',
      });
    });

    it('never completes family 1 in a family 1 campaign', function () {
      const firstRound = toSimulationStep(buildSimulationManifest({ simulationId: 'sim-t1', kind: 'temps-1' }));
      const intermediate = toAnalysisStep(
        buildAnalysisManifest({
          analysisId: 'ana-t1',
          stage: 'intermediaire',
          simulationIds: ['sim-t1'],
          summary: { cellsToComplete: 5, referenceCellsToComplete: 3 },
        }),
      );
      const secondRound = toSimulationStep(
        buildSimulationManifest({
          simulationId: 'sim-t2',
          kind: 'temps-2',
          from: 200,
          to: 500,
          fromAnalysisId: 'ana-t1',
        }),
      );

      expect(withSteps([firstRound, intermediate, secondRound]).nextStep.step).to.equal('analyse-finale');
    });
  });
});
