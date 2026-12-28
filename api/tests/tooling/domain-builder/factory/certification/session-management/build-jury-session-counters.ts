import {
  JurySessionCounters,
  type JurySessionCountersProps,
} from '../../../../../../src/certification/session-management/domain/read-models/JurySessionCounters.ts';

export function buildJurySessionCounters(props: JurySessionCountersProps = {}): JurySessionCounters {
  return new JurySessionCounters(props);
}
