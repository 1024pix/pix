import { expect } from 'chai';

import {
  buildReport,
  buildReportIndex,
  findInconsistencies,
} from '../../../../../scripts/simulations/report-simulations/report.js';
import {
  buildAnalysisManifest,
  buildSimulationManifest,
  completeManifest,
} from '../../../../../scripts/simulations/shared/manifests.js';

function buildCompletedSimulation({ simulationId, startedAt, planHash = 'hash-1', versionId = 12, ...rest }) {
  return completeManifest(
    buildSimulationManifest({
      simulationId,
      kind: 'temps-1',
      planName: 'famille-1',
      planHash,
      versionId,
      from: 0,
      to: 200,
      numberOfCells: 290,
      startedAt,
      ...rest,
    }),
    { status: 'terminee', endedAt: startedAt, outputs: { numberOfPassations: 58_000 } },
  );
}

function buildCompletedAnalysis({ analysisId, stage = 'finale', simulationIds, startedAt, referenceAnalysisId }) {
  return completeManifest(
    buildAnalysisManifest({ analysisId, stage, simulationIds, referenceAnalysisId, thresholds: {}, startedAt }),
    { status: 'terminee', endedAt: startedAt },
  );
}

const FIRST_ROUND = buildCompletedSimulation({ simulationId: 'sim-t1', startedAt: '2026-12-01T08:00:00.000Z' });
const INTERMEDIATE_ANALYSIS = buildCompletedAnalysis({
  analysisId: 'ana-int',
  stage: 'intermediaire',
  simulationIds: ['sim-t1'],
  startedAt: '2026-12-01T09:00:00.000Z',
});
const SECOND_ROUND = buildCompletedSimulation({
  simulationId: 'sim-t2',
  kind: 'temps-2',
  fromAnalysisId: 'ana-int',
  startedAt: '2026-12-01T10:00:00.000Z',
});
const FINAL_ANALYSIS = buildCompletedAnalysis({
  analysisId: 'ana-fin',
  simulationIds: ['sim-t1', 'sim-t2'],
  startedAt: '2026-12-01T11:00:00.000Z',
});
const FAMILY_2_ANALYSIS = buildCompletedAnalysis({
  analysisId: 'ana-f2',
  simulationIds: [],
  referenceAnalysisId: 'ana-fin',
  startedAt: '2026-12-01T12:00:00.000Z',
});

const CONSISTENT_MANIFESTS = [FIRST_ROUND, INTERMEDIATE_ANALYSIS, SECOND_ROUND, FINAL_ANALYSIS, FAMILY_2_ANALYSIS];
const NOW = '2026-12-01T13:00:00.000Z';

function findRow(rows, runId) {
  return rows.find((row) => row.id === runId);
}

