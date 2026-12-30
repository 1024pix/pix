import Model, { attr } from '@warp-drive/legacy/model';

export default class IsCertifiable extends Model {
  @attr('boolean') isCertifiable;
  @attr('number') certifiableCompetencesCount;
  @attr('number') minimumCertifiableCompetencesForCertificability;
  @attr doubleCertificationEligibility;

  get isCleaEligible() {
    return !!this.doubleCertificationEligibility?.isEligible;
  }
}
