import type { Competence } from '../models/Competence.ts';
import type { Certificate } from './Certificate.ts';

export type CertificationsResultsProps = {
  certifications: Certificate[];
  competences: Competence[];
};

export class CertificationsResults {
  readonly certifications: Certificate[];
  readonly competences: Competence[];

  constructor(props: CertificationsResultsProps) {
    this.certifications = props.certifications;
    this.competences = props.competences;
  }
}
