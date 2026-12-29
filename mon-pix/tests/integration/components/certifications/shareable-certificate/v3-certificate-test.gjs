import { render } from '@1024pix/ember-testing-library';
import V3Certificate from 'mon-pix/components/certifications/shareable-certificate/v3-certificate';
import { t } from 'mon-pix/tests/helpers/setup-intl';
import { module, test } from 'qunit';

import setupIntlRenderingTest from '../../../../helpers/setup-intl-rendering';

module('Integration | Component | Certifications | Shareable certificate | v3-certificate', function (hooks) {
  setupIntlRenderingTest(hooks);

  module('when the certification framework is CORE', function () {
    test('it displays the core certificate', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const certification = store.createRecord('certification', {
        birthdate: '2000-01-22',
        birthplace: 'Paris',
        firstName: 'Jean',
        lastName: 'Bon',
        certificationDate: new Date('2018-02-15T15:15:52Z'),
        deliveredAt: new Date('2018-02-17T15:15:52Z'),
        certificationCenter: 'Université de Lyon',
        pixScore: 654,
        globalLevelLabel: 'Expert 1',
        certificationFramework: 'CORE',
      });

      // when
      const screen = await render(<template><V3Certificate @certificate={{certification}} /></template>);

      // then
      assert
        .dom(
          screen.getByRole('heading', {
            level: 2,
            name: `${t('pages.certificate.valid-status')} ${t('pages.certificate.obtained-certification.shareable-core')}`,
          }),
        )
        .exists();
    });

    test('it displays the core certificate for its owner when context is "user"', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const certification = store.createRecord('certification', {
        birthdate: '2000-01-22',
        birthplace: 'Paris',
        firstName: 'Jean',
        lastName: 'Bon',
        certificationDate: new Date('2018-02-15T15:15:52Z'),
        deliveredAt: new Date('2018-02-17T15:15:52Z'),
        certificationCenter: 'Université de Lyon',
        pixScore: 654,
        globalLevelLabel: 'Expert 1',
        certificationFramework: 'CORE',
      });

      // when
      const screen = await render(
        <template><V3Certificate @certificate={{certification}} @context="user" /></template>,
      );

      // then
      assert
        .dom(
          screen.getByRole('heading', {
            level: 2,
            name: `${t('pages.certificate.congratulations')} ${t('pages.certificate.global.explanation.default', { globalLevelLabel: certification.globalLevelLabel })}`,
          }),
        )
        .exists();
    });
  });

  module('when the certification framework is Pix Plus', function () {
    test('it displays the Pix Plus certificate', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const certification = store.createRecord('certification', {
        birthdate: '2000-01-22',
        birthplace: 'Paris',
        firstName: 'Jean',
        lastName: 'Bon',
        certificationDate: new Date('2024-06-15T10:00:00Z'),
        deliveredAt: new Date('2024-06-20T10:00:00Z'),
        certificationCenter: 'Université de Lyon',
        certificationFramework: 'EDU_1ER_DEGRE',
      });

      // when
      const screen = await render(<template><V3Certificate @certificate={{certification}} /></template>);

      // then
      assert.dom(screen.getAllByText(t('pages.certificate.frameworks.EDU.status'))[0]).exists();
      assert
        .dom(screen.queryByRole('heading', { name: t('pages.certificate.details.competences.shareable-title') }))
        .doesNotExist();
    });

    test('it displays the Pix Plus certificate for its owner when context is "user"', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const certification = store.createRecord('certification', {
        birthdate: '2000-01-22',
        birthplace: 'Paris',
        firstName: 'Jean',
        lastName: 'Doe',
        certificationDate: new Date('2026-02-15T10:00:00Z'),
        deliveredAt: new Date('2026-02-20T10:00:00Z'),
        certificationCenter: 'Université de Lyon',
        certificationFramework: 'DROIT',
        level: 'EXPERT',
        badgeUrl: 'https://example.com/badge.png',
      });

      // when
      const screen = await render(
        <template><V3Certificate @certificate={{certification}} @context="user" /></template>,
      );

      // then
      assert.dom(screen.getByText(t('pages.certificate.congratulations'))).exists();
      assert.dom(screen.queryByText(t('pages.certificate.valid-status'))).doesNotExist();
      assert.dom('.download-pdf').exists();
    });
  });
});
