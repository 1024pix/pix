import type { CpfBatch } from '../../../domain/models/CpfBatch.ts';
import type { Result } from '../../../domain/models/Result.ts';
import { serializeFlux, toIdentificationTitulaire } from './flux-serializer.ts';

const CREATION_NAMESPACE = 'urn:cdc:cpf:pc5:schema:creation:1.0.0';

export function serializeCreationFlux(cpfBatchCreation: CpfBatch<Result>): string {
  return serializeFlux({
    rootElement: 'fluxCreation',
    namespace: CREATION_NAMESPACE,
    cpfBatch: cpfBatchCreation,
    toPassageCertification,
  });
}

function toPassageCertification(result: Result) {
  return {
    'cpf:idTechnique': result.idTechnique,
    'cpf:obtentionCertification': result.obtentionCertification,
    'cpf:scoring': result.scoring,
    'cpf:dateDebutValidite': result.dateDebutValidite,
    'cpf:modalitesInscription': {
      'cpf:modaliteAcces': result.modaliteAcces,
    },
    'cpf:identificationTitulaire': toIdentificationTitulaire(result),
  };
}
