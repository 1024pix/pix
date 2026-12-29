import { render, within } from '@1024pix/ember-testing-library';
import CertificationInformationState from 'pix-admin/components/certifications/certification/informations/state';
import { assessmentResultStatus } from 'pix-admin/models/certification';
import setupIntlRenderingTest from 'pix-admin/tests/helpers/setup-intl-rendering';
import { module, test } from 'qunit';

module('Integration | Component | Certifications | Certification | Information | State', function (hooks) {
  setupIntlRenderingTest(hooks);

  let store;

  hooks.beforeEach(function () {
    store = this.owner.lookup('service:store');
  });

  test('should display certification state informations', async function (assert) {
    // given
    const certification = store.createRecord('certification', {
      lastAnswerAt: new Date(),
      status: 'rejected',
      isPublished: false,
      createdAt: new Date('2025-01-10'),
    });
    const session = store.createRecord('session', { id: '7404' });

    // when
    const screen = await render(
      <template><CertificationInformationState @certification={{certification}} @session={{session}} /></template>,
    );

    // then
    assert.dom(screen.getByRole('heading', { name: 'État Non publiée' })).exists();
    assert.dom(screen.queryByText('Annulée')).doesNotExist();

    const sessionInfo = screen.getByText('Session');
    assert.dom(sessionInfo).exists();
    assert.dom(within(sessionInfo.parentNode).getByRole('link', { name: session.id })).exists();

    const statusInfo = screen.getByText('Statut');
    assert.dom(statusInfo).exists();
    assert.dom(within(statusInfo.parentNode).getByText('Rejetée')).exists();
    const createdAtInfo = screen.getByText('Créée le');
    assert.dom(createdAtInfo).exists();
    assert.dom(within(createdAtInfo.parentNode).getByText(certification.creationDate)).exists();

    const lastAnswerAtInfo = screen.getByText('Dernière réponse le');
    assert.dom(lastAnswerAtInfo).exists();
    assert.dom(within(lastAnswerAtInfo.parentNode).getByText(certification.lastAnswerDate)).exists();
  });

  module('certification duration', function () {
    [
      { maximumDuration: '1h05', maximumDurationInMs: 65 * 60 * 1000, expectedClass: 'pix-tag--success' },
      { maximumDuration: '1h04', maximumDurationInMs: 64 * 60 * 1000, expectedClass: 'pix-tag--error' },
    ].forEach(({ maximumDuration, maximumDurationInMs, expectedClass }) => {
      test(`should display a duration of 1h05 with ${expectedClass} when the maximum duration is ${maximumDuration}`, async function (assert) {
        // given
        const certification = store.createRecord('certification', {
          version: 3,
          certificationFramework: 'CORE',
          createdAt: '2023-01-13T08:00:00Z',
          lastAnswerAt: '2023-01-13T09:05:00Z',
          maximumDurationInMs,
        });
        const session = store.createRecord('session', { id: '7404' });

        // when
        const screen = await render(
          <template><CertificationInformationState @certification={{certification}} @session={{session}} /></template>,
        );

        // then
        assert.dom(screen.getByText('01h05')).hasClass(expectedClass);
      });
    });

    [
      { title: 'the candidate has not answered', version: 3, lastAnswerAt: null },
      { title: 'the certification is not a V3', version: 2, lastAnswerAt: '2023-01-13T09:05:00Z' },
    ].forEach(({ title, version, lastAnswerAt }) => {
      test(`should not display the duration when ${title}`, async function (assert) {
        // given
        const certification = store.createRecord('certification', {
          version,
          certificationFramework: 'CORE',
          createdAt: '2023-01-13T08:00:00Z',
          lastAnswerAt,
        });
        const session = store.createRecord('session', { id: '7404' });

        // when
        const screen = await render(
          <template><CertificationInformationState @certification={{certification}} @session={{session}} /></template>,
        );

        // then
        assert.dom(screen.getByText('Dernière réponse le')).exists();
        assert.dom(screen.queryByText(/^(\d{2}h\d{2}|> 24h)$/)).doesNotExist();
      });
    });
  });

  module('when the certification is published', function () {
    test('it should display a tag', async function (assert) {
      // given
      const certification = store.createRecord('certification', {
        isPublished: true,
      });
      const session = store.createRecord('session', { id: '7404' });

      // when
      const screen = await render(
        <template><CertificationInformationState @certification={{certification}} @session={{session}} /></template>,
      );

      // then
      assert.dom(screen.getByText('Publiée')).exists();
    });
  });

  module('when the certification is cancelled', function () {
    test('it should display a tag and update the status', async function (assert) {
      // given
      const certification = store.createRecord('certification', {
        isPublished: false,
        status: assessmentResultStatus.CANCELLED,
      });
      const session = store.createRecord('session', { id: '7404' });

      // when
      const screen = await render(
        <template><CertificationInformationState @certification={{certification}} @session={{session}} /></template>,
      );

      // then
      const statusInfo = screen.getByText('Statut');
      assert.dom(statusInfo).exists();
      assert.dom(within(statusInfo.parentNode).getByText('Annulée')).exists();
    });
  });
});
