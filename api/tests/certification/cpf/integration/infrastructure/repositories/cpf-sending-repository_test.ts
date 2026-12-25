import { expect } from 'chai';

import { buildCpfSending } from '../../../../../../db/database-builder/factory/build-cpf-sending.ts';
import * as cpfSendingRepository from '../../../../../../src/certification/cpf/infrastructure/repositories/cpf-sending-repository.ts';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';

const CERTIFICATION_RESULT_ID = '00000000-0000-4000-8000-000000000001';
const OTHER_CERTIFICATION_RESULT_ID = '00000000-0000-4000-8000-000000000002';

describe('Certification | CPF | Integration | Infrastructure | Repositories | CpfSending', function () {
  describe('#saveSent', function () {
    it('saves a sent row for each certification', async function () {
      // given
      const sentAt = new Date('2026-11-15T09:00:00Z');

      // when
      await cpfSendingRepository.saveSent({
        certificationResultIds: [CERTIFICATION_RESULT_ID, OTHER_CERTIFICATION_RESULT_ID],
        idFlux: 'id-flux',
        sentAt,
      });

      // then
      const expectedSending = {
        status: 'sent',
        idFlux: 'id-flux',
        sentAt,
        exclusionReasons: null,
        processedAt: null,
        rejectionReasons: null,
      };
      expect(await findSendings()).to.deep.equal([
        { certificationResultId: CERTIFICATION_RESULT_ID, ...expectedSending },
        { certificationResultId: OTHER_CERTIFICATION_RESULT_ID, ...expectedSending },
      ]);
    });

    it('replaces the outcome of the previous sending when the certification is sent again', async function () {
      // given
      const previousSending = buildCpfSending({
        certificationResultId: CERTIFICATION_RESULT_ID,
        status: 'rejected',
        idFlux: 'previous-id-flux',
        sentAt: new Date('2026-11-01T09:00:00Z'),
        processedAt: new Date('2026-11-02T09:00:00Z'),
        rejectionReasons: ['unknown holder'],
      });
      await databaseBuilder.commit();
      const sentAt = new Date('2026-11-15T09:00:00Z');

      // when
      await cpfSendingRepository.saveSent({
        certificationResultIds: [CERTIFICATION_RESULT_ID],
        idFlux: 'id-flux',
        sentAt,
      });

      // then
      expect(await findSendings()).to.deep.equal([
        {
          certificationResultId: CERTIFICATION_RESULT_ID,
          status: 'sent',
          idFlux: 'id-flux',
          sentAt,
          exclusionReasons: null,
          processedAt: null,
          rejectionReasons: null,
        },
      ]);
      const { createdAt, updatedAt } = (await knex('cpf_sendings').first()) as { createdAt: Date; updatedAt: Date };
      expect(createdAt).to.deep.equal(previousSending.createdAt);
      expect(updatedAt).to.be.above(previousSending.updatedAt);
    });

    it('saves nothing when there is no certification', async function () {
      // when
      await cpfSendingRepository.saveSent({ certificationResultIds: [], idFlux: 'id-flux', sentAt: new Date() });

      // then
      expect(await findSendings()).to.deep.equal([]);
    });
  });

  describe('#saveExcluded', function () {
    it('saves an excluded row with its reasons for each certification', async function () {
      // when
      await cpfSendingRepository.saveExcluded([
        { certificationResultId: CERTIFICATION_RESULT_ID, exclusionReasons: ['scoring: invalid', 'prenom1: invalid'] },
      ]);

      // then
      expect(await findSendings()).to.deep.equal([
        {
          certificationResultId: CERTIFICATION_RESULT_ID,
          status: 'excluded',
          idFlux: null,
          sentAt: null,
          exclusionReasons: ['scoring: invalid', 'prenom1: invalid'],
          processedAt: null,
          rejectionReasons: null,
        },
      ]);
    });

    it('keeps the trace of a previous sending', async function () {
      // given
      const { idFlux, sentAt } = buildCpfSending({ certificationResultId: CERTIFICATION_RESULT_ID, status: 'sent' });
      await databaseBuilder.commit();

      // when
      await cpfSendingRepository.saveExcluded([
        { certificationResultId: CERTIFICATION_RESULT_ID, exclusionReasons: ['scoring: invalid'] },
      ]);

      // then
      expect(await findSendings()).to.deep.equal([
        {
          certificationResultId: CERTIFICATION_RESULT_ID,
          status: 'excluded',
          idFlux,
          sentAt,
          exclusionReasons: ['scoring: invalid'],
          processedAt: null,
          rejectionReasons: null,
        },
      ]);
    });

    it('saves nothing when there is no certification', async function () {
      // when
      await cpfSendingRepository.saveExcluded([]);

      // then
      expect(await findSendings()).to.deep.equal([]);
    });
  });
});

async function findSendings(): Promise<unknown[]> {
  return knex('cpf_sendings')
    .select(
      'certificationResultId',
      'status',
      'idFlux',
      'sentAt',
      'exclusionReasons',
      'processedAt',
      'rejectionReasons',
    )
    .orderBy('certificationResultId');
}
