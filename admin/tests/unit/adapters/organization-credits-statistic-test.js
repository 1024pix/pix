import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';

module('Unit | Adapters | organization-credits-statistic', function (hooks) {
  setupTest(hooks);

  module('#urlForQueryRecord', function () {
    test('should build url from organizationId', function (assert) {
      // given
      const adapter = this.owner.lookup('adapter:organization-credits-statistic');
      const organizationId = 777;

      // when
      const url = adapter.urlForQueryRecord({ organizationId });

      // then
      assert.true(url.endsWith(`/admin/organizations/${organizationId}/credits-statistics`));
    });
  });
});
