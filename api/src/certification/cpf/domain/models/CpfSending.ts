import type { UUID } from 'node:crypto';

const Status = Object.freeze({
  SENT: 'sent',
  EXCLUDED: 'excluded',
});

type CpfSendingStatus = (typeof Status)[keyof typeof Status];

type CertificationWithStatus<S extends CpfSendingStatus> = {
  certificationResultId: UUID;
  status: S;
};

type SentCertification = CertificationWithStatus<typeof Status.SENT> & {
  idFlux: string;
  sentAt: Date;
};

type ExcludedCertification = CertificationWithStatus<typeof Status.EXCLUDED> & {
  exclusionReasons: string[];
};

export type CpfSending = SentCertification | ExcludedCertification;
export const CpfSending = { Status };
