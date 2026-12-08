import { expect } from 'chai';

import { usecases } from '../../../../../src/identity-access-management/domain/usecases/index.js';
import { LegalDocumentService } from '../../../../../src/legal-documents/domain/models/LegalDocumentService.js';
import { LegalDocumentType } from '../../../../../src/legal-documents/domain/models/LegalDocumentType.js';
import { databaseBuilder, knex } from '../../../../tooling/databases.js';

const { PIX_APP } = LegalDocumentService.VALUES;
const { TOS } = LegalDocumentType.VALUES;

describe('Integration | Identity Access Management | Domain | UseCase | accept-pix-app-terms-of-service', function () {
  it('accepts Pix App terms of service', async function () {
    // given
    const legalDocumentVersionId = databaseBuilder.factory.buildLegalDocumentVersion({
      service: PIX_APP,
      type: TOS,
    }).id;
    const userId = databaseBuilder.factory.buildUser().id;
    await databaseBuilder.commit();

    // when
    await usecases.acceptPixAppTermsOfService({ userId });

    // then
    const legalDocumentVersionUserAcceptance = await knex('legal-document-version-user-acceptances')
      .select()
      .where({ legalDocumentVersionId, userId })
      .first();
    expect(legalDocumentVersionUserAcceptance).to.exist;
  });
});
