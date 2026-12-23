import { expect } from 'chai';

import { CpfSending } from '../../../../../../src/certification/cpf/domain/models/CpfSending.ts';
import * as cpfSendingRepository from '../../../../../../src/certification/cpf/infrastructure/repositories/cpf-sending-repository.ts';
import { knex } from '../../../../../tooling/databases.js';

const CERTIFICATION_RESULT_ID = '00000000-0000-4000-8000-000000000001';
const OTHER_CERTIFICATION_RESULT_ID = '00000000-0000-4000-8000-000000000002';

describe('Certification | CPF | Integration | Infrastructure | Repositories | CpfSending', function () {
  describe('#save', function () {
    it('saves the sent and the excluded certifications', async function () {
      // given
      const sentAt = new Date('2026-11-15T09:00:00Z');

      // when
      await cpfSendingRepository.save([
        { certificationResultId: CERTIFICATION_RESULT_ID, status: CpfSending.Status.SENT, idFlux: 'id-flux', sentAt },
        {
          certificationResultId: OTHER_CERTIFICATION_RESULT_ID,
          status: CpfSending.Status.EXCLUDED,
          exclusionReasons: ['scoring: invalid', 'prenom1: invalid'],
        },
      ]);

      // then
      expect(await findSendings()).to.deep.equal([
        {
          certificationResultId: CERTIFICATION_RESULT_ID,
          status: 'sent',
          idFlux: 'id-flux',
          sentAt,
          exclusionReasons: null,
        },
        {
          certificationResultId: OTHER_CERTIFICATION_RESULT_ID,
          status: 'excluded',
          idFlux: null,
          sentAt: null,
          exclusionReasons: ['scoring: invalid', 'prenom1: invalid'],
        },
      ]);
    });

    it('saves nothing when there is no certification', async function () {
      // when
      await cpfSendingRepository.save([]);

      // then
      expect(await findSendings()).to.deep.equal([]);
    });
  });
});

async function findSendings(): Promise<unknown[]> {
  return knex('cpf_sendings')
    .select('certificationResultId', 'status', 'idFlux', 'sentAt', 'exclusionReasons')
    .orderBy('certificationResultId');
}
