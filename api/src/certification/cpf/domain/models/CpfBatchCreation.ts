import { z } from 'zod';

import { InvalidCpfBatchHeaderError } from '../errors.ts';
import type { Result, RsCode } from './Result.ts';

const NO_RS_CODE_REASON = 'rsCode: no RS code at the start date';

const HeaderSchema = z.object({
  idFlux: z.string().min(1).max(50),
  idClient: z.string().length(8),
  idContrat: z.string().min(1).max(20),
  rsCodes: z
    .array(
      z.object({
        code: z.string().min(1).max(100),
        startDate: z.iso.date(),
        minPixScore: z.number().int().min(0),
      }),
    )
    .min(1),
});

type Certification = { rsCode: string; results: Result[] };

type CpfBatchCreationProps = {
  idFlux: string;
  idClient: string;
  idContrat: string;
  certifications: Certification[];
  excludedResults: Result[];
};

export class CpfBatchCreation {
  readonly idFlux: string;
  readonly idClient: string;
  readonly idContrat: string;
  readonly certifications: Certification[];
  readonly excludedResults: Result[];

  constructor(props: CpfBatchCreationProps) {
    this.idFlux = props.idFlux;
    this.idClient = props.idClient;
    this.idContrat = props.idContrat;
    this.certifications = props.certifications;
    this.excludedResults = props.excludedResults;
  }

  static create({
    results,
    ...header
  }: {
    idFlux: string;
    idClient: string | undefined;
    idContrat: string | undefined;
    rsCodes: RsCode[];
    results: Result[];
  }): CpfBatchCreation {
    const { idFlux, idClient, idContrat, rsCodes } = parseHeader(header);

    const validatedResults: { rsCode: string; result: Result }[] = [];
    const excludedResults: Result[] = [];
    for (const result of results) {
      const rsCode = result.findRsCode(rsCodes);
      const schemaViolations = result.findSchemaViolations();
      if (rsCode && schemaViolations.length === 0) {
        validatedResults.push({ rsCode: rsCode.code, result });
      } else {
        result.exclude([...(rsCode ? [] : [NO_RS_CODE_REASON]), ...schemaViolations]);
        excludedResults.push(result);
      }
    }

    const certifications = [...Map.groupBy(validatedResults, ({ rsCode }) => rsCode)].map(([rsCode, group]) => ({
      rsCode,
      results: group.map(({ result }) => result),
    }));
    return new CpfBatchCreation({ idFlux, idClient, idContrat, certifications, excludedResults });
  }

  get validatedResults(): Result[] {
    return this.certifications.flatMap(({ results }) => results);
  }
}

function parseHeader(header: unknown) {
  const { success, data, error } = HeaderSchema.safeParse(header);
  if (success) return data;
  throw new InvalidCpfBatchHeaderError(error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`));
}
