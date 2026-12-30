import Route from '@ember/routing/route';
import { service } from '@ember/service';
import translationsForFr from 'virtual:ember-intl/translations/fr';

export default class ApplicationRoute extends Route {
  @service intl;
  @service router;

  constructor() {
    super(...arguments);

    this.router.on('routeDidChange', () => {
      if (window.speechSynthesis?.speaking) {
        window.speechSynthesis.cancel();
      }
      window.scrollTo(0, 0);
    });
  }

  async beforeModel() {
    this.intl.addTranslations('fr', translationsForFr);
    /*
    Ce code permet de définir une locale par défaut différente de celle d'ember-intl.

    Ember-intl utilise "en-us" comme locale par défaut.

    Si aucun fichier de traduction n'existe dans le dossier spécifié dans la configuration d'ember-intl,
    on obtient une URL de ce type : "/?lang=Missing%20translation%20%22current-lang%22%20for%20locale%20%22en-us%22".

    Pour régler ce problème, il faut définir une locale ayant un fichier dans le dossier de traduction.
     */
    this.intl.setLocale(['fr']);
  }
}
