import Route from '@ember/routing/route';
import { service } from '@ember/service';
import ENV from 'pix-admin/config/environment';
import { formats } from 'pix-admin/ember-intl';
import PlausibleAdapter from 'pix-admin/metrics-adapters/plausible-adapter';

export default class ApplicationRoute extends Route {
  @service session;
  @service featureToggles;
  @service currentUser;
  @service locale;
  @service intl;
  @service pixMetrics;
  @service router;
  @service metrics;
  @service pixToast;

  constructor() {
    super(...arguments);

    this.metrics.activateAdapters([
      {
        name: 'PlausibleAdapter',
        adapter: PlausibleAdapter,
        environments: ENV.ANALYTICS.ENABLED ? ['all'] : [],
        config: {
          siteId: ENV.ANALYTICS.SITE_ID,
          scriptUrl: ENV.ANALYTICS.SCRIPT_URL,
        },
      },
    ]);

    const trackRouteChange = (transition) => {
      if (!transition.to || transition.to.metadata?.doNotTrackPage) {
        return;
      }
      this.pixMetrics.trackPage();
    };
    this.router.on('routeDidChange', trackRouteChange);
    this.router.on('routeDidChange', (transition) => this.#resetPageOnRouteChange(transition));
  }

  async beforeModel(transition) {
    const queryParams = transition?.to?.queryParams;
    this.intl.setFormats(formats);

    try {
      await this.featureToggles.load();
    } finally {
      // Always load translations, so the error page is translated.
      await this.locale.setBestLocale({ queryParams });
    }
    await this.session.setup();
    await this.currentUser.load();
  }

  #resetPageOnRouteChange(transition) {
    if (transition.from && transition.to.name !== transition.from.name) {
      const isTransitionFromCreateOrUpdate = ['.edit', '.new', '.update'].every((route) =>
        transition.from.name.includes(route),
      );
      const isFromSameParent = transition.to.parent.name.includes(transition.from.parent.name);

      if (!isFromSameParent && isTransitionFromCreateOrUpdate) {
        this.pixToast.removeAllNotifications();
      }
      window.scrollTo(0, 0);
    }
  }
}
