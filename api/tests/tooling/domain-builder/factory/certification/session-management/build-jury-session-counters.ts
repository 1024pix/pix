import {
  JurySessionCounters,
  type JurySessionCountersProps,
} from '../../../../../../src/certification/session-management/domain/read-models/JurySessionCounters.ts';

export function buildJurySessionCounters({
  startedCertifications,
  certificationsWithScoringError,
  issueReports,
}: JurySessionCountersProps = {}): JurySessionCounters {
  return new JurySessionCounters({ startedCertifications, certificationsWithScoringError, issueReports });
}
