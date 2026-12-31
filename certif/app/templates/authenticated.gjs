import { PixAppLayout } from '@1024pix/nebulix-ember';
import { hash } from '@ember/helper';
import { t } from 'ember-intl';
import Banners from 'pix-certif/components/layout/banners';
import Footer from 'pix-certif/components/layout/footer';
import Sidebar from 'pix-certif/components/layout/sidebar';

<template>
  <PixAppLayout
    @variant='certif'
    @texts={{hash
      skipToContent=(t 'common.skip-links.skip-to-content')
      skipToFooter=(t 'common.skip-links.skip-to-footer')
    }}
  >
    <:navigation>
      <Sidebar />
    </:navigation>

    <:main>
      <Banners />
      {{outlet}}
    </:main>

    <:footer>
      <Footer />
    </:footer>
  </PixAppLayout>
</template>
