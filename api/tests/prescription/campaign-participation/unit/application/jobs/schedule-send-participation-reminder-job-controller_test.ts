import { expect } from 'chai';
import sinon from 'sinon';

import { config } from '../../../../../../config/config.js';
import { ScheduleSendParticipationReminderJobController } from '../../../../../../src/prescription/campaign-participation/application/jobs/schedule-send-participation-reminder-job-controller.ts';
import { usecases } from '../../../../../../src/prescription/campaign-participation/domain/usecases/index.js';

describe('Unit | Prescription | Campaign Participation | Application | Jobs | ScheduleSendParticipationReminderJobController', function () {
  const pgBossConfig = config.pgBoss;

  describe('#isJobEnabled', function () {
    it('should be enabled with a toggle', function () {
      sinon.stub(pgBossConfig, 'sendParticipationReminderJobEnabled').value(true);

      const controller = new ScheduleSendParticipationReminderJobController();

      expect(controller.isJobEnabled).to.equal(true);
    });

    it('should be disabled ', function () {
      sinon.stub(pgBossConfig, 'sendParticipationReminderJobEnabled').value(false);

      const controller = new ScheduleSendParticipationReminderJobController();

      expect(controller.isJobEnabled).to.equal(false);
    });
  });

  describe('#handle', function () {
    it('should call the usecase', async function () {
      // given
      sinon.stub(usecases, 'sendParticipationReminderEmails');
      sinon.stub(pgBossConfig, 'sendParticipationReminderJobEnabled').value(true);
      const controller = new ScheduleSendParticipationReminderJobController();

      // when
      await controller.handle();

      // then
      expect(usecases.sendParticipationReminderEmails).to.have.been.calledWith();
    });
  });
});
