import { expect } from 'chai';

import {
  buildAnalysisManifest,
  buildSimulationManifest,
  completeManifest,
  getRunId,
  markManifestResumed,
} from '../../../../../scripts/simulations/shared/manifests.js';

const SIMULATION_PARAMETERS = {
  simulationId: 'sim-1',
  kind: 'temps-1',
  planName: 'famille-1',
  planHash: 'hash-1',
  versionId: 12,
  from: 0,
  to: 200,
  numberOfCells: 290,
  startedAt: '2026-12-01T10:00:00.000Z',
};

describe('Unit | Scripts | Simulations | shared | manifests', function () {
  describe('#buildSimulationManifest', function () {
    it('builds an in-progress simulation manifest', function () {
      expect(
        buildSimulationManifest({
          ...SIMULATION_PARAMETERS,
          planKey: 'plans/famille-1.json',
          batchSize: 100,
          versionConfiguration: { maximumAssessmentLength: 32 },
          fromAnalysisId: 'ana-1',
        }),
      ).to.deep.equal({
        type: 'simulation',
        simulationId: 'sim-1',
        kind: 'temps-1',
        status: 'en-cours',
        startedAt: '2026-12-01T10:00:00.000Z',
        endedAt: null,
        resumedAt: [],
        planName: 'famille-1',
        planHash: 'hash-1',
        planKey: 'plans/famille-1.json',
        versionId: 12,
        deployedCommit: null,
        versionConfiguration: { maximumAssessmentLength: 32 },
        parameters: {
          from: 0,
          to: 200,
          numberOfCells: 290,
          batchSize: 100,
          capacityFromBank: null,
          capacityFromEarlyStopThreshold: null,
        },
        links: { fromAnalysisId: 'ana-1', reusedSimulationIds: [], reusedPassations: [], campaignId: null },
        outputs: { numberOfPassations: 0, files: [] },
      });
    });

    it('refuses an unknown kind', function () {
      expect(() => buildSimulationManifest({ ...SIMULATION_PARAMETERS, kind: 'temps-3' })).to.throw(/temps-3/);
    });
  });

  describe('#buildSimulationManifest, reuse', function () {
    it('records the reused runs and the cells read from them', function () {
      const reusedPassations = [{ simulationId: 'sim-old', cellKeys: ['capacity=0'] }];

      const manifest = buildSimulationManifest({
        ...SIMULATION_PARAMETERS,
        reusedSimulationIds: ['sim-old'],
        reusedPassations,
      });

      expect(manifest.links).to.deep.equal({
        fromAnalysisId: null,
        reusedSimulationIds: ['sim-old'],
        reusedPassations,
        campaignId: null,
      });
      expect(manifest.links.reusedPassations[0].cellKeys).not.to.equal(reusedPassations[0].cellKeys);
    });
  });

  describe('#buildAnalysisManifest', function () {
    it('builds an in-progress analysis manifest, without sharing its inputs', function () {
      const simulationIds = ['sim-1', 'sim-2'];
      const thresholds = { bias: 0.25 };

      const manifest = buildAnalysisManifest({
        analysisId: 'ana-1',
        stage: 'finale',
        simulationIds,
        thresholds,
        startedAt: '2026-12-01T12:00:00.000Z',
      });

      expect(manifest).to.deep.equal({
        type: 'analysis',
        analysisId: 'ana-1',
        stage: 'finale',
        status: 'en-cours',
        startedAt: '2026-12-01T12:00:00.000Z',
        endedAt: null,
        links: {
          simulationIds: ['sim-1', 'sim-2'],
          referenceAnalysisId: null,
          referenceSimulationIds: [],
          tuningAnalysisId: null,
          campaignId: null,
        },
        thresholds: { bias: 0.25 },
        outputs: { files: [], summary: null },
      });
      expect(manifest.links.simulationIds).not.to.equal(simulationIds);
      expect(manifest.thresholds).not.to.equal(thresholds);
    });

    it('refuses an unknown stage', function () {
      expect(() =>
        buildAnalysisManifest({ analysisId: 'a', stage: 'autre', simulationIds: [], thresholds: {}, startedAt: '' }),
      ).to.throw(/autre/);
    });
  });

  describe('#completeManifest', function () {
    it('sets the final status and merges outputs, without modifying the manifest', function () {
      const manifest = buildSimulationManifest({ ...SIMULATION_PARAMETERS, fromAnalysisId: 'ana-1' });

      const completedManifest = completeManifest(manifest, {
        status: 'terminee',
        endedAt: '2026-12-01T11:00:00.000Z',
        outputs: { numberOfPassations: 58_000, files: ['file-1'] },
      });

      expect(completedManifest.status).to.equal('terminee');
      expect(completedManifest.endedAt).to.equal('2026-12-01T11:00:00.000Z');
      expect(completedManifest.outputs).to.deep.equal({ numberOfPassations: 58_000, files: ['file-1'] });
      expect(completedManifest.links).to.deep.equal({
        fromAnalysisId: 'ana-1',
        reusedSimulationIds: [],
        reusedPassations: [],
        campaignId: null,
      });
      expect(manifest.status).to.equal('en-cours');
      expect(manifest.outputs.files).to.be.empty;
    });

    it('refuses a non-final status', function () {
      const manifest = buildSimulationManifest(SIMULATION_PARAMETERS);

      expect(() => completeManifest(manifest, { status: 'en-cours', endedAt: '' })).to.throw(/en-cours/);
    });
  });

  describe('#markManifestResumed', function () {
    it('keeps the UUID, goes back in progress and records the resumption', function () {
      const interruptedManifest = completeManifest(buildSimulationManifest(SIMULATION_PARAMETERS), {
        status: 'interrompue',
        endedAt: '2026-12-01T10:30:00.000Z',
      });

      const resumedManifest = markManifestResumed(interruptedManifest, { resumedAt: '2026-12-01T13:00:00.000Z' });

      expect(resumedManifest.simulationId).to.equal('sim-1');
      expect(resumedManifest.status).to.equal('en-cours');
      expect(resumedManifest.endedAt).to.be.null;
      expect(resumedManifest.resumedAt).to.deep.equal(['2026-12-01T13:00:00.000Z']);
      expect(interruptedManifest.resumedAt).to.be.empty;
    });
  });

  describe('#getRunId', function () {
    it('returns the UUID of a simulation or an analysis', function () {
      expect(getRunId({ type: 'simulation', simulationId: 'sim-1' })).to.equal('sim-1');
      expect(getRunId({ type: 'analysis', analysisId: 'ana-1' })).to.equal('ana-1');
    });
  });
});
