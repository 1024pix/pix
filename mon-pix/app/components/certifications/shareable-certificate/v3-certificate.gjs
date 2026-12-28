import CoreCertificate from './v3-core-certificate';
import PixPlusCertificate from './v3-pix-plus-certificate';

<template>
  {{#if @certificate.hasPixPlusFramework}}
    <PixPlusCertificate @certificate={{@certificate}} @context={{@context}} />
  {{else}}
    <CoreCertificate @certificate={{@certificate}} @context={{@context}} />
  {{/if}}
</template>
