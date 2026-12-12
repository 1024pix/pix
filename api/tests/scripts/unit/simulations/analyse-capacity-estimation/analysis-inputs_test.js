import { expect } from 'chai';

import {
  assertConsistentRuns,
  assertNoDuplicatePassations,
  findDuplicatePassations,
  parseSimulationIds,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/analysis-inputs.js';

function buildManifest({
  simulationId,
  status = 'terminee',
  planHash = 'hash-1',
  planName = 'famille-1',
  versionId = 23,
}) {
  return { simulationId, status, planHash, planName, versionId };
}

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | analysis-inputs', function () {
  describe('#parseSimulationIds', function () {
    it('splits, trims and removes duplicates', function () {
      expect(parseSimulationIds(' sim-1, sim-2 ,sim-1,')).to.deep.equal(['sim-1', 'sim-2']);
    });

    it('refuses an empty list', function () {
      expect(() => parseSimulationIds(' , ')).to.throw('--simulationIds expects at least one simulation run UUID');
    });
  });

  describe('#assertConsistentRuns', function () {
    it('gives plan and version of consistent runs', function () {
      expect(
        assertConsistentRuns([buildManifest({ simulationId: 'sim-1' }), buildManifest({ simulationId: 'sim-2' })]),
      ).to.deep.equal({
        planName: 'famille-1',
        planHash: 'hash-1',
        planKeys: [],
        versionId: 23,
        reusedSimulationIds: [],
      });
    });

    it('accepts runs that reuse the passations of a run of another plan, and lists the reused runs', function () {
      const reusingManifest = {
        ...buildManifest({ simulationId: 'sim-2' }),
        links: { reusedPassations: [{ simulationId: 'sim-old', cellKeys: ['capacity=0'] }] },
      };

      expect(assertConsistentRuns([buildManifest({ simulationId: 'sim-1' }), reusingManifest])).to.deep.include({
        planHash: 'hash-1',
        reusedSimulationIds: ['sim-old'],
      });
    });

    it('lists the keys of the plan on the bucket, once', function () {
      const manifests = [
        { ...buildManifest({ simulationId: 'sim-1' }), planKey: 'plans/famille-1.json' },
        { ...buildManifest({ simulationId: 'sim-2' }), planKey: 'plans/famille-1.json' },
        buildManifest({ simulationId: 'sim-3' }),
      ];

      expect(assertConsistentRuns(manifests).planKeys).to.deep.equal(['plans/famille-1.json']);
    });

    it('refuses runs that are not completed', function () {
      expect(() =>
        assertConsistentRuns([
          buildManifest({ simulationId: 'sim-1' }),
          buildManifest({ simulationId: 'sim-2', status: 'interrompue' }),
        ]),
      ).to.throw('Runs not completed, resume them before the analysis: sim-2 (interrompue)');
    });

    it('refuses runs of different plans or versions', function () {
      expect(() =>
        assertConsistentRuns([
          buildManifest({ simulationId: 'sim-1' }),
          buildManifest({ simulationId: 'sim-2', planHash: 'hash-2', planName: 'famille-2' }),
        ]),
      ).to.throw('Runs of different plans: sim-1=famille-1, sim-2=famille-2');
      expect(() =>
        assertConsistentRuns([
          buildManifest({ simulationId: 'sim-1' }),
          buildManifest({ simulationId: 'sim-2', versionId: 24 }),
        ]),
      ).to.throw('Runs of different versions: 23, 24');
    });
  });

  describe('#findDuplicatePassations', function () {
    it('lists the passations read more than once, per cell', function () {
      const passationFeatures = [
        { cellKey: 'capacity=0', passationIndex: 0 },
        { cellKey: 'capacity=0', passationIndex: 1 },
        { cellKey: 'capacity=1', passationIndex: 0 },
        { cellKey: 'capacity=0', passationIndex: 1 },
      ];

      expect(findDuplicatePassations(passationFeatures)).to.deep.equal(['capacity=0#1']);
    });
  });

  describe('#assertNoDuplicatePassations', function () {
    it('accepts runs with disjoint passation ranges', function () {
      const temps1 = [0, 1].map((passationIndex) => ({ cellKey: 'capacity=0', passationIndex }));
      const temps2 = [2, 3].map((passationIndex) => ({ cellKey: 'capacity=0', passationIndex }));

      expect(() => assertNoDuplicatePassations([...temps1, ...temps2])).not.to.throw();
    });

    it('refuses runs whose passation ranges overlap', function () {
      const temps1 = [0, 1, 2].map((passationIndex) => ({ cellKey: 'capacity=0', passationIndex }));
      const smokeTest = [0, 1].map((passationIndex) => ({ cellKey: 'capacity=0', passationIndex }));

      expect(() => assertNoDuplicatePassations([...temps1, ...smokeTest])).to.throw(
        '2 passations read more than once (overlapping passation ranges between runs), e.g. capacity=0#0, capacity=0#1',
      );
    });
  });
});
