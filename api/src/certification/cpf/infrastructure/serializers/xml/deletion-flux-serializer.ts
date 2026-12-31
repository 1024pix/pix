import type { CpfBatch } from '../../../domain/models/CpfBatch.ts';
import type { DeletedResult } from '../../../domain/models/DeletedResult.ts';
import { serializeFlux, toIdentificationTitulaire } from './flux-serializer.ts';

const DELETION_NAMESPACE = 'urn:cdc:cpf:pc5:schema:suppression:1.0.0';

export function serializeDeletionFlux(cpfBatchDeletion: CpfBatch<DeletedResult>): string {
  return serializeFlux({
    rootElement: 'fluxSuppression',
    namespace: DELETION_NAMESPACE,
    cpfBatch: cpfBatchDeletion,
    toPassageCertification,
  });
}

function toPassageCertification(result: DeletedResult) {
  return {
    'cpf:idTechnique': result.idTechnique,
    'cpf:identificationTitulaire': toIdentificationTitulaire(result),
  };
}
