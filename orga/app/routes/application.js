import { action } from '@ember/object';
import Route from '@ember/routing/route';
import { service } from '@ember/service';
import ENV from 'pix-orga/config/environment';
import { formats } from 'pix-orga/ember-intl';
import PlausibleAdapter from 'pix-orga/metrics-adapters/plausible-adapter';

export default class ApplicationRoute extends Route {
  @service store;
  @service featureToggles;
  @service currentDomain;
  @service session;
  @service locale;
  @service oidcIdentityProviders;
  @service pixMetrics;
  @service router;
  @service intl;
  @service dayjsLocaleLoader;
  @service metrics;
  @service bannerPolling;

  constructor() {
    super(...arguments);

    this.metrics.activateAdapters([
      {
        name: 'PlausibleAdapter',
        adapter: PlausibleAdapter,
        environments: ENV.ANALYTICS.ENABLED ? ['all'] : [],
        config: {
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
    this.router.on('routeDidChange', (transition) => {
      if (transition.from && transition.to.name !== transition.from.name) {
        window.scrollTo(0, 0);
      }
    });
  }

  async beforeModel(transition) {
    await this.featureToggles.load();

    const queryParams = transition?.to?.queryParams;
    this.intl.setFormats(formats);
    await this.locale.setBestLocale({ queryParams });

    await this.session.setup();
    await this.oidcIdentityProviders.load().catch();

    await this.dayjsLocaleLoader.load(this.locale.currentLocale);
  }

  async model() {
    const informationBanner = await this.bannerPolling.start();
    return {
      title: this.currentDomain.isFranceDomain ? 'Pix Orga (France)' : 'Pix Orga (hors France)',
      headElement: document.querySelector('head'),
      informationBanner,
    };
  }

  deactivate() {
    this.bannerPolling.stop();
  }

  @action
  error() {
    this.bannerPolling.stop();
    return true;
  }
}
