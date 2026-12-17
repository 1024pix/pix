import { render } from '@1024pix/ember-testing-library';
import { click } from '@ember/test-helpers';
import Banner from 'mon-pix/components/dashboard/banner';
import { t } from 'mon-pix/tests/helpers/setup-intl';
import { module, test } from 'qunit';
import sinon from 'sinon';

import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering';

const NEW_DASHBOARD_INFO_HEADING = 'Bonjour, découvrez votre tableau de bord.';
const RESUME_PROFILE_COLLECTION_HEADING = "N'oubliez pas de finaliser votre envoi de profil !";

module('Integration | Component | Dashboard | Banner', function (hooks) {
  setupIntlRenderingTest(hooks);

  module('when there is nothing to show', function () {
    test('should not render any banner', async function (assert) {
      // when
      const screen = await render(
        <template>
          <Banner
            @show={{false}}
            @hasSeenNewDashboardInfo={{false}}
            @shouldDisplayBannerForExploreIA={{true}}
            @code="SNAP1234"
          />
        </template>,
      );

      // then
      assert.dom(screen.queryByRole('heading', { name: NEW_DASHBOARD_INFO_HEADING })).doesNotExist();
      assert.dom(screen.queryByRole('heading', { name: RESUME_PROFILE_COLLECTION_HEADING })).doesNotExist();
      assert
        .dom(screen.queryByRole('heading', { name: t('pages.dashboard.explore-ia-dashboard.banner.title') }))
        .doesNotExist();
    });
  });

  module('when user has Explore IA participations', function () {
    test('should display only the Explore IA banner', async function (assert) {
      // when
      const screen = await render(
        <template>
          <Banner
            @show={{true}}
            @hasSeenNewDashboardInfo={{false}}
            @shouldDisplayBannerForExploreIA={{true}}
            @code="SNAP1234"
          />
        </template>,
      );

      // then
      assert
        .dom(screen.getByRole('heading', { name: t('pages.dashboard.explore-ia-dashboard.banner.title') }))
        .exists();
      assert.dom(screen.queryByRole('heading', { name: NEW_DASHBOARD_INFO_HEADING })).doesNotExist();
      assert.dom(screen.queryByRole('heading', { name: RESUME_PROFILE_COLLECTION_HEADING })).doesNotExist();
    });
  });

  module('when user has no Explore IA participations', function () {
    test('should not display the Explore IA banner', async function (assert) {
      // when
      const screen = await render(
        <template>
          <Banner @show={{true}} @hasSeenNewDashboardInfo={{false}} @shouldDisplayBannerForExploreIA={{false}} />
        </template>,
      );

      // then
      assert.notOk(screen.queryByRole('heading', { name: t('pages.dashboard.explore-ia-dashboard.banner.title') }));
      assert.dom(screen.getByRole('heading', { name: NEW_DASHBOARD_INFO_HEADING })).exists();
    });

    module('new dashboard information', function () {
      test('should display it when user has not closed it before', async function (assert) {
        // when
        const screen = await render(
          <template>
            <Banner @show={{true}} @hasSeenNewDashboardInfo={{false}} @shouldDisplayBannerForExploreIA={{false}} />
          </template>,
        );

        // then
        assert.dom(screen.getByRole('heading', { name: NEW_DASHBOARD_INFO_HEADING })).exists();
      });

      test('should not display it when user has closed it before', async function (assert) {
        // when
        const screen = await render(
          <template>
            <Banner @show={{true}} @hasSeenNewDashboardInfo={{true}} @shouldDisplayBannerForExploreIA={{false}} />
          </template>,
        );

        // then
        assert.dom(screen.queryByRole('heading', { name: NEW_DASHBOARD_INFO_HEADING })).doesNotExist();
      });

      test('should call the close action when user clicks on the close button', async function (assert) {
        // given
        const closeInformationAboutNewDashboard = sinon.stub();
        const screen = await render(
          <template>
            <Banner
              @show={{true}}
              @hasSeenNewDashboardInfo={{false}}
              @shouldDisplayBannerForExploreIA={{false}}
              @closeInformationAboutNewDashboard={{closeInformationAboutNewDashboard}}
            />
          </template>,
        );

        // when
        await click(screen.getByRole('button', { name: t('common.new-information-banner.close-label') }));

        // then
        assert.true(closeInformationAboutNewDashboard.calledOnce);
      });

      test('should display the link when one is given', async function (assert) {
        // given
        const newDashboardInfoLink = { text: 'En savoir plus', url: 'https://pix.fr/nouveau-tableau-de-bord' };

        // when
        const screen = await render(
          <template>
            <Banner
              @show={{true}}
              @hasSeenNewDashboardInfo={{false}}
              @shouldDisplayBannerForExploreIA={{false}}
              @newDashboardInfoLink={{newDashboardInfoLink}}
            />
          </template>,
        );

        // then
        assert
          .dom(screen.getByRole('link', { name: 'En savoir plus' }))
          .hasAttribute('href', 'https://pix.fr/nouveau-tableau-de-bord');
      });

      test('should not display any link when link text is empty', async function (assert) {
        // given
        const newDashboardInfoLink = { text: null, url: null };

        // when
        const screen = await render(
          <template>
            <Banner
              @show={{true}}
              @hasSeenNewDashboardInfo={{false}}
              @shouldDisplayBannerForExploreIA={{false}}
              @newDashboardInfoLink={{newDashboardInfoLink}}
            />
          </template>,
        );

        // then
        assert.dom(screen.getByRole('heading', { name: NEW_DASHBOARD_INFO_HEADING })).exists();
        assert.strictEqual(screen.queryAllByRole('link').length, 0);
      });
    });

    module('profile collection campaign to resume', function () {
      test('should display the resume banner when there is a code', async function (assert) {
        // when
        const screen = await render(
          <template>
            <Banner
              @show={{true}}
              @hasSeenNewDashboardInfo={{true}}
              @shouldDisplayBannerForExploreIA={{false}}
              @code="SNAP1234"
            />
          </template>,
        );

        // then
        assert.dom(screen.getByRole('heading', { name: RESUME_PROFILE_COLLECTION_HEADING })).exists();
        assert.dom(screen.getByRole('link', { name: t('pages.dashboard.campaigns.resume.action') })).exists();
        assert.dom(screen.queryByRole('heading', { name: NEW_DASHBOARD_INFO_HEADING })).doesNotExist();
      });

      test('should display both banners when there is a code and user has not closed the new dashboard information', async function (assert) {
        // when
        const screen = await render(
          <template>
            <Banner
              @show={{true}}
              @hasSeenNewDashboardInfo={{false}}
              @shouldDisplayBannerForExploreIA={{false}}
              @code="SNAP1234"
            />
          </template>,
        );

        // then
        assert.dom(screen.getByRole('heading', { name: RESUME_PROFILE_COLLECTION_HEADING })).exists();
        assert.dom(screen.getByRole('heading', { name: NEW_DASHBOARD_INFO_HEADING })).exists();
      });

      test('should not display the resume banner when there is no code', async function (assert) {
        // when
        const screen = await render(
          <template>
            <Banner @show={{true}} @hasSeenNewDashboardInfo={{true}} @shouldDisplayBannerForExploreIA={{false}} />
          </template>,
        );

        // then
        assert.dom(screen.queryByRole('heading', { name: RESUME_PROFILE_COLLECTION_HEADING })).doesNotExist();
        assert.dom(screen.queryByRole('link', { name: t('pages.dashboard.campaigns.resume.action') })).doesNotExist();
      });
    });
  });
});
