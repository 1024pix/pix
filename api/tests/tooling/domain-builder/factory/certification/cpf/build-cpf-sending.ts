import { CpfSending } from '../../../../../../src/certification/cpf/domain/models/CpfSending.ts';

type SentCpfSending = Extract<CpfSending, { status: typeof CpfSending.Status.SENT }>;
type ExcludedCpfSending = Extract<CpfSending, { status: typeof CpfSending.Status.EXCLUDED }>;

export function buildSentCpfSending({
  certificationResultId = '00000000-0000-4000-8000-000000000001',
  idFlux = '6e3c7378-1110-497a-0110-dc405f903ed9',
  sentAt = new Date('2026-11-15T09:00:00Z'),
}: Partial<Omit<SentCpfSending, 'status'>> = {}): SentCpfSending {
  return { certificationResultId, status: CpfSending.Status.SENT, idFlux, sentAt };
}

export function buildExcludedCpfSending({
  certificationResultId = '00000000-0000-4000-8000-000000000001',
  exclusionReasons = ['scoring: Invalid input: expected string, received null'],
}: Partial<Omit<ExcludedCpfSending, 'status'>> = {}): ExcludedCpfSending {
  return { certificationResultId, status: CpfSending.Status.EXCLUDED, exclusionReasons };
}
