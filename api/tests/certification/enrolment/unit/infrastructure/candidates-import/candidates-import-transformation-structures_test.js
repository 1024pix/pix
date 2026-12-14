import { expect } from 'chai';

import { getTransformationStructsForPixCertifCandidatesImport } from '../../../../../../src/certification/enrolment/infrastructure/candidates-import/candidates-import-transformation-structures.js';
import { getI18n } from '../../../../../../src/shared/infrastructure/i18n/i18n.js';

describe('Unit | infrastructure | candidates-import | candidates-import-transformation-structures', function () {
  describe('#getTransformationStructsForPixCertifCandidatesImport', function () {
    it('includes the accessibility header', function () {
      // when
      const { headers } = getTransformationStructsForPixCertifCandidatesImport({
        i18n: getI18n('fr'),
        habilitations: [],
        isSco: true,
      });

      // then
      expect(headers).to.include('Accessibilité');
    });

    it('does not require the accessibility header, so that files from older templates can still be imported', function () {
      // when
      const { requiredHeaders } = getTransformationStructsForPixCertifCandidatesImport({
        i18n: getI18n('fr'),
        habilitations: [],
        isSco: true,
      });

      // then
      expect(requiredHeaders).not.to.include('Accessibilité');
      expect(requiredHeaders).to.include('* Nom de naissance');
    });

    describe('accessibilityAdjustmentNeeded transformation', function () {
      let transformFn;

      beforeEach(function () {
        const { transformStruct } = getTransformationStructsForPixCertifCandidatesImport({
          i18n: getI18n('fr'),
          habilitations: [],
          isSco: true,
        });
        transformFn = transformStruct.find(({ property }) => property === 'accessibilityAdjustmentNeeded').transformFn;
      });

      ['Oui', 'oui', ' OUI '].forEach((cellValue) => {
        it(`returns true when cell value is "${cellValue}"`, function () {
          expect(transformFn(cellValue)).to.be.true;
        });
      });

      [undefined, null, '', 'Non', 0].forEach((cellValue) => {
        it(`returns false when cell value is ${JSON.stringify(cellValue)}`, function () {
          expect(transformFn(cellValue)).to.be.false;
        });
      });
    });
  });
});
