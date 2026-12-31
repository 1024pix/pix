import Footer from './footer';
import Header from './header';

<template>
  <section class="authentication-layout">
    <div class="authentication-layout__image" role="presentation">
      <img alt="" src="/images/illustrations/authentication.svg" />
    </div>

    <div class="authentication-layout__main">
      <Header>
        {{yield to="header"}}
      </Header>

      <div ...attributes>
        {{yield to="content"}}
      </div>

      <Footer />
    </div>
  </section>
</template>
