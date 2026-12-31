import { z } from 'zod';

import { AlgorithmEngineVersion } from '../../../shared/domain/models/AlgorithmEngineVersion.js';
import { hasCoreScope } from '../../../shared/domain/models/Frameworks.js';
import type { Framework } from '../../../shared/domain/types.ts';
import {
  idTechniqueSchema,
  PassageCertification,
  type PassageCertificationProps,
  type RsCode,
  titulaireSchemaShape,
  toParisDay,
} from './PassageCertification.ts';

const OBTENTION_BY_SCORING = 'PAR_SCORING';

export const RESULT_STATUSES = {
  VALIDATED: 'validated',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
  CANCELLED_BY_JURY: 'cancelled_by_jury',
} as const;

export type ResultStatus = (typeof RESULT_STATUSES)[keyof typeof RESULT_STATUSES];

const XSD_DAY_PATTERN = /^(19|20)[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[1-2][0-9]|3[0-1])$/;

const ResultSchema = z.object({
  idTechnique: idTechniqueSchema,
  obtentionCertification: z.literal(OBTENTION_BY_SCORING),
  scoring: z.string().min(1).max(4),
  dateDebutValidite: z.string().regex(XSD_DAY_PATTERN),
  modaliteAcces: z.enum(['FORMATION_INITIALE_HORS_APPRENTISSAGE', 'CANDIDAT_LIBRE']),
  ...titulaireSchemaShape,
});

type ResultProps = PassageCertificationProps & {
  algorithmEngineVersion: number;
  status: ResultStatus;
  framework: Framework;
  deliveredAt: Date;
  pixScore: number | null;
  modaliteAcces: string | null;
};

export class Result extends PassageCertification {
  readonly algorithmEngineVersion: number;
  readonly status: ResultStatus;
  readonly framework: Framework;

  readonly obtentionCertification = OBTENTION_BY_SCORING;
  readonly scoring: string | null;
  readonly dateDebutValidite: string;
  readonly modaliteAcces: string | null;

  constructor(props: ResultProps) {
    super(props);
    this.algorithmEngineVersion = props.algorithmEngineVersion;
    this.status = props.status;
    this.framework = props.framework;

    this.scoring = props.pixScore === null ? null : String(props.pixScore);
    this.dateDebutValidite = toParisDay(props.deliveredAt);
    this.modaliteAcces = props.modaliteAcces;
  }

  isInCpfScope(rsCodes: RsCode[]): boolean {
    return this.isValidated && this.certifiesPixCore && !this.isBelowMinPixScore(rsCodes);
  }

  protected get schema() {
    return ResultSchema;
  }

  private get isValidated(): boolean {
    return this.status === RESULT_STATUSES.VALIDATED;
  }

  private get certifiesPixCore(): boolean {
    if (AlgorithmEngineVersion.isV3(this.algorithmEngineVersion)) return hasCoreScope(this.framework);
    return (
      AlgorithmEngineVersion.isV1(this.algorithmEngineVersion) ||
      AlgorithmEngineVersion.isV2(this.algorithmEngineVersion)
    );
  }

  private isBelowMinPixScore(rsCodes: RsCode[]): boolean {
    const rsCode = this.findRsCode(rsCodes);
    if (this.scoring === null || rsCode === null) return false;
    return Number(this.scoring) < rsCode.minPixScore;
  }
}
