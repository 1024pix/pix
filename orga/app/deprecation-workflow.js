import setupDeprecationWorkflow from 'ember-cli-deprecation-workflow';

setupDeprecationWorkflow({
  workflow: [
    {
      handler: 'silence',
      matchId: 'warp-drive:deprecate-legacy-request-methods',
    },
    // Triggered by @warp-drive/legacy
    {
      handler: 'silence',
      matchId: 'deprecate-mixins',
    },
    // Triggered by application code, to migrate
    {
      handler: 'silence',
      matchId: 'deprecate-evented',
    },
    {
      handler: 'silence',
      matchId: 'target-action-support',
    },
    {
      handler: 'silence',
      matchId: 'ember-data:deprecate-non-strict-id',
    },
  ],
});
