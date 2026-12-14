export const LTI_CLAIMS = Object.freeze({
  AGS_ENDPOINT: 'https://purl.imsglobal.org/spec/lti-ags/claim/endpoint',

  CORE_CUSTOM: 'https://purl.imsglobal.org/spec/lti/claim/custom',
  CORE_DEPLOYMENT_ID: 'https://purl.imsglobal.org/spec/lti/claim/deployment_id',
  CORE_MESSAGE_TYPE: 'https://purl.imsglobal.org/spec/lti/claim/message_type',
  CORE_RESOURCELINK: 'https://purl.imsglobal.org/spec/lti/claim/resource_link',
  CORE_VERSION: 'https://purl.imsglobal.org/spec/lti/claim/version',

  DL_CONTENT_ITEMS: 'https://purl.imsglobal.org/spec/lti-dl/claim/content_items',
  DL_DATA: 'https://purl.imsglobal.org/spec/lti-dl/claim/data',
  DL_DEEP_LINKING_SETTINGS: 'https://purl.imsglobal.org/spec/lti-dl/claim/deep_linking_settings',
});

export const LTI_SCOPES = Object.freeze({
  AGS_SCORE: 'https://purl.imsglobal.org/spec/lti-ags/scope/score',
  AGS_RESULT_READONLY: 'https://purl.imsglobal.org/spec/lti-ags/scope/result.readonly',
  AGS_LINEITEM_READONLY: 'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem.readonly',
  AGS_LINEITEM: 'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem',

  NRPS_CONTEXTMEMBERSHIP_READONLY: 'https://purl.imsglobal.org/spec/lti-nrps/scope/contextmembership.readonly',

  TS_TOOLSETTING: 'https://purl.imsglobal.org/spec/lti-ts/scope/toolsetting',
});

export const LTI_TOOL_CONFIGURATION = 'https://purl.imsglobal.org/spec/lti-tool-configuration';

export const LTI_PLATFORM_CONFIGURATION = 'https://purl.imsglobal.org/spec/lti-platform-configuration';
