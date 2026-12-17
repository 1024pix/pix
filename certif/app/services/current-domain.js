import Service from '@ember/service';
import Location from 'pix-certif/utils/location';

const FRANCE_TLD = 'fr';

export default class CurrentDomainService extends Service {
  get isFranceDomain() {
    return this.getExtension() === FRANCE_TLD;
  }

  getExtension() {
    const { hostname } = new URL(Location.getHref());
    return hostname.split('.').at(-1);
  }

  get domain() {
    const { host, hostname } = new URL(Location.getHref());

    if (hostname === 'localhost') return hostname;

    return host.split('.').slice(-2).join('.');
  }
}
