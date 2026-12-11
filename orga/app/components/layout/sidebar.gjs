import { PixNavigation, PixNavigationButton, PixNavigationSeparator } from '@1024pix/nebulix-ember';
import { hash } from '@ember/helper';
import { on } from '@ember/modifier';
import { action } from '@ember/object';
import { LinkTo } from '@ember/routing';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { t } from 'ember-intl';
import { EVENT_NAME } from 'pix-orga/constants/metrics-event-name';

import OrganizationPlacesInfo from './organization-places-info';
import SchoolSessionManagement from './school-session-management';
import UserLoggedMenu from './user-logged-menu';

export default class SidebarMenu extends Component {
  @service currentUser;
  @service url;
  @service router;
  @service featureToggles;
  @service pixMetrics;

  get redirectionRoute() {
    if (this.shouldDisplayMissionsEntry) {
      return 'authenticated.missions';
    } else {
      return 'authenticated.campaigns';
    }
  }

  get classNamesCampaigns() {
    if (this.router?.currentRoute?.name.startsWith('authenticated.combined-course.')) {
      return 'active';
    }
    return null;
  }

  get documentationUrl() {
    return this.currentUser.organization.documentationUrl;
  }

  get supportHelpCenterUrl() {
    return this.url.supportHelpCenterUrl;
  }

  get shouldDisplayCertificationsEntry() {
    return this.currentUser.isAdminInOrganization && this.currentUser.isSCOManagingStudents;
  }

  get shouldDisplayAttestationsEntry() {
    return this.currentUser.canAccessAttestationsPage;
  }

  get shouldDisplayPlacesEntry() {
    return this.currentUser.canAccessPlacesPage;
  }

  get shouldDisplayCreditsEntry() {
    return this.currentUser.canAccessCreditsPage;
  }

  get shouldDisplayMissionsEntry() {
    return this.currentUser.canAccessMissionsPage;
  }

  get shouldDisplayCampaignsEntry() {
    return this.currentUser.canAccessCampaignsPage;
  }

  get shouldDisplayStatisticsEntry() {
    return this.currentUser.canAccessStatisticsPage;
  }

  get shouldDisplayCatalogEntry() {
    return this.currentUser.canAccessCampaignsPage;
  }

  get shouldDisplaySeparator() {
    return this.shouldDisplayMissionsEntry || this.shouldDisplayPlacesEntry;
  }

  get getOrganizationPlacesStatistics() {
    return this.currentUser.placeStatistics?.available;
  }

  get organizationLearnersList() {
    if (this.currentUser.isSCOManagingStudents) {
      return {
        route: 'authenticated.sco-organization-participants',
        label: 'navigation.main.sco-organization-participants',
      };
    } else if (this.currentUser.isSUPManagingStudents) {
      return {
        route: 'authenticated.sup-organization-participants',
        label: 'navigation.main.sup-organization-participants',
      };
    } else if (this.currentUser.canAccessMissionsPage) {
      return {
        route: 'authenticated.organization-participants',
        label: 'navigation.main.sco-organization-participants',
      };
    } else {
      return {
        route: 'authenticated.organization-participants',
        label: 'navigation.main.organization-participants',
      };
    }
  }

  @action
  trackUserGuideClick() {
    this.pixMetrics.trackEvent(EVENT_NAME.USER_GUIDE.USER_GUIDE);
  }

  @action
  trackDocumentationClick() {
    this.pixMetrics.trackEvent(EVENT_NAME.USER_GUIDE.DOCUMENTATION);
  }

  <template>
    <PixNavigation
      @variant="orga"
      @texts={{hash
        mainNavigation=(t "navigation.main.aria-label")
        openMenu=(t "navigation.main.open")
        closeMenu=(t "navigation.main.close")
      }}
    >
      <:brand>
        <LinkTo @route="authenticated.index">
          <img src="{{this.rootUrl}}/pix-orga.svg" class="pix-orga-logo" alt="{{t 'common.home-page'}}" />
        </LinkTo>
      </:brand>
      <:navElements>
        <PixNavigationButton @route="authenticated.index" @icon="home">
          {{t "navigation.main.home"}}</PixNavigationButton>

        {{#if this.shouldDisplayCatalogEntry}}
          <PixNavigationButton @route="authenticated.catalogue" @icon="bookAlt">
            {{t "navigation.main.catalogue"}}</PixNavigationButton>
        {{/if}}

        {{#if this.shouldDisplayCampaignsEntry}}
          <PixNavigationButton
            @route={{this.redirectionRoute}}
            @icon="conversionPath"
            class={{this.classNamesCampaigns}}
          >
            {{t "navigation.main.campaigns"}}</PixNavigationButton>
        {{/if}}

        {{#if this.shouldDisplayCertificationsEntry}}
          <PixNavigationButton @route="authenticated.certifications" @icon="awards">
            {{t "navigation.main.certifications"}}</PixNavigationButton>
        {{/if}}

        {{#if this.shouldDisplayAttestationsEntry}}
          <PixNavigationButton @route="authenticated.attestations" @icon="assignment">
            {{t "navigation.main.attestations"}}</PixNavigationButton>
        {{/if}}

        {{#if this.shouldDisplayMissionsEntry}}
          <PixNavigationButton @route="authenticated.missions" @icon="conversionPath">
            {{t "navigation.main.missions"}}
          </PixNavigationButton>
        {{/if}}

        <PixNavigationButton @route={{this.organizationLearnersList.route}} @icon="infoUser">
          {{t this.organizationLearnersList.label}}
        </PixNavigationButton>

        <PixNavigationButton @route="authenticated.team" @icon="users">
          {{t "navigation.main.team"}}
        </PixNavigationButton>

        {{#if this.shouldDisplayPlacesEntry}}
          <PixNavigationButton @route="authenticated.places" @icon="seat">
            {{t "navigation.main.places"}}
          </PixNavigationButton>
        {{/if}}

        {{#if this.shouldDisplayCreditsEntry}}
          <PixNavigationButton @route="authenticated.credits" @icon="ticket">
            {{t "navigation.main.credits"}}
          </PixNavigationButton>
        {{/if}}

        {{#if this.shouldDisplayStatisticsEntry}}
          <PixNavigationButton @route="authenticated.statistics" @icon="monitoring">
            {{t "navigation.main.statistics"}}
          </PixNavigationButton>
        {{/if}}

        {{#if this.documentationUrl}}
          <PixNavigationButton
            href={{this.documentationUrl}}
            @target="_blank"
            rel="noopener noreferrer"
            @icon="book"
            {{on "click" this.trackDocumentationClick}}
          >
            {{t "navigation.main.documentation"}}
          </PixNavigationButton>
        {{/if}}

        <PixNavigationButton
          href={{this.supportHelpCenterUrl}}
          @target="_blank"
          rel="noopener noreferrer"
          @icon="help"
          {{on "click" this.trackUserGuideClick}}
        >
          {{t "navigation.main.user-guide"}}
        </PixNavigationButton>

      </:navElements>
      <:footer>
        <OrganizationPlacesInfo @placesCount={{this.getOrganizationPlacesStatistics}} />
        <SchoolSessionManagement />
        {{#if this.shouldDisplaySeparator}}
          <PixNavigationSeparator />
        {{/if}}
        <UserLoggedMenu />
      </:footer>
    </PixNavigation>
  </template>
}
