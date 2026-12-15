import { expect } from 'chai';
import sinon from 'sinon';

import {
  CALIBRATION_SCOPES,
  CALIBRATION_STATUSES,
} from '../../../../../../src/certification/configuration/domain/models/Calibration.js';
import {
  ALERT_LEVELS,
  buildReport,
  REPORT_LABELS,
} from '../../../../../../src/certification/configuration/domain/models/CalibrationReport.js';
import { SCOPES } from '../../../../../../src/certification/shared/domain/models/Scopes.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Unit | Certification | Configuration | Domain | Models | Calibration Report', function () {
  const now = new Date('2025-06-15T12:00:00Z');
  beforeEach(function () {
    sinon.useFakeTimers({ now, toFake: ['Date'] });
  });

  describe('#build', function () {
    context('computing diffs between version and calibration in terms of learning content perimeter', function () {
      let calibrationBuilder, commonReportLines;
      beforeEach(function () {
        calibrationBuilder = domainBuilder.certification.configuration
          .calibrationBuilder()
          .onScope({ scope: CALIBRATION_SCOPES.CORE })
          .asValidated({ startedAt: new Date() });

        commonReportLines = [
          {
            additionalContent: null,
            alertLevel: null,
            label: REPORT_LABELS.CALIBRATED_CHALLENGE_COUNT,
            content: 3,
          },
          {
            additionalContent: null,
            alertLevel: null,
            label: REPORT_LABELS.CALIBRATION_STARTED_AT,
            content: new Date(),
          },
          {
            additionalContent: null,
            alertLevel: null,
            label: REPORT_LABELS.CALIBRATION_SCOPE,
            content: SCOPES.CORE,
          },
          {
            additionalContent: null,
            alertLevel: null,
            label: REPORT_LABELS.CALIBRATION_STATUS,
            content: CALIBRATION_STATUSES.VALIDATED,
          },
        ];
      });

      context('when some tubes are in the version but not in the calibration', function () {
        it('adds a dedicated report line', function () {
          const version = domainBuilder.certification.configuration
            .versionBuilder()
            .withParameters({ scope: SCOPES.CORE, tubeIds: ['tubeA', 'tubeC', 'tubeD', 'tubeE'] })
            .build();
          const calibration = calibrationBuilder
            .withCalibratredChallenges([{ tubeId: 'tubeA' }, { tubeId: 'tubeA' }, { tubeId: 'tubeD' }])
            .buildForReport();

          const report = buildReport({ version, calibration });

          expect(report.reportLines).to.deep.include.members([
            ...commonReportLines,
            {
              additionalContent: 'tubeC, tubeE',
              alertLevel: ALERT_LEVELS.LOW,
              label: REPORT_LABELS.TUBE_ONLY_IN_VERSION_COUNT,
              content: 2,
            },
          ]);
        });
      });

      context('when some tubes are in the calibration but not in the version', function () {
        it('adds a dedicated report line', function () {
          const version = domainBuilder.certification.configuration
            .versionBuilder()
            .withParameters({ scope: SCOPES.CORE, tubeIds: ['tubeA'] })
            .build();
          const calibration = calibrationBuilder
            .withCalibratredChallenges([{ tubeId: 'tubeA' }, { tubeId: 'tubeD' }, { tubeId: 'tubeF' }])
            .buildForReport();

          const report = buildReport({ version, calibration });

          expect(report.reportLines).to.deep.include.members([
            ...commonReportLines,
            {
              additionalContent: 'tubeD, tubeF',
              alertLevel: ALERT_LEVELS.LOW,
              label: REPORT_LABELS.TUBE_ONLY_IN_CALIBRATION_COUNT,
              content: 2,
            },
          ]);
        });
      });
    });

    context('computing the count of calibrated challenges available in english', function () {
      it('adds a dedicated informative report line for a CORE version', function () {
        const version = domainBuilder.certification.configuration
          .versionBuilder()
          .withParameters({ scope: SCOPES.CORE, tubeIds: ['tubeA'] })
          .build();
        const calibration = domainBuilder.certification.configuration
          .calibrationBuilder()
          .onScope({ scope: CALIBRATION_SCOPES.CORE })
          .asValidated({ startedAt: new Date() })
          .withCalibratredChallenges([
            { tubeId: 'tubeA', locales: ['fr', 'fr-fr', 'en'] },
            { tubeId: 'tubeA', locales: ['fr', 'en'] },
            { tubeId: 'tubeA', locales: ['fr'] },
          ])
          .buildForReport();

        const report = buildReport({ version, calibration });
        expect(report.reportLines).to.deep.include.members([
          {
            additionalContent: null,
            alertLevel: null,
            label: REPORT_LABELS.ENGLISH_CALIBRATED_CHALLENGE_COUNT,
            content: 2,
          },
        ]);
      });

      it('adds a low alert level when no english challenges found', function () {
        const version = domainBuilder.certification.configuration
          .versionBuilder()
          .withParameters({ scope: SCOPES.CORE, tubeIds: ['tubeA'] })
          .build();
        const calibration = domainBuilder.certification.configuration
          .calibrationBuilder()
          .onScope({ scope: CALIBRATION_SCOPES.CORE })
          .asValidated({ startedAt: new Date() })
          .withCalibratredChallenges([
            { tubeId: 'tubeA', locales: ['fr', 'fr-fr'] },
            { tubeId: 'tubeA', locales: ['fr'] },
            { tubeId: 'tubeA', locales: ['fr'] },
          ])
          .buildForReport();

        const report = buildReport({ version, calibration });
        expect(report.reportLines).to.deep.include.members([
          {
            additionalContent: null,
            alertLevel: ALERT_LEVELS.LOW,
            label: REPORT_LABELS.ENGLISH_CALIBRATED_CHALLENGE_COUNT,
            content: 0,
          },
        ]);
      });

      it('adds no report line for a version outside of the CORE scope', function () {
        const version = domainBuilder.certification.configuration
          .versionBuilder()
          .withParameters({ scope: SCOPES.PIX_PLUS_DROIT, tubeIds: ['tubeA'] })
          .build();
        const calibration = domainBuilder.certification.configuration
          .calibrationBuilder()
          .onScope({ scope: CALIBRATION_SCOPES.DROIT })
          .asValidated({ startedAt: new Date() })
          .withCalibratredChallenges([{ tubeId: 'tubeA', locales: ['fr', 'en'] }])
          .buildForReport();

        const report = buildReport({ version, calibration });

        expect(report.reportLines.map(({ label }) => label)).to.not.include(
          REPORT_LABELS.ENGLISH_CALIBRATED_CHALLENGE_COUNT,
        );
      });
    });

    context('computing info related to start date of the calibration', function () {
      let calibrationBuilder, version, commonReportLines;
      beforeEach(function () {
        calibrationBuilder = domainBuilder.certification.configuration
          .calibrationBuilder()
          .onScope({ scope: CALIBRATION_SCOPES.CORE })
          .withCalibratredChallenges([{ tubeId: 'tubeA' }]);
        version = domainBuilder.certification.configuration
          .versionBuilder()
          .withParameters({ scope: SCOPES.CORE, tubeIds: ['tubeA'] })
          .build();

        commonReportLines = [
          {
            additionalContent: null,
            alertLevel: null,
            label: REPORT_LABELS.CALIBRATED_CHALLENGE_COUNT,
            content: 1,
          },
          {
            additionalContent: null,
            alertLevel: null,
            label: REPORT_LABELS.CALIBRATION_SCOPE,
            content: SCOPES.CORE,
          },
          {
            additionalContent: null,
            alertLevel: null,
            label: REPORT_LABELS.CALIBRATION_STATUS,
            content: CALIBRATION_STATUSES.VALIDATED,
          },
        ];
      });

      context('when calibration preparation started during last 6 months', function () {
        it('adds a dedicated report line with no alert level', function () {
          const closeToSixMonthsAgo = new Date('2024-12-15T13:00:00Z');
          const calibration = calibrationBuilder.asValidated({ startedAt: closeToSixMonthsAgo }).buildForReport();

          const report = buildReport({ version, calibration });

          expect(report.reportLines).to.deep.include.members([
            ...commonReportLines,
            {
              additionalContent: null,
              label: REPORT_LABELS.CALIBRATION_STARTED_AT,
              content: new Date('2024-12-15T13:00:00Z'),
              alertLevel: null,
            },
          ]);
        });
      });

      context('when calibration preparation started within 1 year ago and 6 months ago', function () {
        it('adds a dedicated report line with a low alert level', function () {
          const closeToOneYearAgo = new Date('2024-06-15T13:00:00Z');
          const calibration = calibrationBuilder.asValidated({ startedAt: closeToOneYearAgo }).buildForReport();

          const report = buildReport({ version, calibration });

          expect(report.reportLines).to.deep.include.members([
            ...commonReportLines,
            {
              additionalContent: 'La calibration a été démarrée depuis plus de 6 mois',
              alertLevel: ALERT_LEVELS.LOW,
              label: REPORT_LABELS.CALIBRATION_STARTED_AT,
              content: new Date('2024-06-15T13:00:00Z'),
            },
          ]);
        });
      });

      context('when calibration preparation started before 1 year ago', function () {
        it('adds a dedicated report line with a high alert level', function () {
          const aBitBeyondOneYearAgo = new Date('2024-06-15T11:59:00Z');
          const calibration = calibrationBuilder.asValidated({ startedAt: aBitBeyondOneYearAgo }).buildForReport();

          const report = buildReport({ version, calibration });

          expect(report.reportLines).to.deep.include.members([
            ...commonReportLines,
            {
              additionalContent: "La calibration a été démarrée depuis plus d'1 an",
              alertLevel: ALERT_LEVELS.HIGH,
              label: REPORT_LABELS.CALIBRATION_STARTED_AT,
              content: new Date('2024-06-15T11:59:00Z'),
            },
          ]);
        });
      });
    });

    context('computing info related to scope of the calibration', function () {
      let calibrationBuilder, version, commonReportLines;
      beforeEach(function () {
        calibrationBuilder = domainBuilder.certification.configuration
          .calibrationBuilder()
          .asValidated({ startedAt: new Date() })
          .withCalibratredChallenges([{ tubeId: 'tubeA' }]);
        version = domainBuilder.certification.configuration
          .versionBuilder()
          .withParameters({ scope: SCOPES.CORE, tubeIds: ['tubeA'] })
          .build();

        commonReportLines = [
          {
            additionalContent: null,
            alertLevel: null,
            label: REPORT_LABELS.CALIBRATED_CHALLENGE_COUNT,
            content: 1,
          },
          {
            additionalContent: null,
            alertLevel: null,
            label: REPORT_LABELS.CALIBRATION_STATUS,
            content: CALIBRATION_STATUSES.VALIDATED,
          },
          {
            additionalContent: null,
            alertLevel: null,
            label: REPORT_LABELS.CALIBRATION_STARTED_AT,
            content: new Date(),
          },
        ];
      });

      it('adds a dedicated informative report line, without alert level', function () {
        const calibration = calibrationBuilder.onScope({ scope: CALIBRATION_SCOPES.CORE }).buildForReport();

        const report = buildReport({ version, calibration });

        expect(report.reportLines).to.deep.include.members([
          ...commonReportLines,
          {
            additionalContent: null,
            alertLevel: null,
            label: REPORT_LABELS.CALIBRATION_SCOPE,
            content: SCOPES.CORE,
          },
        ]);
      });
    });

    context('computing info related to status of the calibration', function () {
      let calibrationBuilder, version, commonReportLines;
      beforeEach(function () {
        calibrationBuilder = domainBuilder.certification.configuration
          .calibrationBuilder()
          .onScope({ scope: CALIBRATION_SCOPES.CORE })
          .withCalibratredChallenges([{ tubeId: 'tubeA' }]);
        version = domainBuilder.certification.configuration
          .versionBuilder()
          .withParameters({ scope: SCOPES.CORE, tubeIds: ['tubeA'] })
          .build();

        commonReportLines = [
          {
            additionalContent: null,
            alertLevel: null,
            label: REPORT_LABELS.CALIBRATED_CHALLENGE_COUNT,
            content: 1,
          },
          {
            additionalContent: null,
            alertLevel: null,
            label: REPORT_LABELS.CALIBRATION_STARTED_AT,
            content: new Date(),
          },
          {
            additionalContent: null,
            alertLevel: null,
            label: REPORT_LABELS.CALIBRATION_SCOPE,
            content: SCOPES.CORE,
          },
        ];
      });

      context('when calibration is in status VALIDATED', function () {
        it('adds a dedicated report line with no alert level', function () {
          const calibration = calibrationBuilder.asValidated({ startedAt: new Date() }).buildForReport();

          const report = buildReport({ version, calibration });

          expect(report.reportLines).to.deep.include.members([
            ...commonReportLines,
            {
              additionalContent: null,
              alertLevel: null,
              label: REPORT_LABELS.CALIBRATION_STATUS,
              content: CALIBRATION_STATUSES.VALIDATED,
            },
          ]);
        });
      });

      context('when calibration is in status INVALIDATED', function () {
        it('adds a dedicated report line with high alert level', function () {
          const calibration = calibrationBuilder.asInvalidated({ startedAt: new Date() }).buildForReport();

          const report = buildReport({ version, calibration });

          expect(report.reportLines).to.deep.include.members([
            ...commonReportLines,
            {
              additionalContent: 'La calibration ne semble pas encore finalisée',
              alertLevel: ALERT_LEVELS.HIGH,
              label: REPORT_LABELS.CALIBRATION_STATUS,
              content: CALIBRATION_STATUSES.INVALIDATED,
            },
          ]);
        });
      });

      context('when calibration is in status TO_VALIDATE', function () {
        context('when version scope is CORE', function () {
          it('adds a dedicated report line with high alert level', function () {
            const calibration = calibrationBuilder.asToValidate({ startedAt: new Date() }).buildForReport();

            const report = buildReport({ version, calibration });

            expect(report.reportLines).to.deep.include.members([
              ...commonReportLines,
              {
                additionalContent: 'La calibration ne semble pas encore finalisée',
                alertLevel: ALERT_LEVELS.HIGH,
                label: REPORT_LABELS.CALIBRATION_STATUS,
                content: CALIBRATION_STATUSES.TO_VALIDATE,
              },
            ]);
          });
        });

        context('when version scope is Pix+', function () {
          it('adds a dedicated report line with low alert level', function () {
            const pixPlusVersion = domainBuilder.certification.configuration
              .versionBuilder()
              .withParameters({ scope: SCOPES.PIX_PLUS_EDU_1ER_DEGRE, tubeIds: ['tubeA'] })
              .build();
            const pixPlusCalibration = domainBuilder.certification.configuration
              .calibrationBuilder()
              .onScope({ scope: CALIBRATION_SCOPES.EDU_1ER_DEGRE })
              .asToValidate({ startedAt: new Date() })
              .withCalibratredChallenges([{ tubeId: 'tubeA' }])
              .buildForReport();

            const report = buildReport({ version: pixPlusVersion, calibration: pixPlusCalibration });

            expect(report.reportLines).to.deep.include({
              additionalContent: 'La calibration ne semble pas encore finalisée',
              alertLevel: ALERT_LEVELS.LOW,
              label: REPORT_LABELS.CALIBRATION_STATUS,
              content: CALIBRATION_STATUSES.TO_VALIDATE,
            });
          });
        });
      });
    });
  });
});
