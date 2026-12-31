import { create } from 'xmlbuilder2';

import type { CpfBatch } from '../../../domain/models/CpfBatch.ts';
import type { PassageCertification } from '../../../domain/models/PassageCertification.ts';

export function serializeFlux<T extends PassageCertification>({
  rootElement,
  namespace,
  cpfBatch: { idFlux, idClient, idContrat, certifications },
  toPassageCertification,
}: {
  rootElement: string;
  namespace: string;
  cpfBatch: CpfBatch<T>;
  toPassageCertification: (result: T) => object;
}): string {
  const flux = {
    [`cpf:${rootElement}`]: {
      '@xmlns:cpf': namespace,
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

export function toIdentificationTitulaire(result: PassageCertification) {
  return {
    'cpf:titulaire': {
      'cpf:nomNaissance': result.nomNaissance,
      'cpf:prenom1': result.prenom1,
      'cpf:prenom2': result.prenom2,
      'cpf:prenom3': result.prenom3,
      'cpf:anneeNaissance': result.anneeNaissance?.toString(),
      'cpf:moisNaissance': result.moisNaissance?.toString(),
      'cpf:jourNaissance': result.jourNaissance?.toString(),
      'cpf:codeCommuneNaissance': toCodeCommuneNaissance(result),
      'cpf:codePaysNaissance': result.codePaysNaissance,
    },
  };
}

function toCodeCommuneNaissance({ codeInsee, codePostal }: PassageCertification) {
  if (codeInsee) return { 'cpf:codeInseeNaissance': { 'cpf:codeInsee': codeInsee } };
  if (codePostal) return { 'cpf:codePostalNaissance': { 'cpf:codePostal': codePostal } };
  return undefined;
}
