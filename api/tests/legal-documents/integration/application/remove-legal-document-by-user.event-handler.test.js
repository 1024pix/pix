import { expect } from 'chai';

import { RemoveLegalDocumentByUsersEventHandler } from '../../../../src/legal-documents/application/remove-legal-document-by-users.event-handler.js';
import { databaseBuilder, knex } from '../../../tooling/databases.js';

describe('Integration | Legal Documents | Application | remove-legal-document-by-users-event-handler', function () {
  describe('#handle', function () {
    it('should remove all legal document acceptances of the user', async function () {
      // given
      const user = databaseBuilder.factory.buildUser();
      const legalDocumentVersion = databaseBuilder.factory.buildPixAppTos();
      databaseBuilder.factory.buildLegalDocumentVersionUserAcceptance({
        userId: user.id,
        legalDocumentVersionId: legalDocumentVersion.id,
      });
      await databaseBuilder.commit();

      // when
      const handler = new RemoveLegalDocumentByUsersEventHandler();
      await handler.handle({ data: { userId: user.id } });

      // then
      const userAcceptances = await knex('legal-document-version-user-acceptances').where({ userId: user.id });
      expect(userAcceptances).to.have.lengthOf(0);
    });

    it('handles several users', async function () {
      // given
      const legalDocumentVersion = databaseBuilder.factory.buildPixAppTos();

      const user1 = databaseBuilder.factory.buildUser();
      databaseBuilder.factory.buildLegalDocumentVersionUserAcceptance({
        userId: user1.id,
        legalDocumentVersionId: legalDocumentVersion.id,
      });

      const user2 = databaseBuilder.factory.buildUser();
      databaseBuilder.factory.buildLegalDocumentVersionUserAcceptance({
        userId: user2.id,
        legalDocumentVersionId: legalDocumentVersion.id,
      });

      await databaseBuilder.commit();

      const handler = new RemoveLegalDocumentByUsersEventHandler();
      const data = { userIds: [user1.id, user2.id] };

      // when
      await handler.handle({ data });

      // then
      const userAcceptances = await knex
        .select()
        .from('legal-document-version-user-acceptances')
        .whereIn('userId', [user1.id, user2.id]);
      expect(userAcceptances).to.have.lengthOf(0);
    });
  });
});
