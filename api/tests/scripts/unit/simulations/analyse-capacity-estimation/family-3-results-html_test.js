import { expect } from 'chai';

import {
  buildConfusionMatrix,
  buildFamily3ChartSpecs,
  buildFamily3ChartSpecsBySetting,
  buildFilterTransforms,
  describeSettingDecision,
  describeUndecidedNotice,
  formatConfiguration,
  listEstimatedParameters,
  renderFamily3ResultsHtml,
  sortConfigurationsForReading,
  toSettingView,
  withUndecidedConfigurations,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/family-3-results-html.js';
import { EARLY_STOP_THRESHOLDS } from '../../../../../scripts/simulations/analyse-capacity-estimation/thresholds.js';
import { buildJudgedConfiguration, EARLY_STOP_THRESHOLD } from '../helpers/family-3-fixtures.js';

const START_MINUS_3 = { initialCapacity: -3, variationPercent: 0.5 };
const START_3 = { initialCapacity: 3, variationPercent: 0.5 };

function buildSettingResults({
  setting = START_MINUS_3,
  configurations,
  retainedConfigurationKey = null,
  validationPassed = null,
  undecidedConfigurations = [],
}) {
  return { setting, retainedConfigurationKey, validationPassed, undecidedConfigurations, configurations };
}

// one start by default; `settings` for several
function buildResults({ stage = 'reglage', settings = null, ...settingResults }) {
  return {
    analysisId: 'ana-3',
    stage,
    planName: 'famille-3',
    versionId: 23,
    simulationIds: ['sim-reglage'],
    referenceAnalysisId: 'ana-2',
    tuningAnalysisId: stage === 'reglage' ? null : 'ana-3-reglage',
    thresholds: EARLY_STOP_THRESHOLDS,
    earlyStopThreshold: EARLY_STOP_THRESHOLD,
    settings: settings ?? [buildSettingResults(settingResults)],
  };
}

// the results of the single start, as the charts of a start read them
function buildSettingView(params) {
  const results = buildResults(params);
  return toSettingView(results, results.settings[0]);
}

const PRELIMINARY_CHECKS = {
  numberOfSeriesPassations: 6000,
  numberOfBasePassations: 5000,
  earlyStopThreshold: {
    recordedThetaThreshold: -2.4567,
    recomputedThetaThreshold: -2.4567,
    consistent: true,
    numberOfEasiestChallenges: 40,
  },
  disjointSeries: null,
};

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | family-3-results-html', function () {
  describe('#formatConfiguration and #sortConfigurationsForReading', function () {
    it('labels a configuration, and reads passing configurations first, then by failures spared', function () {
      const configurations = [
        buildJudgedConfiguration({ k: 5, passes: false, meanSparedFailures: 9 }),
        buildJudgedConfiguration({ k: 3, meanSparedFailures: 2 }),
        buildJudgedConfiguration({ k: 4, meanSparedFailures: 6 }),
      ];

      expect(formatConfiguration(configurations[1])).to.equal('k = 3, n_min = 6, 1 − α = 0,95');
      expect(
        sortConfigurationsForReading(configurations).map((configuration) => configuration.earlyStopConsecutiveFailures),
      ).to.deep.equal([4, 3, 5]);
    });
  });

  describe('#listEstimatedParameters', function () {
    it('lists k, n_min and 1 − α with the values tested, sorted', function () {
      const parameters = listEstimatedParameters([
        buildJudgedConfiguration({ k: 5 }),
        buildJudgedConfiguration({ k: 3 }),
        buildJudgedConfiguration({ k: 5 }),
      ]);

      expect(parameters.map(({ name, values }) => [name, values])).to.deep.equal([
        ['earlyStopConsecutiveFailures', [3, 5]],
        ['earlyStopMinimumLength', [6]],
        ['earlyStopConfidence', [0.95]],
      ]);
    });
  });

  describe('#buildConfusionMatrix', function () {
    it('counts stops at θ_seuil − δ as true positives and stops at θ_seuil + δ as false positives', function () {
      const confusionMatrix = buildConfusionMatrix({
        statisticsBelow: { n: 2000, stoppedCount: 1800 },
        statisticsAbove: { n: 2000, stoppedCount: 10 },
      });

      expect(confusionMatrix).to.deep.equal({
        truePositives: 1800,
        falseNegatives: 200,
        falsePositives: 10,
        trueNegatives: 1990,
        sensitivity: 0.9,
        specificity: 0.995,
        precision: 1800 / 1810,
      });
    });

    it('gives no precision when nothing is stopped', function () {
      const confusionMatrix = buildConfusionMatrix({
        statisticsBelow: { n: 10, stoppedCount: 0 },
        statisticsAbove: { n: 10, stoppedCount: 0 },
      });

      expect(confusionMatrix.precision).to.be.null;
    });
  });

  describe('#buildFamily3ChartSpecs', function () {
    it('draws the retained configuration in green, the others in colours without green, with explicit legends and axes', function () {
      const retained = buildJudgedConfiguration({ k: 4 });
      const specs = buildFamily3ChartSpecs(
        buildSettingView({
          configurations: [
            buildJudgedConfiguration({ k: 3, passes: false }),
            retained,
            buildJudgedConfiguration({ k: 5 }),
          ],
          retainedConfigurationKey: retained.configurationKey,
        }),
      );

      const mapLayer = specs[0].spec.layer.find(({ mark }) => mark.type === 'point');
      expect(mapLayer.encoding.color.legend).to.deep.include({
        title: 'Configuration (k, n_min, 1 − α)',
        orient: 'bottom',
      });
      // every channel of the status shares the legend: a channel without legend would hide the merged one
      expect(mapLayer.encoding.size.legend).to.deep.equal(mapLayer.encoding.color.legend);
      expect(specs[1].spec.layer.find(({ mark }) => mark.type === 'line').encoding.strokeWidth.legend).to.deep.equal(
        mapLayer.encoding.color.legend,
      );
      expect(mapLayer.encoding.color.scale).to.deep.equal({
        domain: ['Retenue', 'Réussit H3.1 et H3.2', 'Échoue à H3.1 ou H3.2'],
        range: ['#1f7a3d', '#2f6fdf', '#a3a8b0'],
      });
      expect(mapLayer.encoding.x.title).to.equal('Taux d’arrêt à θ_seuil + δ (faux arrêts, % des passations)');
      expect(specs[0].spec.data.values.map(({ status }) => status)).to.deep.equal([
        'Échoue à H3.1 ou H3.2',
        'Retenue',
        'Réussit H3.1 et H3.2',
      ]);
      expect(specs[2].spec.encoding.y.title).to.equal('Échecs épargnés en moyenne (par passation)');
      expect(specs[1].spec.layer.find(({ mark }) => mark.type === 'line').data.values.at(-1).status).to.equal(
        'Retenue',
      );
    });

    it('builds the map of the configurations and their stop curves', function () {
      const specs = buildFamily3ChartSpecs(buildSettingView({ configurations: [buildJudgedConfiguration({ k: 3 })] }));

      expect(specs.map(({ id }) => id)).to.deep.equal(['chart-map', 'chart-curves', 'chart-gain']);
      specs.forEach(({ spec }) => expect(spec).to.include({ width: 640, height: 300 }));
      const curveRows = specs[1].spec.layer.find(({ mark }) => mark.type === 'line').data.values;
      expect(curveRows).to.have.lengthOf(3);
      // bounds of each point, drawn as bars, and the criteria at θ_seuil − δ and θ_seuil + δ
      expect(curveRows[1].lowerBound).to.be.within(0.88, 0.9);
      expect(curveRows[1].upperBound).to.be.within(0.9, 0.92);
      expect(specs[1].spec.layer.find(({ mark }) => mark.type === 'tick').data.values).to.deep.equal([
        { capacity: -3.46, criterion: 0.8 },
        { capacity: -1.46, criterion: 0.01 },
      ]);
      expect(specs[0].spec.layer.filter(({ mark }) => mark.type === 'rule' && !mark.strokeDash)).to.have.lengthOf(2);
    });

    it('filters the configurations drawn with a drop-down list per parameter of R4 with several tested values', function () {
      const specs = buildFamily3ChartSpecs(
        buildSettingView({ configurations: [buildJudgedConfiguration({ k: 3 }), buildJudgedConfiguration({ k: 4 })] }),
      );

      // only k varies: n_min and 1 − α have a single value, nothing to filter
      expect(specs[0].spec.params).to.deep.equal([
        {
          name: 'filtre_earlyStopConsecutiveFailures',
          value: 'tous',
          bind: { input: 'select', name: 'k : ', options: ['tous', 3, 4], labels: ['tous', '3', '4'] },
        },
      ]);
      const filter =
        "(filtre_earlyStopConsecutiveFailures === 'tous' || datum.earlyStopConsecutiveFailures === toNumber(filtre_earlyStopConsecutiveFailures))";
      expect(specs[0].spec.transform).to.deep.equal([{ filter }]);
      expect(specs[2].spec.transform).to.deep.equal([{ filter }]);
      const curveLayers = specs[1].spec.layer.filter(({ data }) => data.values.some((row) => 'stopRate' in row));
      curveLayers.forEach((layer) => expect(layer.transform).to.deep.equal([{ filter }]));
      expect(specs[0].spec.data.values[0]).to.include({ earlyStopConsecutiveFailures: 3, earlyStopMinimumLength: 6 });
    });
  });

  describe('#buildFilterTransforms', function () {
    it('filters nothing without drop-down list', function () {
      expect(buildFilterTransforms([])).to.deep.equal([]);
    });
  });

  describe('#renderFamily3ResultsHtml', function () {
    it('enlarges a chart on click, with its title and keys, and exports it as PNG or SVG', function () {
      const html = renderFamily3ResultsHtml({
        results: buildResults({ configurations: [buildJudgedConfiguration({ k: 3 })] }),
        preliminaryChecks: PRELIMINARY_CHECKS,
        generatedAt: '2026-12-11T10:00:00.000Z',
      });

      expect(html).to.contain('<dialog class="chart-dialog" id="chart-dialog">');
      expect(html).to.match(/<div class="chart" id="chart-[a-z]+-1" data-title="[^"]+"><\/div>/);
      expect(html).to.contain('id="key-chart-');
      expect(html).to.contain('actions: { export: true, source: false, compiled: false, editor: false }');
      expect(html).to.contain('moveTooltipTo(chartDialog)');
      // axes and legends in the colours of the page theme (dark included)
      expect(html).to.contain('config: vegaConfig()');
    });

    it('recalls the parameters of the simulation and the parameters of R4 to estimate on the summary tab', function () {
      const configuration = {
        locale: 'fr-fr',
        accessibilityAdjustmentNeeded: false,
        fixed: { maximumAssessmentLength: 20, earlyStopConsecutiveFailures: null, earlyStopCapacityThreshold: null },
        grid: { initialCapacity: [-3], capacity: [-3.46, -2.46, -1.46] },
      };

      const html = renderFamily3ResultsHtml({
        results: {
          ...buildResults({ configurations: [buildJudgedConfiguration({ k: 3 }), buildJudgedConfiguration({ k: 4 })] }),
          configuration,
        },
        preliminaryChecks: PRELIMINARY_CHECKS,
        generatedAt: '2026-12-11T10:00:00.000Z',
      });

      expect(html)
        .to.contain('Paramètres fixes')
        .and.to.contain('Paramètres qui varient')
        .and.to.contain('Paramètres à estimer');
      expect(html).to.contain('-3,46 ; -2,46 ; -1,46');
      expect(html).not.to.contain('Arrêt anticipé : échecs consécutifs');
      expect(html).to.contain('k (earlyStopConsecutiveFailures)').and.to.contain('<strong>3 ; 4</strong>');
      expect(html).to.contain('θ_seuil (earlyStopCapacityThreshold)');
      expect(html.indexOf('Paramètres à estimer')).to.be.below(html.indexOf('Ce qui a été fait'));
      expect(html).to.contain('<th>Sensibilité</th><th>Spécificité</th><th>Précision</th>');
      expect(html).to.contain('Matrice de confusion');
    });

    it('organises the page like the family 1 one: tabs, what was done, how to read it, a key per chart', function () {
      const html = renderFamily3ResultsHtml({
        results: buildResults({ configurations: [buildJudgedConfiguration({ k: 3 })] }),
        preliminaryChecks: PRELIMINARY_CHECKS,
        generatedAt: '2026-12-11T10:00:00.000Z',
      });

      expect(html).to.contain('1. Résumé').and.to.contain('3. Configurations').and.to.contain('4. Graphiques');
      expect(html).to.contain('Ce qui a été fait').and.to.contain('Comment lire ce rapport');
      expect(html).to.contain('H3.3').and.to.contain('Différence avec θ̂ du test complet');
      expect(html.match(/<strong>Clés de lecture<\/strong>/g)).to.have.lengthOf(3);
    });

    it('shows the retained configuration of the tuning', function () {
      const retained = buildJudgedConfiguration({ k: 4 });

      const html = renderFamily3ResultsHtml({
        results: buildResults({ configurations: [retained], retainedConfigurationKey: retained.configurationKey }),
        preliminaryChecks: PRELIMINARY_CHECKS,
        generatedAt: '2026-12-11T10:00:00.000Z',
      });

      expect(html).to.contain(
        '<strong>départ -3, variationPercent 0,5</strong> : configuration retenue <strong>k = 4, n_min = 6, 1 − α = 0,95</strong>',
      );
      expect(html).not.to.contain('Résultats à ne pas utiliser');
    });

    it('highlights the retained configuration in the tables, first, and its values among the parameters to estimate', function () {
      const retained = buildJudgedConfiguration({ k: 4, meanSparedFailures: 1 });

      const html = renderFamily3ResultsHtml({
        results: buildResults({
          configurations: [buildJudgedConfiguration({ k: 3, meanSparedFailures: 6 }), retained],
          retainedConfigurationKey: retained.configurationKey,
        }),
        preliminaryChecks: PRELIMINARY_CHECKS,
        generatedAt: '2026-12-11T10:00:00.000Z',
      });

      const retainedRows = html.match(
        /<tr class="retained"><td>[^<]*<strong>([^<]+)<\/strong> <span class="retained-badge">retenue<\/span>/g,
      );
      expect(retainedRows).to.have.lengthOf(2);
      expect(retainedRows[0]).to.contain('k = 4');
      expect(html.indexOf('<tr class="retained">')).to.be.below(html.indexOf('k = 3, n_min'));
      expect(html).to.contain('<span class="retained-value" title="Valeur de la configuration retenue">4</span>');
      // readable in the dark theme too: colours of the theme, not fixed ones
      expect(html).to.contain('tr.retained td { background: var(--retained-background); color: var(--text); }');
    });

    it('says when no configuration passes, and warns about a θ_seuil recomputed differently', function () {
      const html = renderFamily3ResultsHtml({
        results: buildResults({ configurations: [buildJudgedConfiguration({ k: 3, passes: false })] }),
        preliminaryChecks: {
          ...PRELIMINARY_CHECKS,
          earlyStopThreshold: { ...PRELIMINARY_CHECKS.earlyStopThreshold, consistent: false },
        },
        generatedAt: '2026-12-11T10:00:00.000Z',
      });

      expect(html).to.contain('Aucune configuration ne réussit H3.1 et H3.2');
      expect(html).to.contain('Résultats à ne pas utiliser');
    });

    it('shows the verdict of the validation and the disjoint series check', function () {
      const retained = buildJudgedConfiguration({ k: 4 });

      const html = renderFamily3ResultsHtml({
        results: buildResults({
          stage: 'validation',
          configurations: [retained],
          retainedConfigurationKey: retained.configurationKey,
          validationPassed: true,
        }),
        preliminaryChecks: { ...PRELIMINARY_CHECKS, disjointSeries: { disjoint: true } },
        generatedAt: '2026-12-11T10:00:00.000Z',
      });

      expect(html).to.contain('validation (H3.3) de k = 4, n_min = 6, 1 − α = 0,95 : <span class="ok">oui</span>');
      expect(html).to.contain('Séries de réglage et de validation disjointes');
    });

    it('analyses each start apart: a decision, retained values, configuration tables and charts per start', function () {
      const retainedForMinus3 = buildJudgedConfiguration({ k: 4 });
      const html = renderFamily3ResultsHtml({
        results: buildResults({
          settings: [
            buildSettingResults({
              setting: START_MINUS_3,
              configurations: [buildJudgedConfiguration({ k: 3, passes: false }), retainedForMinus3],
              retainedConfigurationKey: retainedForMinus3.configurationKey,
            }),
            buildSettingResults({
              setting: START_3,
              configurations: [buildJudgedConfiguration({ k: 3, passes: false })],
            }),
          ],
        }),
        preliminaryChecks: PRELIMINARY_CHECKS,
        generatedAt: '2026-12-11T10:00:00.000Z',
      });

      expect(html).to.contain('<h2>Décision par départ</h2>');
      expect(html).to.contain(
        '<strong>départ 3, variationPercent 0,5</strong> : <span class="ko">aucune configuration ne réussit H3.1 et H3.2</span>',
      );
      expect(html).to.contain(
        '<th>Retenue, départ -3, variationPercent 0,5</th><th>Retenue, départ 3, variationPercent 0,5</th>',
      );
      // tables of the synthesis and of every configuration, for each start
      expect(html.match(/<h3>départ 3, variationPercent 0,5<\/h3>/g)).to.have.lengthOf(2);
      expect(html).to.contain('id="chart-map-1"').and.to.contain('id="chart-map-2"');
      expect(html.match(/<strong>Clés de lecture<\/strong>/g)).to.have.lengthOf(6);
    });
  });

  describe('#buildFamily3ChartSpecsBySetting', function () {
    it('gives each start its own charts, with unique ids and the start in the title', function () {
      const specs = buildFamily3ChartSpecsBySetting(
        buildResults({
          settings: [
            buildSettingResults({ setting: START_MINUS_3, configurations: [buildJudgedConfiguration({ k: 3 })] }),
            buildSettingResults({ setting: START_3, configurations: [buildJudgedConfiguration({ k: 4 })] }),
          ],
        }),
      );

      expect(specs.map(({ id }) => id)).to.deep.equal([
        'chart-map-1',
        'chart-curves-1',
        'chart-gain-1',
        'chart-map-2',
        'chart-curves-2',
        'chart-gain-2',
      ]);
      expect(specs[3].keyId).to.equal('chart-map');
      expect(specs[3].title).to.contain('; départ 3, variationPercent 0,5');
    });
  });

  describe('#describeSettingDecision', function () {
    it('says that a start without retained configuration has nothing to validate', function () {
      expect(
        describeSettingDecision({ stage: 'validation' }, buildSettingResults({ setting: START_3, configurations: [] })),
      ).to.equal(
        '<strong>départ 3, variationPercent 0,5</strong> : aucune configuration retenue au réglage, rien à valider.',
      );
    });

    it('says, without passing configuration, which one fails only for lack of passations and how many would conclude', function () {
      const undecided = buildJudgedConfiguration({ k: 3, passes: false, falseStopRate: 0.007, usefulStopRate: 0.824 });
      const settingResults = buildSettingResults({
        configurations: [undecided],
        undecidedConfigurations: [
          { configurationKey: undecided.configurationKey, failedHypotheses: ['H3.1'], requiredPassations: 3500 },
        ],
      });

      const decision = describeSettingDecision({ stage: 'reglage' }, settingResults);
      const html = renderFamily3ResultsHtml({
        results: buildResults({ settings: [settingResults] }),
        preliminaryChecks: {
          numberOfSeriesPassations: 6000,
          numberOfBasePassations: 0,
          earlyStopThreshold: {},
          disjointSeries: null,
        },
        generatedAt: '2026-12-12T10:00:00.000Z',
      });

      expect(decision).to.contain('1 configuration(s) échouent seulement faute de passations');
      expect(decision).to.contain(`${(2000).toLocaleString('fr-FR')} passations par θ ne suffisent pas à conclure`);
      expect(decision).to.contain(`il faudrait environ ${(3500).toLocaleString('fr-FR')} passations par θ`);
      expect(html).to.contain('<h2>Ce qui manque pour conclure</h2>');
      expect(html).to.contain('<div class="notice"><p>Aucune configuration retenue pour 1 départ(s)');
      expect(html).to.contain(`avec ${(2000).toLocaleString('fr-FR')} passations : 12 faux arrêts au plus`);
    });
  });

  describe('#withUndecidedConfigurations', function () {
    it('recomputes the undecided configurations of results analysed before they were recorded', function () {
      const undecided = buildJudgedConfiguration({ k: 3, passes: false, falseStopRate: 0.007, usefulStopRate: 0.824 });
      const results = buildResults({ configurations: [undecided] });
      delete results.settings[0].undecidedConfigurations;

      const [settingResults] = withUndecidedConfigurations(results).settings;

      expect(settingResults.undecidedConfigurations.map(({ configurationKey }) => configurationKey)).to.deep.equal([
        undecided.configurationKey,
      ]);
    });
  });

  describe('#describeUndecidedNotice', function () {
    it('tells for each start without passing configuration whether more passations could conclude', function () {
      const undecided = buildJudgedConfiguration({ k: 3, passes: false, falseStopRate: 0.007, usefulStopRate: 0.824 });
      const results = buildResults({
        settings: [
          buildSettingResults({
            configurations: [undecided],
            undecidedConfigurations: [
              { configurationKey: undecided.configurationKey, failedHypotheses: ['H3.1'], requiredPassations: 3200 },
            ],
          }),
          buildSettingResults({
            setting: START_3,
            configurations: [buildJudgedConfiguration({ k: 3, passes: false })],
          }),
          buildSettingResults({ setting: START_3, configurations: [buildJudgedConfiguration({ k: 4 })] }),
        ],
      });

      const sentences = describeUndecidedNotice(results);

      expect(sentences).to.have.lengthOf(2);
      expect(sentences[0]).to.contain('1 configuration(s) échouent seulement faute de passations');
      expect(sentences[0]).to.contain(`environ ${(3200).toLocaleString('fr-FR')} passations par θ suffiraient`);
      expect(sentences[1]).to.contain("plus de passations n'y changeraient rien");
    });
  });
});
