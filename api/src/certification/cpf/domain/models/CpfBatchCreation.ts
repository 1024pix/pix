import { z } from 'zod';

import { InvalidCpfBatchHeaderError } from '../errors.ts';
import type { Result, RsCode } from './Result.ts';

const NO_RS_CODE_REASON = 'rsCode: no RS code at the start date';
const ISO_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const HeaderSchema = z.object({
  idFlux: z.string().min(1).max(50),
  idClient: z.string().length(8),
  idContrat: z.string().min(1).max(20),
  rsCodes: z
    .array(
      z.object({
        code: z.string().min(1).max(100),
        startDate: z.string().regex(ISO_DAY_PATTERN),
      }),
    )
    .min(1),
});

type CpfBatchCreationHeader = {
  idFlux: string;
  idClient: string | undefined;
  idContrat: string | undefined;
  rsCodes: RsCode[];
};

type CpfBatchCreationProps = CpfBatchCreationHeader & {
  validatedResults: Result[];
  excludedResults: Result[];
};

export class CpfBatchCreation {
  readonly idFlux: string;
  readonly idClient: string | undefined;
  readonly idContrat: string | undefined;
  readonly rsCodes: RsCode[];
  readonly validatedResults: Result[];
  readonly excludedResults: Result[];

  constructor(props: CpfBatchCreationProps) {
    this.idFlux = props.idFlux;
    this.idClient = props.idClient;
    this.idContrat = props.idContrat;
    this.rsCodes = props.rsCodes;
    this.validatedResults = props.validatedResults;
    this.excludedResults = props.excludedResults;
  }

  static create({ results, ...header }: CpfBatchCreationHeader & { results: Result[] }): CpfBatchCreation {
    assertValidHeader(header);

    const validatedResults: Result[] = [];
    const excludedResults: Result[] = [];
    for (const result of results) {
      const reasons = findExclusionReasons(result, header.rsCodes);
      if (reasons.length > 0) {
        result.exclude(reasons);
        excludedResults.push(result);
      } else {
        validatedResults.push(result);
      }
    }
    return new CpfBatchCreation({ ...header, validatedResults, excludedResults });
  }

  get certifications(): { rsCode: string; results: Result[] }[] {
    const resultsWithRsCode = this.validatedResults.flatMap((result) => {
      const rsCode = result.findRsCode(this.rsCodes);
      return rsCode ? [{ rsCode, result }] : [];
    });
    return [...Map.groupBy(resultsWithRsCode, ({ rsCode }) => rsCode)].map(([rsCode, group]) => ({
      rsCode,
      results: group.map(({ result }) => result),
    }));
  }
}

function assertValidHeader(header: CpfBatchCreationHeader): void {
  const { success, error } = HeaderSchema.safeParse(header);
  if (success) return;
  throw new InvalidCpfBatchHeaderError(error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`));
}

function findExclusionReasons(result: Result, rsCodes: RsCode[]): string[] {
  const rsCodeReasons = result.findRsCode(rsCodes) ? [] : [NO_RS_CODE_REASON];
  return [...rsCodeReasons, ...result.validate()];
}
