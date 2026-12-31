import { render } from '@1024pix/ember-testing-library';
import EmberObject from '@ember/object';
import Content from 'mon-pix/components/dashboard/content';
import { t } from 'mon-pix/tests/helpers/setup-intl';
import { module, test } from 'qunit';
import sinon from 'sinon';

import { stubCurrentUserService } from '../../../helpers/service-stubs';
import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering';

module('Integration | Component | Dashboard | Content', function (hooks) {
  setupIntlRenderingTest(hooks);

  const pixScore = 105;

  test('should render component', async function (assert) {
    // given
    stubCurrentUserService(
      this.owner,
      {
        firstName: 'Banana',
        lastName: 'Split',
        email: 'banana.split@example.net',
        hasSeenNewDashboardInfo: false,
        profile: { pixScore },
      },
      { withStoreStubbed: false },
    );

    const model = {
      campaignParticipationOverviews: [],
      combinedCourseParticipationsForExploreIA: [],
      scorecards: [],
    };

    // when
    const screen = await render(<template><Content @model={{model}} /></template>);

    // then
    assert.dom(screen.getByRole('heading', { level: 1, name: t('pages.dashboard.title') })).exists();
  });

  test('should display the welcome message with the user firstname', async function (assert) {
    // given
    stubCurrentUserService(
      this.owner,
      {
        firstName: 'Banana',
        lastName: 'Split',
        email: 'banana.split@example.net',
        hasSeenNewDashboardInfo: false,
        profile: { pixScore },
      },
      { withStoreStubbed: false },
    );

    const model = {
      campaignParticipationOverviews: [],
      combinedCourseParticipationsForExploreIA: [],
      scorecards: [],
    };

    // when
    const screen = await render(<template><Content @model={{model}} /></template>);

    // then
    assert.dom(screen.getByRole('heading', { name: t('pages.dashboard.welcome', { firstName: 'Banana' }) })).exists();
  });

  module('campaign-participation-overview rendering', function (hooks) {
    hooks.beforeEach(function () {
      stubCurrentUserService(
        this.owner,
        {
          firstName: 'Banana',
          lastName: 'Split',
          email: 'banana.split@example.net',
          hasSeenNewDashboardInfo: false,
          profile: { pixScore },
        },
        { withStoreStubbed: false },
      );
    });

    test('should render campaign participation when there is at least one campaign participation overviews', async function (assert) {
      // given
      const campaignParticipationOverview = EmberObject.create({
        isShared: false,
        createdAt: '2020-12-10T15:16:20.109Z',
        assessmentState: 'started',
        campaignTitle: 'My campaign',
        organizationName: 'My organization',
      });
      const model = {
        campaignParticipationOverviews: [campaignParticipationOverview],
        combinedCourseParticipationsForExploreIA: [],
        scorecards: [],
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert.dom(screen.getByRole('heading', { name: t('pages.dashboard.campaigns.title') })).exists();
      assert.dom(screen.getByRole('link', { name: t('pages.dashboard.campaigns.tests-link') })).exists();
    });

    test('should not render campaign participations when there is no campaign participation overviews', async function (assert) {
      // given
      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: [],
        scorecards: [],
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert.dom(screen.queryByRole('heading', { name: t('pages.dashboard.campaigns.title') })).doesNotExist();
      assert.dom(screen.queryByRole('link', { name: t('pages.dashboard.campaigns.tests-link') })).doesNotExist();
    });
  });

  module('recommended competence-card rendering', function (hooks) {
    hooks.beforeEach(function () {
      stubCurrentUserService(
        this.owner,
        {
          firstName: 'Banana',
          lastName: 'Split',
          email: 'banana.split@example.net',
          hasSeenNewDashboardInfo: false,
          profile: { pixScore },
        },
        { withStoreStubbed: false },
      );
    });

    test('should render competence-card when there is at least one competence-card not started', async function (assert) {
      // given
      const scorecard = { isNotStarted: true };
      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: [],
        scorecards: [scorecard],
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert.dom(screen.getByRole('heading', { name: t('pages.dashboard.recommended-competences.title') })).exists();
      assert
        .dom(screen.getByRole('link', { name: t('pages.dashboard.recommended-competences.extra-information') }))
        .exists();
    });

    test('should not render competence-card when there is no competence-card', async function (assert) {
      // given
      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: [],
        scorecards: [],
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert
        .dom(screen.queryByRole('link', { name: t('pages.dashboard.recommended-competences.extra-information') }))
        .doesNotExist();
      assert
        .dom(screen.queryByRole('heading', { name: t('pages.dashboard.recommended-competences.title') }))
        .doesNotExist();
      assert
        .dom(screen.queryByRole('link', { name: t('pages.dashboard.recommended-competences.profile-link') }))
        .doesNotExist();
    });

    test('should render the four first non started competence cards from the received arguments', async function (assert) {
      // given
      const scorecards = [
        { id: '1', index: '1.1', isNotStarted: true, name: 'Compétence 1' },
        { id: '2', index: '1.2', isNotStarted: true, name: 'Compétence 2' },
        { id: '3', index: '3.1', isNotStarted: true, name: 'Compétence 3' },
        { id: '5', index: '1.3', isNotStarted: false, name: 'Compétence 4' },
        { id: '4', index: '2.4', isNotStarted: true, name: 'Compétence 5' },
        { id: '6', index: '1.4', isNotStarted: true, name: 'Compétence 6' },
      ];
      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: [],
        scorecards,
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert.strictEqual(screen.getAllByRole('article').length, 4);
      assert.dom(screen.getByRole('link', { name: 'Compétence 1 Compétence non commencée' })).exists();
      assert.dom(screen.getByRole('link', { name: 'Compétence 2 Compétence non commencée' })).exists();
      assert.dom(screen.getByRole('link', { name: 'Compétence 5 Compétence non commencée' })).exists();
      assert.dom(screen.getByRole('link', { name: 'Compétence 6 Compétence non commencée' })).exists();
    });
  });

  module('improvable competence-card rendering', function (hooks) {
    hooks.beforeEach(function () {
      stubCurrentUserService(
        this.owner,
        {
          firstName: 'Banana',
          lastName: 'Split',
          email: 'banana.split@example.net',
          hasSeenNewDashboardInfo: false,
          profile: { pixScore },
        },
        { withStoreStubbed: false },
      );
    });

    test('should render competence-card when there is at least one competence-card not started', async function (assert) {
      // given
      const scorecard = { isImprovable: true };
      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: [],
        scorecards: [scorecard],
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert.ok(screen.getByText(t('pages.dashboard.improvable-competences.subtitle')));
    });

    test('should not render competence-card when there is no competence-card', async function (assert) {
      // given
      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: [],
        scorecards: [],
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert.notOk(screen.queryByText(t('pages.dashboard.improvable-competences.subtitle')));
    });

    test('should render the four first non improvable competence cards from the received arguments', async function (assert) {
      // given
      const scorecards = [
        { id: '1', index: '1.1', isImprovable: true, name: 'Compétence 1' },
        { id: '2', index: '1.2', isImprovable: true, name: 'Compétence 2' },
        { id: '3', index: '3.1', isImprovable: true, name: 'Compétence 3' },
        { id: '5', index: '1.3', isImprovable: false, name: 'Compétence 4' },
        { id: '4', index: '2.4', isImprovable: true, name: 'Compétence 5' },
        { id: '4', index: '1.4', isImprovable: true, name: 'Compétence 6' },
      ];
      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: [],
        scorecards,
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert.strictEqual(screen.getAllByRole('article').length, 4);
      assert
        .dom(screen.getByRole('link', { name: 'Compétence 1 Niveau actuel: . Le prochain niveau est complété à %.' }))
        .exists();
      assert
        .dom(screen.getByRole('link', { name: 'Compétence 2 Niveau actuel: . Le prochain niveau est complété à %.' }))
        .exists();
      assert
        .dom(screen.getByRole('link', { name: 'Compétence 5 Niveau actuel: . Le prochain niveau est complété à %.' }))
        .exists();
      assert
        .dom(screen.getByRole('link', { name: 'Compétence 6 Niveau actuel: . Le prochain niveau est complété à %.' }))
        .exists();
    });
  });

  module('started competence-card rendering', function (hooks) {
    hooks.beforeEach(function () {
      stubCurrentUserService(
        this.owner,
        {
          firstName: 'Banana',
          lastName: 'Split',
          email: 'banana.split@example.net',
          hasSeenNewDashboardInfo: false,
          profile: { pixScore },
        },
        { withStoreStubbed: false },
      );
    });

    test('should render competence-card when there is at least one competence-card started', async function (assert) {
      // given
      const scorecard = { isStarted: true };
      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: [],
        scorecards: [scorecard],
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert.dom(screen.getByRole('heading', { name: t('pages.dashboard.started-competences.title') })).exists();
    });

    test('should not render competence-card when there is no competence-card', async function (assert) {
      // given
      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: [],
        scorecards: [],
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert
        .dom(screen.queryByRole('heading', { name: t('pages.dashboard.started-competences.title') }))
        .doesNotExist();
    });

    test('should render the four first started competence cards from the received arguments', async function (assert) {
      // given
      const scorecards = [
        { id: '1', index: '1.1', isStarted: true, name: 'Compétence 1' },
        { id: '2', index: '1.2', isStarted: true, name: 'Compétence 2' },
        { id: '3', index: '3.1', isStarted: true, name: 'Compétence 3' },
        { id: '5', index: '1.3', isStarted: false, name: 'Compétence 4' },
        { id: '4', index: '2.4', isStarted: true, name: 'Compétence 5' },
        { id: '4', index: '1.4', isStarted: true, name: 'Compétence 6' },
      ];
      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: [],
        scorecards,
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then

      assert.strictEqual(screen.getAllByRole('article').length, 4);
      assert
        .dom(screen.getByRole('link', { name: 'Compétence 1 Niveau actuel: . Le prochain niveau est complété à %.' }))
        .exists();
      assert
        .dom(screen.getByRole('link', { name: 'Compétence 2 Niveau actuel: . Le prochain niveau est complété à %.' }))
        .exists();
      assert
        .dom(screen.getByRole('link', { name: 'Compétence 5 Niveau actuel: . Le prochain niveau est complété à %.' }))
        .exists();
      assert
        .dom(screen.getByRole('link', { name: 'Compétence 6 Niveau actuel: . Le prochain niveau est complété à %.' }))
        .exists();
    });
  });

  module('new dashboard info rendering', function () {
    test('should display NewInformation on dashboard if user has not close it before', async function (assert) {
      // given
      stubCurrentUserService(
        this.owner,
        {
          profile: { pixScore },
          hasSeenNewDashboardInfo: false,
        },
        { withStoreStubbed: false },
      );

      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: [],
        scorecards: [],
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert.dom(screen.getByRole('heading', { name: 'Bonjour, découvrez votre tableau de bord.' })).exists();
    });

    test('should not display NewInformation on dashboard if user has close it before', async function (assert) {
      // given
      stubCurrentUserService(
        this.owner,
        {
          profile: { pixScore },
          hasSeenNewDashboardInfo: true,
        },
        { withStoreStubbed: false },
      );

      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: [],
        scorecards: [],
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert.dom(screen.queryByRole('heading', { name: 'Bonjour, découvrez votre tableau de bord.' })).doesNotExist();
    });

    test('should display link on new dashboard banner when domain is pix.fr', async function (assert) {
      // given
      const domainService = this.owner.lookup('service:currentDomain');
      sinon.stub(domainService, 'getExtension').returns('fr');

      stubCurrentUserService(
        this.owner,
        {
          firstName: 'Banana',
          lastName: 'Split',
          email: 'banana.split@example.net',
          hasSeenNewDashboardInfo: false,
          profile: { pixScore },
        },
        { withStoreStubbed: false },
      );

      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: [],
        scorecards: [],
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert
        .dom(screen.getByRole('link', { name: t('pages.dashboard.presentation.link.text') }))
        .hasAttribute('href', t('pages.dashboard.presentation.link.url'));
    });

    test('should hide link on new dashboard banner when domain is pix.org', async function (assert) {
      // given
      sinon.stub(this.owner.lookup('service:currentDomain'), 'getExtension').returns('org');
      stubCurrentUserService(
        this.owner,
        {
          firstName: 'Banana',
          lastName: 'Split',
          email: 'banana.split@example.net',
          hasSeenNewDashboardInfo: false,
          profile: { pixScore },
        },
        { withStoreStubbed: false },
      );

      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: [],
        scorecards: [],
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert.dom(screen.getByRole('heading', { name: 'Bonjour, découvrez votre tableau de bord.' })).exists();
      assert.dom(screen.queryByRole('link', { name: t('pages.dashboard.presentation.link.text') })).doesNotExist();
    });
  });

  module('exploreIA info rendering', function () {
    test('should display ExploreIA info on dashboard if user has exploreIA participations', async function (assert) {
      // given
      const currentUser = stubCurrentUserService(
        this.owner,
        {
          profile: { pixScore },
        },
        { withStoreStubbed: false },
      );
      currentUser.user.hasSeenNewDashboardInfo = true;

      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: { shouldDisplayBanner: true },
        scorecards: [],
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert.ok(screen.getByRole('heading', { name: t('pages.dashboard.explore-ia-dashboard.banner.title') }));
    });

    test('should not display ExploreIA info on dashboard if user has no exploreIA participations', async function (assert) {
      // given
      const currentUser = stubCurrentUserService(
        this.owner,
        {
          profile: { pixScore },
        },
        { withStoreStubbed: false },
      );
      currentUser.user.hasSeenNewDashboardInfo = true;

      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: [],
        scorecards: [],
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert.dom(screen.queryByText('Bonjour Explore IA')).doesNotExist();
    });
  });

  module('empty dashboard info rendering', function () {
    test('should display Empty Dashboard Information if user has nothing to do', async function (assert) {
      // given
      stubCurrentUserService(
        this.owner,
        {
          firstName: 'Banana',
          lastName: 'Split',
          email: 'banana.split@example.net',
          hasSeenNewDashboardInfo: false,
          profile: { pixScore },
        },
        { withStoreStubbed: false },
      );

      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: [],
        scorecards: [],
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert
        .dom(screen.getByRole('heading', { name: 'Bravo vous avez terminé les compétences recommandées !' }))
        .exists();
    });

    test('should not display Empty Dashboard Information on dashboard if user has competence to continue', async function (assert) {
      // given
      stubCurrentUserService(
        this.owner,
        {
          firstName: 'Banana',
          lastName: 'Split',
          email: 'banana.split@example.net',
          hasSeenNewDashboardInfo: true,
          profile: { pixScore },
        },
        { withStoreStubbed: false },
      );

      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: [],
        scorecards: [
          { id: '1', index: '1.1', isStarted: true },
          { id: '2', index: '1.2', isStarted: true },
        ],
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert
        .dom(screen.queryByRole('heading', { name: 'Bravo vous avez terminé les compétences recommandées !' }))
        .doesNotExist();
      assert
        .dom(screen.queryByRole('button', { name: t('pages.dashboard.empty-dashboard.link-to-competences') }))
        .doesNotExist();
    });
  });

  module('user pix score rendering', function () {
    test('should display user score', async function (assert) {
      // given
      stubCurrentUserService(
        this.owner,
        {
          firstName: 'Banana',
          lastName: 'Split',
          email: 'banana.split@example.net',
          hasSeenNewDashboardInfo: false,
          profile: { pixScore },
        },
        { withStoreStubbed: false },
      );

      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: [],
        scorecards: [],
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert.dom(screen.getByText(pixScore)).exists();
      assert.dom(screen.getByRole('img', { name: t('pages.profile.total-score-helper.icon') })).exists();
    });
  });

  module('participation to a profile collection campaign to resume', function () {
    test('should display the banner to resume participation', async function (assert) {
      // given
      stubCurrentUserService(
        this.owner,
        {
          firstName: 'Banana',
          lastName: 'Split',
          email: 'banana.split@example.net',
          hasSeenNewDashboardInfo: false,
          codeForLastProfileToShare: 'SNAP1234',
          profile: { pixScore },
        },
        { withStoreStubbed: false },
      );

      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: [],
        scorecards: [],
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert.ok(screen.getByRole('link', { name: t('pages.dashboard.campaigns.resume.action') }));
    });

    test('should not display the banner when there is no code', async function (assert) {
      // given
      stubCurrentUserService(
        this.owner,
        {
          firstName: 'Banana',
          lastName: 'Split',
          email: 'banana.split@example.net',
          hasSeenNewDashboardInfo: false,
          profile: { pixScore },
        },
        { withStoreStubbed: false },
      );

      const model = {
        campaignParticipationOverviews: [],
        combinedCourseParticipationsForExploreIA: [],
        scorecards: [],
      };

      // when
      const screen = await render(<template><Content @model={{model}} /></template>);

      // then
      assert.notOk(screen.queryByRole('link', { name: t('pages.dashboard.campaigns.resume.action') }));
    });
  });
});
