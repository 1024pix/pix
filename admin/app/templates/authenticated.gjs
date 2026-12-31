import { PixAppLayout, PixToastContainer } from '@1024pix/nebulix-ember';
import { hash } from '@ember/helper';
import t from 'ember-intl/helpers/t';
import Sidebar from 'pix-admin/components/layout/sidebar';
<template>
  <PixAppLayout
    @variant="admin"
    @texts={{hash skipToContent=(t "common.skip-links.skip-to-content")}}
    @hideFooter={{true}}
  >
    <:navigation>
      <Sidebar />
    </:navigation>
    <:main>
      {{outlet}}
    </:main>
  </PixAppLayout>

  <PixToastContainer @closeButtonAriaLabel={{t "common.notifications.close-button.extra-information"}} />
</template>
