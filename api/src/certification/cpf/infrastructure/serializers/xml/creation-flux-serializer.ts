import { create } from 'xmlbuilder2';

import type { CpfBatchCreation } from '../../../domain/models/CpfBatchCreation.ts';
import type { Result } from '../../../domain/models/Result.ts';

const CREATION_NAMESPACE = 'urn:cdc:cpf:pc5:schema:creation:1.0.0';

export function serializeCreationFlux({ idFlux, idClient, idContrat, certifications }: CpfBatchCreation): string {
  const flux = {
    'cpf:fluxCreation': {
      '@xmlns:cpf': CREATION_NAMESPACE,
      'cpf:idFlux': idFlux,
      'cpf:emetteur': {
        'cpf:idClient': idClient,
        'cpf:certificateurs': {
          'cpf:certificateur': {
            'cpf:idClient': idClient,
            'cpf:idContrat': idContrat,
            'cpf:certifications': {
              'cpf:certification': certifications.map(({ rsCode, results }) => ({
                'cpf:type': 'RS',
                'cpf:code': rsCode,
                'cpf:passageCertifications': {
                  'cpf:passageCertification': results.map(toPassageCertification),
                },
              })),
            },
          },
        },
      },
    },
  };

  return create({ version: '1.0', encoding: 'UTF-8' }, flux).end({ prettyPrint: true });
}

function toPassageCertification(result: Result) {
  return {
    'cpf:idTechnique': result.idTechnique,
    'cpf:obtentionCertification': result.obtentionCertification,
    'cpf:scoring': result.scoring ?? undefined,
    'cpf:dateDebutValidite': result.dateDebutValidite,
    'cpf:modalitesInscription': {
      'cpf:modaliteAcces': result.modaliteAcces ?? undefined,
    },
    'cpf:identificationTitulaire': {
      'cpf:titulaire': toTitulaire(result),
    },
  };
}

function toTitulaire(result: Result) {
  return {
    'cpf:nomNaissance': result.nomNaissance ?? undefined,
    'cpf:prenom1': result.prenom1 ?? undefined,
    'cpf:prenom2': result.prenom2 ?? undefined,
    'cpf:prenom3': result.prenom3 ?? undefined,
    'cpf:anneeNaissance': result.anneeNaissance?.toString(),
    'cpf:moisNaissance': result.moisNaissance?.toString(),
    'cpf:jourNaissance': result.jourNaissance?.toString(),
    'cpf:codeCommuneNaissance': toCodeCommuneNaissance(result),
    'cpf:codePaysNaissance': result.codePaysNaissance ?? undefined,
  };
}

function toCodeCommuneNaissance({ codeInsee, codePostal }: Result) {
  if (codeInsee) return { 'cpf:codeInseeNaissance': { 'cpf:codeInsee': codeInsee } };
  if (codePostal) return { 'cpf:codePostalNaissance': { 'cpf:codePostal': codePostal } };
  return undefined;
}
