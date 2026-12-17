import { ResultRecipient } from '../../../../../../src/certification/results/domain/read-models/ResultRecipient.ts';

export function buildResultRecipient({
  email = 'destinataire@example.net',
}: Partial<ConstructorParameters<typeof ResultRecipient>[0]> = {}) {
  return new ResultRecipient({ email });
}
