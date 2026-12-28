import { expect } from 'chai';

import type { CpfSending } from '../../../../../../src/certification/cpf/domain/models/CpfSending.ts';
import * as cpfSendingRepository from '../../../../../../src/certification/cpf/infrastructure/repositories/cpf-sending-repository.ts';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

const cpfBuilders = (
  domainBuilder.certification as {
    cpf: {
      buildSentCpfSending: (props?: Partial<CpfSending>) => CpfSending;
      buildExcludedCpfSending: (props?: Partial<CpfSending>) => CpfSending;
    };
  }
).cpf;

const CERTIFICATION_RESULT_ID = '00000000-0000-4000-8000-000000000001';
const OTHER_CERTIFICATION_RESULT_ID = '00000000-0000-4000-8000-000000000002';

describe('Certification | CPF | Integration | Infrastructure | Repositories | CpfSending', function () {
  describe('#save', function () {
    it('saves the sent and the excluded certifications', async function () {
      // given
      const sentAt = new Date('2026-11-15T09:00:00Z');

      // when
      await cpfSendingRepository.save([
        cpfBuilders.buildSentCpfSending({ certificationResultId: CERTIFICATION_RESULT_ID, idFlux: 'id-flux', sentAt }),
        cpfBuilders.buildExcludedCpfSending({
          certificationResultId: OTHER_CERTIFICATION_RESULT_ID,
          exclusionReasons: ['scoring: invalid', 'prenom1: invalid'],
        }),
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

  describe('#findSentIds', function () {
    it('returns only the given certifications that were sent', async function () {
      // given
      const sentId = databaseBuilder.factory.buildCpfSending({ status: 'sent' }).certificationResultId;
      const excludedId = databaseBuilder.factory.buildCpfSending({ status: 'excluded' }).certificationResultId;
      databaseBuilder.factory.buildCpfSending({ status: 'sent' });
      await databaseBuilder.commit();

      // when
      const ids = await cpfSendingRepository.findSentIds([sentId, excludedId, CERTIFICATION_RESULT_ID]);

      // then
      expect(ids).to.deep.equal([sentId]);
    });
  });
});

async function findSendings(): Promise<unknown[]> {
  return knex('cpf_sendings')
    .select('certificationResultId', 'status', 'idFlux', 'sentAt', 'exclusionReasons')
    .orderBy('certificationResultId');
}
