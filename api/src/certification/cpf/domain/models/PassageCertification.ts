import type { UUID } from 'node:crypto';

import { z } from 'zod';

const PARIS_DAY_FORMAT = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' });
const FOREIGN_INSEE_CODE_PREFIX = '99';

const XSD_NAME_PATTERN = /^[-A-Za-zÀ-ÖØ-öø-ÿ' ]+$/;
const xsdName = z.string().min(1).max(60).regex(XSD_NAME_PATTERN);

export const idTechniqueSchema = z.string().min(1).max(255);

export const titulaireSchemaShape = {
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
};

export type RsCode = { code: string; startDate: string; minPixScore: number };

export type PassageCertificationProps = {
  idTechnique: UUID;
  startedAt: Date;
  nomNaissance: string | null;
  prenom1: string | null;
  prenom2: string | null;
  prenom3: string | null;
  birthdate: string | null;
  birthINSEECode: string | null;
  birthPostalCode: string | null;
};

/** What the CDC creation and deletion schemas have in common: the certification taken and its holder */
export abstract class PassageCertification {
  readonly startedAt: Date;

  readonly idTechnique: UUID;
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

  protected constructor(props: PassageCertificationProps) {
    this.startedAt = props.startedAt;

    this.idTechnique = props.idTechnique;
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

  protected abstract get schema(): z.ZodType;

  findRsCode(rsCodes: RsCode[]): RsCode | null {
    const startDay = toParisDay(this.startedAt);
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
    const { success, error } = this.schema.safeParse(this);
    if (success) return [];
    return error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  }
}

export function toParisDay(date: Date): string {
  return PARIS_DAY_FORMAT.format(date);
}

function toBirthPlace({ birthINSEECode, birthPostalCode }: PassageCertificationProps) {
  const noBirthPlace = { codeInsee: null, codePostal: null, codePaysNaissance: null };
  if (birthINSEECode?.startsWith(FOREIGN_INSEE_CODE_PREFIX)) {
    return { ...noBirthPlace, codePaysNaissance: birthINSEECode.slice(FOREIGN_INSEE_CODE_PREFIX.length) };
  }
  if (birthINSEECode) {
    return { ...noBirthPlace, codeInsee: birthINSEECode };
  }
  return { ...noBirthPlace, codePostal: birthPostalCode };
}
