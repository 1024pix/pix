import { expect } from 'chai';

import {
  buildFamily2ChartSpecs,
  buildFamily2HypothesisDefinitions,
  buildFamily2IndicatorDefinitions,
  describeProfileDecision,
  findFamily2PassationsToConclude,
  listFamily2UndecidedFailures,
  renderFamily2ResultsHtml,
  summarizeFamily2Run,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/family-2-results-html.js';
import { formatSetting } from '../../../../../scripts/simulations/analyse-capacity-estimation/simulation-parameters-html.js';
import {
  FAMILY_2_RULES_VERSION,
  FAMILY_2_THRESHOLDS,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/thresholds.js';
import { buildFamily2CellStatistics as buildCellStatistics } from '../helpers/family-2-fixtures.js';

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | family-2-results-html', function () {
  describe('#renderFamily2ResultsHtml', function () {
    const results = {
      analysisId: 'ana-2',
      rulesVersion: FAMILY_2_RULES_VERSION,
      planName: 'famille-2',
      versionId: 23,
      positions: [4],
      referenceAnalysisId: 'ana-1',
      referenceSimulationIds: [],
      simulationIds: ['sim-2'],
      thresholds: FAMILY_2_THRESHOLDS,
      profiles: [
        {
          targetProfileId: '<profil>',
          numberOfSkills: 3,
          acceptable: true,
          heldRange: [0, 1],
          referenceRange: [0, 1],
          failures: [{ capacity: 2, failedHypotheses: ['H2.3'], insideReferenceRange: false }],
        },
      ],
      cells: [buildCellStatistics({ capacity: 0 }), buildCellStatistics({ capacity: 1 })],
    };
    const preliminaryChecks = {
      numberOfPassations: 8,
      shortPassations: { share: 0 },
      competenceGap: { share: 0 },
      pairing: { numberOfPairs: 8, unpairedPassations: 0, seedMismatches: 0, cellKeysWithAnomaly: [] },
    };

    it('enlarges a chart on click, with its title and keys, and exports it as PNG or SVG', function () {
      const html = renderFamily2ResultsHtml({ results, preliminaryChecks, generatedAt: '2026-12-10T10:00:00.000Z' });

      expect(html).to.contain('<dialog class="chart-dialog" id="chart-dialog">');
      expect(html).to.match(/<div class="chart" id="chart-[a-z-]+" data-title="[^"]+"><\/div>/);
      expect(html).to.contain('id="key-chart-');
      expect(html).to.contain('actions: { export: true, source: false, compiled: false, editor: false }');
      expect(html).to.contain('moveTooltipTo(chartDialog)');
      // axes and legends in the colours of the page theme (dark included)
      expect(html).to.contain('config: vegaConfig()');
    });

    it('builds one chart per indicator (I1 to I5) and the difficulty of the imposed challenges', function () {
      expect(buildFamily2ChartSpecs(results).map(({ id }) => id)).to.deep.equal([
        'chart-served',
        'chart-cost',
        'chart-coverage',
        'chart-skills-seen',
        'chart-causes',
        'chart-difficulty',
      ]);
    });

    it('draws every chart with a fixed size and without facet (a container width cannot be faceted)', function () {
      buildFamily2ChartSpecs(results).forEach(({ spec }) => {
        expect(spec).to.include({ width: 640, height: 260 });
        expect(JSON.stringify(spec)).not.to.contain('"column"');
      });
    });

    it('summarizes what was done: capacities, volume, completed cells, pairs, settings', function () {
      const runSummary = summarizeFamily2Run({
        results: {
          ...results,
          configuration: { grid: { initialCapacity: [-3], variationPercent: [0.5] } },
          cells: [{ ...buildCellStatistics({ capacity: 1 }), n: 500 }, buildCellStatistics({ capacity: 0 })],
        },
        preliminaryChecks,
      });

      expect(runSummary).to.deep.equal({
        capacities: [0, 1],
        numberOfCells: 2,
        numberOfPassations: 8,
        maximumPassationsPerCell: 500,
        completedCells: 1,
        numberOfPairs: 8,
        settings: { initialCapacity: [-3], variationPercent: [0.5] },
      });
    });

    it('describes the three hypotheses and the five indicators of the family sheet', function () {
      expect(buildFamily2HypothesisDefinitions(FAMILY_2_THRESHOLDS).map(({ hypothesis }) => hypothesis)).to.deep.equal([
        'H2.1',
        'H2.2',
        'H2.3',
      ]);
      expect(buildFamily2IndicatorDefinitions().map(({ indicator }) => indicator)).to.deep.equal([
        'I1',
        'I2',
        'I3',
        'I4',
        'I5',
      ]);
    });

    it('organises the page like the family 1 one: tabs, how to read it, a key per chart', function () {
      const html = renderFamily2ResultsHtml({ results, preliminaryChecks, generatedAt: '2026-12-10T10:00:00.000Z' });

      expect(html).to.contain('1. Résumé').and.to.contain('2. Synthèse et contrôles').and.to.contain('4. Graphiques');
      expect(html).to.contain('Ce qui a été fait').and.to.contain('Comment lire ce rapport');
      expect(html.match(/<strong>Clés de lecture<\/strong>/g)).to.have.lengthOf(6);
    });

    it('renders the profiles and the cells, with escaped values', function () {
      const html = renderFamily2ResultsHtml({ results, preliminaryChecks, generatedAt: '2026-12-10T10:00:00.000Z' });

      expect(html).to.contain('&lt;profil&gt;');
      expect(html).not.to.contain('<td><profil></td>');
      expect(html).to.contain('0 à 1');
      expect(html).to.contain('bande de validité de la famille 1').and.to.contain('2 : H2.3 (hors bande)');
      expect(html).to.contain('θ = 2 : H2.3 (calibration)');
      expect(html).to.contain('75 %');
      expect(html).not.to.contain('Appariement incomplet');
    });

    it('shows the fixed and varying parameters of the run on the summary tab', function () {
      const configuration = {
        locale: 'fr-fr',
        accessibilityAdjustmentNeeded: false,
        fixed: { maximumAssessmentLength: 20, questionNumberToPickFromSkillList: [4, 9] },
        grid: { initialCapacity: [-3], targetProfileId: ['profil-1'], capacity: { from: -4, to: 8, step: 0.5 } },
      };

      const html = renderFamily2ResultsHtml({
        results: { ...results, configuration },
        preliminaryChecks,
        generatedAt: '2026-12-10T10:00:00.000Z',
      });

      expect(html).to.contain('Paramètres fixes').and.to.contain('Paramètres qui varient');
      expect(html).to.contain('Questions imposées depuis une liste d’acquis').and.to.contain('<strong>4, 9</strong>');
      expect(html).to.contain('Profil cible').and.to.contain('de -4 à 8, pas de 0,5');
      expect(html).to.contain('<strong>25</strong>');
      expect(html.indexOf('Paramètres fixes')).to.be.below(html.indexOf('Ce qui a été fait'));
    });

    it('says when the configuration is unknown', function () {
      const html = renderFamily2ResultsHtml({ results, preliminaryChecks, generatedAt: '2026-12-10T10:00:00.000Z' });

      expect(html).to.contain('Configuration de la simulation non disponible');
    });

    it('warns when the results were computed with older rules', function () {
      const currentHtml = renderFamily2ResultsHtml({
        results,
        preliminaryChecks,
        generatedAt: '2026-12-10T10:00:00.000Z',
      });
      const outdatedHtml = renderFamily2ResultsHtml({
        results: { ...results, rulesVersion: '2026-12-09' },
        preliminaryChecks,
        generatedAt: '2026-12-10T10:00:00.000Z',
      });

      expect(currentHtml).not.to.contain('Analyse calculée avec les règles');
      expect(outdatedHtml).to.contain('Analyse calculée avec les règles du 2026-12-09');
    });

    it('warns when the pairing is incomplete', function () {
      const html = renderFamily2ResultsHtml({
        results,
        preliminaryChecks: { ...preliminaryChecks, pairing: { ...preliminaryChecks.pairing, unpairedPassations: 2 } },
        generatedAt: '2026-12-10T10:00:00.000Z',
      });

      expect(html).to.contain('Appariement incomplet');
    });
  });

  describe('#describeProfileDecision', function () {
    const profile = {
      targetProfileId: 'profil-1',
      numberOfSkills: 153,
      acceptable: true,
      heldRange: [-4, 4.5],
      referenceRange: [-4, 4.5],
      failures: [
        { capacity: 5, failedHypotheses: ['H2.2', 'H2.3'], insideReferenceRange: false },
        { capacity: 6, failedHypotheses: ['H2.3'], insideReferenceRange: false },
      ],
    };

    it('gives the verdict, then the band it was judged on and the failures inside and outside it', function () {
      const decision = describeProfileDecision(profile);

      expect(decision.text).to.equal('<strong>profil-1</strong> (153 acquis) : <span class="ok">acceptable</span>');
      expect(decision.details.map(({ text }) => text)).to.deep.equal([
        'Jugé sur la bande de validité de la famille 1 pour le même paramétrage : θ = -4 à 4,5.',
        'Dans la bande : toutes les cellules réussissent.',
        'Hors de la bande (sans effet sur le verdict : la famille 1 n’y tient pas non plus) : 2 cellule(s) en échec.',
        'Plage tenue (H2.1, H2.2 et H2.3 réussies, autour de θ = 0) : θ = -4 à 4,5.',
      ]);
      expect(decision.details[2].details).to.deep.equal([
        { text: 'θ = 5 : H2.2 (coût sur la précision), H2.3 (calibration)' },
        { text: 'θ = 6 : H2.3 (calibration)' },
      ]);
    });

    it('explains why a profile without a family 1 band is not acceptable', function () {
      const decision = describeProfileDecision({
        ...profile,
        acceptable: false,
        referenceRange: null,
        heldRange: null,
      });

      expect(decision.text).to.contain('non acceptable');
      expect(decision.details.map(({ text }) => text)).to.deep.equal([
        'Pas de bande de validité en famille 1 pour ce paramétrage : le profil ne peut pas être jugé acceptable.',
        'Sur toute la grille : 2 cellule(s) en échec.',
        'Plage tenue : aucune, la cellule θ = 0 échoue.',
      ]);
    });

    it('names the setting of the decision when there is one', function () {
      const decision = describeProfileDecision({ ...profile, setting: { initialCapacity: 0, variationPercent: 0.5 } });

      expect(decision.text).to.equal(
        '<strong>profil-1</strong> (153 acquis), départ 0, variationPercent 0,5 : <span class="ok">acceptable</span>',
      );
    });
  });

  describe('#formatSetting', function () {
    it('gives the start and the variationPercent of a setting', function () {
      expect(formatSetting({ initialCapacity: -3, variationPercent: 0.5 })).to.equal('départ -3, variationPercent 0,5');
    });
  });

  describe('#buildFamily2ChartSpecs', function () {
    it('gives each profile and setting its own series, so that the curves of the starts do not merge', function () {
      const chartSpecs = buildFamily2ChartSpecs({
        thresholds: FAMILY_2_THRESHOLDS,
        cells: [-3, 0, 3].map((initialCapacity) => buildCellStatistics({ capacity: 0, initialCapacity })),
      });

      const costChart = chartSpecs.find(({ id }) => id === 'chart-cost');
      const servedChart = chartSpecs.find(({ id }) => id === 'chart-served');
      expect(costChart.spec.data.values.map(({ series }) => series)).to.deep.equal([
        '<profil>, départ -3, variationPercent 0,5',
        '<profil>, départ 0, variationPercent 0,5',
        '<profil>, départ 3, variationPercent 0,5',
      ]);
      expect(servedChart.spec.layer[1].encoding.strokeDash.field).to.equal('setting');
    });
  });

  describe('#listFamily2UndecidedFailures', function () {
    it('gives the failed cells undecided on H2.2 with the passations estimated on their results', function () {
      // mean cost 0.08, half-width 0.04: the interval leaves the margin of 0.1 at four times the 200 pairs
      const undecidedCell = {
        ...buildCellStatistics({ capacity: 5, undecided: true }),
        pairing: { numberOfPairs: 200, unpairedIndexes: [], seedMismatchIndexes: [] },
        costInterval: [0.04, 0.12],
        passed: false,
        failedHypotheses: ['H2.2'],
      };
      const thresholds = { ...FAMILY_2_THRESHOLDS, nonInferiorityMargin: 0.1 };

      const undecidedFailures = listFamily2UndecidedFailures({
        cells: [buildCellStatistics({ capacity: 0 }), undecidedCell],
        thresholds,
      });

      expect(undecidedFailures).to.deep.equal([{ cell: undecidedCell, passationsToConclude: 800 }]);
      // estimate recorded by the analysis, used as is
      expect(
        findFamily2PassationsToConclude({ ...undecidedCell, passationsToDecide: { 'H2.2': 900 } }, thresholds),
      ).to.equal(900);
      expect(findFamily2PassationsToConclude(buildCellStatistics({ capacity: 0 }), thresholds)).to.be.null;
    });
  });
});
