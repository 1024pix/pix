import type { UUID } from 'node:crypto';

const Status = Object.freeze({
  SENT: 'sent',
  EXCLUDED: 'excluded',
});

type SentCertification = {
  certificationResultId: UUID;
  status: typeof Status.SENT;
  idFlux: string;
  sentAt: Date;
};

type ExcludedCertification = {
  certificationResultId: UUID;
  status: typeof Status.EXCLUDED;
  exclusionReasons: string[];
};

export type CpfSending = SentCertification | ExcludedCertification;
export const CpfSending = { Status };
