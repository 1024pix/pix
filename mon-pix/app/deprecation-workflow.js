import setupDeprecationWorkflow from 'ember-cli-deprecation-workflow';

const deprecationsTriggeredByWarpDriveLegacy = [
  {
    // Triggered by @warp-drive/legacy
    handler: 'silence',
    matchId: 'deprecate-mixins',
  },
  {
    // Triggered by @warp-drive/legacy
    handler: 'silence',
    matchId: 'warp-drive:deprecate-legacy-request-methods',
  },
  {
    // Triggered by @warp-drive/legacy
    handler: 'silence',
    matchId: 'deprecate-object-proxy',
  },
  {
    // Triggered by @warp-drive/legacy
    handler: 'silence',
    matchId: 'deprecate-promise-proxy-mixin',
  },
  {
    // Triggered by @warp-drive/legacy
    handler: 'silence',
    matchId: 'deprecate-array-computed-macros',
  },
  {
    // Triggered by @warp-drive/legacy
    handler: 'silence',
    matchId: 'deprecate-computed-macros',
  },
  {
    // Triggered by @warp-drive/legacy
    handler: 'silence',
    matchId: 'deprecate-ember-array-a',
  },
  {
    // Triggered by @warp-drive/legacy
    handler: 'silence',
    matchId: 'deprecate-array-proxy',
  },
];

const handledDeprecations = [
  'deprecate-ember-utils',
  'deprecate-action-handler-mixin',
  'deprecate-evented',
  'deprecate-registry-proxy-mixin',
  'deprecate-query-param-ember-array',
  'deprecate-proxy-mixin',
  'deprecate-observable-mixin',
  'deprecate-native-array-mixin',
  'deprecate-mutable-enumerable-mixin',
  'deprecate-mutable-array-mixin',
  'deprecate-enumerable-mixin',
  'deprecate-ember-array-mixin',
  'deprecate-controller-mixin',
  'deprecate-container-proxy-mixin',
].map((matchId) => {
  return {
    handler: 'throw',
    matchId,
  };
});

setupDeprecationWorkflow({
  workflow: [...deprecationsTriggeredByWarpDriveLegacy, ...handledDeprecations],
});
