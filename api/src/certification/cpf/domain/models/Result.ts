import type { UUID } from 'node:crypto';

import { z } from 'zod';

import { AlgorithmEngineVersion } from '../../../shared/domain/models/AlgorithmEngineVersion.js';
import { hasCoreScope } from '../../../shared/domain/models/Frameworks.js';
import type { Framework } from '../../../shared/domain/types.ts';

const PARIS_DAY_FORMAT = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' });
const FOREIGN_INSEE_CODE_PREFIX = '99';
const OBTENTION_BY_SCORING = 'PAR_SCORING';

export const RESULT_STATUSES = {
  VALIDATED: 'validated',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
  CANCELLED_BY_JURY: 'cancelled_by_jury',
} as const;

export type ResultStatus = (typeof RESULT_STATUSES)[keyof typeof RESULT_STATUSES];

export type RsCode = { code: string; startDate: string; minPixScore: number };

const XSD_DAY_PATTERN = /^(19|20)[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[1-2][0-9]|3[0-1])$/;
const XSD_NAME_PATTERN = /^[-A-Za-zÀ-ÖØ-öø-ÿ' ]+$/;
const xsdName = z.string().min(1).max(60).regex(XSD_NAME_PATTERN);

const PassageCertificationSchema = z.object({
  idTechnique: z.string().min(1).max(255),
  obtentionCertification: z.literal(OBTENTION_BY_SCORING),
  scoring: z.string().min(1).max(4),
  dateDebutValidite: z.string().regex(XSD_DAY_PATTERN),
  modaliteAcces: z.enum(['FORMATION_INITIALE_HORS_APPRENTISSAGE', 'CANDIDAT_LIBRE']),
  nomNaissance: xsdName,
  prenom1: xsdName,
  prenom2: xsdName.nullable(),
  prenom3: xsdName.nullable(),
  anneeNaissance: z.number().int().min(1900).max(2099),
  moisNaissance: z.number().int().min(1).max(12).nullable(),
  jourNaissance: z.number().int().min(1).max(31).nullable(),
  codeInsee: z.string().length(5).nullable(),
  codePostal: z.string().min(1).max(9).nullable(),
  codePaysNaissance: z.string().length(3).nullable(),
});

type ResultProps = {
  idTechnique: UUID;
  algorithmEngineVersion: number;
  status: ResultStatus;
  framework: Framework;
  startedAt: Date;
  deliveredAt: Date;
  pixScore: number | null;
  modaliteAcces: string | null;
  nomNaissance: string | null;
  prenom1: string | null;
  prenom2: string | null;
  prenom3: string | null;
  birthdate: string | null;
  birthINSEECode: string | null;
  birthPostalCode: string | null;
};

export class Result {
  readonly algorithmEngineVersion: number;
  readonly status: ResultStatus;
  readonly framework: Framework;
  readonly startedAt: Date;

  readonly idTechnique: UUID;
  readonly obtentionCertification = OBTENTION_BY_SCORING;
  readonly scoring: string | null;
  readonly dateDebutValidite: string;
  readonly modaliteAcces: string | null;
  readonly nomNaissance: string | null;
  readonly prenom1: string | null;
  readonly prenom2: string | null;
  readonly prenom3: string | null;
  readonly anneeNaissance: number | null;
  readonly moisNaissance: number | null;
  readonly jourNaissance: number | null;
  readonly codeInsee: string | null;
  readonly codePostal: string | null;
  readonly codePaysNaissance: string | null;

  exclusionReasons: string[] = [];

  constructor(props: ResultProps) {
    this.algorithmEngineVersion = props.algorithmEngineVersion;
    this.status = props.status;
    this.framework = props.framework;
    this.startedAt = props.startedAt;

    this.idTechnique = props.idTechnique;
    this.scoring = props.pixScore === null ? null : String(props.pixScore);
    this.dateDebutValidite = PARIS_DAY_FORMAT.format(props.deliveredAt);
    this.modaliteAcces = props.modaliteAcces;
    this.nomNaissance = props.nomNaissance;
    this.prenom1 = props.prenom1;
    this.prenom2 = props.prenom2;
    this.prenom3 = props.prenom3;

    const [anneeNaissance, moisNaissance, jourNaissance] = props.birthdate?.split('-').map(Number) ?? [];
    this.anneeNaissance = anneeNaissance ?? null;
    this.moisNaissance = moisNaissance ?? null;
    this.jourNaissance = jourNaissance ?? null;

    const birthPlace = toBirthPlace(props);
    this.codeInsee = birthPlace.codeInsee;
    this.codePostal = birthPlace.codePostal;
    this.codePaysNaissance = birthPlace.codePaysNaissance;
  }

  isInCpfScope(rsCodes: RsCode[]): boolean {
    return this.isValidated && this.certifiesPixCore && !this.isBelowMinPixScore(rsCodes);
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

  findRsCode(rsCodes: RsCode[]): RsCode | null {
    const startDay = PARIS_DAY_FORMAT.format(this.startedAt);
    const latestStartedRsCode = rsCodes
      .filter(({ startDate }) => startDate <= startDay)
      .toSorted((a, b) => b.startDate.localeCompare(a.startDate))
      .at(0);
    return latestStartedRsCode ?? null;
  }

  exclude(reasons: string[]): void {
    this.exclusionReasons = reasons;
  }

  findSchemaViolations(): string[] {
    const { success, error } = PassageCertificationSchema.safeParse(this);
    if (success) return [];
    return error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  }
}

function toBirthPlace({ birthINSEECode, birthPostalCode }: ResultProps) {
  const noBirthPlace = { codeInsee: null, codePostal: null, codePaysNaissance: null };
  if (birthINSEECode?.startsWith(FOREIGN_INSEE_CODE_PREFIX)) {
    return { ...noBirthPlace, codePaysNaissance: birthINSEECode.slice(FOREIGN_INSEE_CODE_PREFIX.length) };
  }
  if (birthINSEECode) {
    return { ...noBirthPlace, codeInsee: birthINSEECode };
  }
  return { ...noBirthPlace, codePostal: birthPostalCode };
}
