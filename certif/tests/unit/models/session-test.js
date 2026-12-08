import { setupTest } from 'ember-qunit';
import config from 'pix-certif/config/environment';
import { CREATED, FINALIZED, PROCESSED, TO_FINALIZE } from 'pix-certif/models/session';
import { module, test } from 'qunit';

module('Unit | Model | session', function (hooks) {
  setupTest(hooks);

  module('#urlToUpload', function () {
    test('it should return the correct urlToUpload', function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const model = store.createRecord('session', { id: '1' });

      // when/then
      assert.strictEqual(model.urlToUpload, `${config.APP.API_HOST}/api/sessions/1/certification-candidates/import`);
    });
  });

  module('#urlToDownloadAttendanceSheet', function () {
    test('it should return the correct urlToDownloadAttendanceSheet', function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const model = store.createRecord('session', { id: '1' });

      // when/then
      assert.strictEqual(model.urlToDownloadAttendanceSheet, `${config.APP.API_HOST}/api/sessions/1/attendance-sheet`);
    });
  });

  module('#urlToDownloadCandidatesImportTemplate', function () {
    test('it should return the correct urlToDownloadCandidatesImportTemplate', function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const model = store.createRecord('session', { id: '1' });

      // when/then
      assert.strictEqual(
        model.urlToDownloadCandidatesImportTemplate,
        `${config.APP.API_HOST}/api/sessions/1/candidates-import-sheet`,
      );
    });
  });

  module('#urlToDownloadInvigilatorKitPdf', function () {
    test('it should return the correct urlToDownloadInvigilatorKitPdf', function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const model = store.createRecord('session', { id: '1' });

      // when/then
      assert.strictEqual(model.urlToDownloadInvigilatorKitPdf, `${config.APP.API_HOST}/api/sessions/1/invigilator-kit`);
    });
  });

  module('#isFinalized', function () {
    [
      { status: CREATED, expected: false },
      { status: TO_FINALIZE, expected: false },
      { status: FINALIZED, expected: true },
      { status: PROCESSED, expected: true },
    ].forEach(({ status, expected }) => {
      test(`it should return ${expected} when status is ${status}`, function (assert) {
        // given
        const store = this.owner.lookup('service:store');
        const model = store.createRecord('session', { id: '1', status });

        // when/then
        assert.strictEqual(model.isFinalized, expected);
      });
    });
  });

  module('#canEnrolCandidates', function () {
    [
      { status: CREATED, expected: true },
      { status: TO_FINALIZE, expected: false },
      { status: FINALIZED, expected: false },
      { status: PROCESSED, expected: false },
    ].forEach(({ status, expected }) => {
      test(`it should return ${expected} when status is ${status}`, function (assert) {
        // given
        const store = this.owner.lookup('service:store');
        const model = store.createRecord('session', { id: '1', status });

        // when/then
        assert.strictEqual(model.canEnrolCandidates, expected);
      });
    });
  });
});
