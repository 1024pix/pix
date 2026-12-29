import {
  ImpactfulCategories,
  ImpactfulSubcategories,
} from '../../../shared/domain/models/CertificationIssueReportCategory.js';

type IssueReport = {
  category: string;
  subcategory: string | null;
  resolvedAt: Date | null;
};

export type JurySessionCountersProps = {
  startedCertifications?: number;
  certificationsWithScoringError?: number;
  issueReports?: IssueReport[];
};

export class JurySessionCounters {
  /** Number of certifications that are still ongoing */
  readonly startedCertifications: number;

  /** Number of certifications that ended up with errors during scoring */
  readonly certificationsWithScoringError: number;

  /** Number of issue reports that was raised during the session */
  readonly issueReports: number;

  /** Number of issue reports that are not resolved and requires a jury decision */
  readonly impactfullIssueReports: number;

  constructor({
    startedCertifications = 0,
    certificationsWithScoringError = 0,
    issueReports = [],
  }: JurySessionCountersProps) {
    this.startedCertifications = startedCertifications;
    this.certificationsWithScoringError = certificationsWithScoringError;
    this.issueReports = issueReports.length;

    // TODO : fichier de test du read model, ce calcul contient + de variantes qu'on le teste dans le test d'integ du repo
    this.impactfullIssueReports = this.#countImpactfulIssueReport(issueReports);
  }

  #countImpactfulIssueReport(issueReports: IssueReport[]) {
    const impactfulIssueReports = issueReports.filter((issueReport) => {
      return this.#isImpactfulIssueReport(issueReport) && this.#isUnresolvedIssueReport(issueReport);
    });

    return impactfulIssueReports.length;
  }

  #isImpactfulIssueReport({ category, subcategory }: IssueReport) {
    return (
      ImpactfulCategories.includes(category) || (subcategory !== null && ImpactfulSubcategories.includes(subcategory))
    );
  }

  #isUnresolvedIssueReport(issueReport: IssueReport) {
    return !issueReport.resolvedAt;
  }
}