describe('Unit | Scripts | Simulations | report-simulations | report', function () {
  describe('#buildReportIndex', function () {
    it('lists runs, most recent first', function () {
      const reportIndex = buildReportIndex(CONSISTENT_MANIFESTS);

      expect(reportIndex.simulations.map((row) => row.id)).to.deep.equal(['sim-t2', 'sim-t1']);
      expect(reportIndex.analyses.map((row) => row.id)).to.deep.equal(['ana-f2', 'ana-fin', 'ana-int']);
    });

    it('rebuilds the links between runs in both directions', function () {
      const reportIndex = buildReportIndex(CONSISTENT_MANIFESTS);

      expect(findRow(reportIndex.simulations, 'sim-t1').links).to.deep.equal({
        fromAnalysisId: null,
        reusedSimulationIds: [],
        reusedBySimulationIds: [],
        readByAnalysisIds: ['ana-int', 'ana-fin'],
      });
      expect(findRow(reportIndex.simulations, 'sim-t2').links.fromAnalysisId).to.equal('ana-int');
      expect(findRow(reportIndex.analyses, 'ana-int').links.triggeredSimulationIds).to.deep.equal(['sim-t2']);
      expect(findRow(reportIndex.analyses, 'ana-fin').links.referencedByAnalysisIds).to.deep.equal(['ana-f2']);
      expect(findRow(reportIndex.analyses, 'ana-f2').links.referenceAnalysisId).to.equal('ana-fin');
    });

    it('gives analyses the plans and versions of the runs they read', function () {
      const analysisRow = findRow(buildReportIndex(CONSISTENT_MANIFESTS).analyses, 'ana-fin');

      expect(analysisRow.planNames).to.deep.equal(['famille-1']);
      expect(analysisRow.versionIds).to.deep.equal([12]);
    });

    it('does not modify the manifests', function () {
      const manifests = structuredClone(CONSISTENT_MANIFESTS);

      buildReportIndex(manifests);

      expect(manifests).to.deep.equal(CONSISTENT_MANIFESTS);
    });
  });

  describe('#findInconsistencies', function () {
    it('finds nothing in consistent runs', function () {
      expect(findInconsistencies(buildReportIndex(CONSISTENT_MANIFESTS), NOW)).to.be.empty;
    });

    it('finds an analysis citing a missing simulation run', function () {
      const manifests = [SECOND_ROUND, INTERMEDIATE_ANALYSIS, FINAL_ANALYSIS];

      const inconsistencies = findInconsistencies(buildReportIndex(manifests), NOW);

      expect(inconsistencies).to.have.lengthOf(2);
      expect(inconsistencies.map(({ kind, runId }) => `${kind}:${runId}`)).to.have.members([
        'lancement-absent:ana-int',
        'lancement-absent:ana-fin',
      ]);
      expect(inconsistencies[0].message).to.contain('sim-t1');
    });

    it('links a run to the runs it reuses, and finds a missing reused run', function () {
      const reusingRun = buildCompletedSimulation({
        simulationId: 'sim-new',
        planHash: 'hash-2',
        reusedSimulationIds: ['sim-t1', 'sim-gone'],
        startedAt: '2026-12-02T08:00:00.000Z',
      });

      const reportIndex = buildReportIndex([FIRST_ROUND, reusingRun]);
      const inconsistencies = findInconsistencies(reportIndex, NOW);

      expect(findRow(reportIndex.simulations, 'sim-new').links.reusedSimulationIds).to.deep.equal([
        'sim-t1',
        'sim-gone',
      ]);
      expect(findRow(reportIndex.simulations, 'sim-t1').links.reusedBySimulationIds).to.deep.equal(['sim-new']);
      expect(inconsistencies.map(({ kind, runId, message }) => `${kind}:${runId}:${message}`)).to.deep.equal([
        'lancement-absent:sim-new:Cite un lancement absent (lancement réutilisé) : sim-gone',
      ]);
    });

    it('finds a missing reference analysis and a missing triggering analysis', function () {
      const manifests = [FIRST_ROUND, SECOND_ROUND, FAMILY_2_ANALYSIS];

      const inconsistencies = findInconsistencies(buildReportIndex(manifests), NOW);

      expect(inconsistencies.map(({ runId }) => runId)).to.have.members(['ana-f2', 'sim-t2']);
    });

    it('finds a run still in progress for too long', function () {
      const staleRun = buildSimulationManifest({
        simulationId: 'sim-stale',
        kind: 'essai',
        planName: 'famille-1',
        planHash: 'hash-1',
        versionId: 12,
        from: 0,
        to: 10,
        numberOfCells: 3,
        startedAt: '2026-11-29T08:00:00.000Z',
      });
      const recentRun = { ...staleRun, simulationId: 'sim-recent', startedAt: '2026-12-01T12:00:00.000Z' };
      const recentlyResumedRun = {
        ...staleRun,
        simulationId: 'sim-resumed',
        resumedAt: ['2026-11-30T08:00:00.000Z', '2026-12-01T12:00:00.000Z'],
      };

      const inconsistencies = findInconsistencies(buildReportIndex([staleRun, recentRun, recentlyResumedRun]), NOW);

      expect(inconsistencies).to.deep.equal([
        {
          kind: 'lancement-bloque',
          runId: 'sim-stale',
          message:
            'Lancement en cours depuis plus de 24 h (démarré ou repris le 2026-11-29T08:00:00.000Z) : probablement interrompu',
        },
      ]);
    });

    it('finds an analysis reading runs of different plans or versions', function () {
      const otherPlanRun = buildCompletedSimulation({
        simulationId: 'sim-other',
        planHash: 'hash-2',
        versionId: 13,
        startedAt: '2026-12-01T08:30:00.000Z',
      });
      const mixedAnalysis = buildCompletedAnalysis({
        analysisId: 'ana-mixed',
        simulationIds: ['sim-t1', 'sim-other'],
        startedAt: '2026-12-01T09:00:00.000Z',
      });

      const inconsistencies = findInconsistencies(buildReportIndex([FIRST_ROUND, otherPlanRun, mixedAnalysis]), NOW);

      expect(inconsistencies.map(({ kind }) => kind)).to.deep.equal(['plans-differents', 'versions-differentes']);
    });
  });

  describe('#buildReport', function () {
    it('gathers generation date, index and inconsistencies', function () {
      const report = buildReport(CONSISTENT_MANIFESTS, NOW);

      expect(report.generatedAt).to.equal(NOW);
      expect(report.simulations).to.have.lengthOf(2);
      expect(report.analyses).to.have.lengthOf(3);
      expect(report.inconsistencies).to.be.empty;
    });
  });
});
