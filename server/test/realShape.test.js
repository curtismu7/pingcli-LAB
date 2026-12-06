import test from 'node:test';
import assert from 'node:assert/strict';
import { COMMANDS } from '../src/commands.js';
import { mockOutput } from '../src/mockOutput.js';
import { DEFAULT_CAST, VERTICALS } from '../src/cast.js';

// Key names only (no values) from pingcli 1.2.0 against the owner's tenant, 2026-12-06: the envelope, the data keys and
// every field any item of that resource carried. Mock must use the same envelope and only fields from this list.
const ENVELOPE = ['schemaVersion', 'status', 'message', 'data', 'errors', 'meta', 'warnings'];
const REAL = {
  users: { data: ['_links', '_embedded', 'count', 'size'], fields: ['_embedded', '_links', 'a2aTenantId', 'account', 'address', 'agentPreferences', 'agentRestrictions', 'airlineMemberTier', 'createdAt', 'email', 'emailVerified', 'enabled', 'environment', 'id', 'identityProvider', 'isDelegate', 'lastSignOn', 'lifecycle', 'mayAct', 'mfaEnabled', 'mobilePhone', 'museProtectAgent', 'name', 'nickname', 'population', 'primaryPhone', 'title', 'updatedAt', 'username', 'verifyStatus'] },
  applications: { data: ['_links', '_embedded', 'count', 'size'], fields: ['_links', 'accessControl', 'additionalRefreshTokenReplayProtectionEnabled', 'allowWildcardInRedirectUris', 'assignActorRoles', 'bundleId', 'clientId', 'corsSettings', 'createdAt', 'description', 'devicePollingInterval', 'deviceTimeout', 'enabled', 'environment', 'grantTypes', 'hiddenFromAppPortal', 'icon', 'id', 'idpSignoff', 'jwks', 'mobile', 'name', 'parRequirement', 'parTimeout', 'pingIdDesktopGen2', 'pkceEnforcement', 'postLogoutRedirectUris', 'protocol', 'redirectUris', 'refreshTokenDuration', 'refreshTokenRollingDuration', 'refreshTokenRollingGracePeriodDuration', 'refreshTokenType', 'requestScopesForMultipleResourcesEnabled', 'responseTypes', 'signing', 'tokenEndpointAuthMethod', 'type', 'updatedAt'] },
  groups: { data: ['_links', '_embedded', 'count', 'size'], fields: ['_links', 'checkSum', 'createdAt', 'description', 'directMemberCounts', 'environment', 'id', 'isAdmin', 'isExternal', 'isProvisioned', 'name', 'population', 'updatedAt', 'userFilter'] },
  populations: { data: ['_links', '_embedded', 'count', 'size'], fields: ['_links', 'createdAt', 'default', 'description', 'environment', 'id', 'name', 'passwordPolicy', 'preferredLanguage', 'theme', 'updatedAt', 'userCount'] },
  identityProviders: { data: ['_links', '_embedded', 'size'], fields: ['_links', 'authorizationEndpoint', 'clientId', 'clientSecret', 'createdAt', 'description', 'discoveryEndpoint', 'enabled', 'environment', 'id', 'issuer', 'jwksEndpoint', 'name', 'pkceMethod', 'registration', 'scopes', 'tokenEndpoint', 'tokenEndpointAuthMethod', 'type', 'updatedAt', 'userInfoEndpoint'] },
  resources: { data: ['_links', '_embedded', 'count', 'size'], fields: ['_links', 'accessTokenValiditySeconds', 'applicationPermissionsSettings', 'audience', 'clientId', 'createdAt', 'description', 'environment', 'id', 'introspectEndpointAuthMethod', 'name', 'type', 'updatedAt'] },
  roles: { data: ['_links', '_embedded', 'count', 'size'], fields: ['_links', 'applicableTo', 'canAssign', 'description', 'id', 'name', 'permissions'] },
  signOnPolicies: { data: ['_links', '_embedded', 'count', 'size'], fields: ['_links', 'default', 'description', 'environment', 'id', 'name'] },
  deviceAuthenticationPolicies: { data: ['_links', '_embedded', 'count', 'size'], fields: ['_links', 'authentication', 'blockDisabledUsers', 'blockUsersWithDisabledMfa', 'createdAt', 'default', 'email', 'environment', 'fido2', 'forSignOnPolicy', 'id', 'ignoreUserLock', 'mobile', 'name', 'newDeviceNotification', 'notificationsPolicy', 'oathToken', 'rememberMe', 'sms', 'totp', 'updatedAt', 'voice', 'whatsApp'] },
};
const ENV_FIELDS = ['_links', 'createdAt', 'description', 'icon', 'id', 'license', 'name', 'organization', 'region', 'type', 'updatedAt'];
const ENV_META = ['command', 'count', 'duration_ms', 'resource', 'action', 'effect', 'api'];
const API_META = ['command', 'duration_ms', 'api'];

const casts = [DEFAULT_CAST, ...Object.values(VERTICALS)];

test('Mock pingone api output has the Real envelope, data keys and only Real field names, for every resource and vertical', () => {
  const apiKeys = Object.keys(COMMANDS).filter((k) => COMMANDS[k].mock === 'api');
  assert.deepEqual(new Set(apiKeys.map((k) => COMMANDS[k].collection)), new Set(Object.keys(REAL)), 'every api resource has a Real record');
  for (const cast of casts) for (const k of apiKeys) {
    const coll = COMMANDS[k].collection;
    const j = JSON.parse(mockOutput(k, cast).text);
    assert.deepEqual(Object.keys(j), ENVELOPE, k);
    assert.equal(j.schemaVersion, '1.1');
    assert.deepEqual(Object.keys(j.meta), API_META, k);
    assert.deepEqual(j.errors, []); assert.deepEqual(j.warnings, []);
    assert.deepEqual(Object.keys(j.data), REAL[coll].data, k);
    for (const item of j.data._embedded[coll]) for (const f of Object.keys(item)) assert.ok(REAL[coll].fields.includes(f), `${coll}.${f} is not a field Real returned`);
  }
});

test('Mock environments list has the Real envelope (1.1), its meta keys and only Real field names', () => {
  for (const cast of casts) {
    const j = JSON.parse(mockOutput('pingone_envs_list', cast).text);
    assert.deepEqual(Object.keys(j), ENVELOPE);
    assert.equal(j.schemaVersion, '1.1');
    assert.deepEqual(Object.keys(j.meta), ENV_META);
    assert.equal(j.meta.count, j.data.length);
    assert.ok(Array.isArray(j.data));
    for (const item of j.data) for (const f of Object.keys(item)) assert.ok(ENV_FIELDS.includes(f), `environments.${f}`);
  }
});
