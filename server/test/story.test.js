import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CAST_TOKENS, DEFAULT_CAST, DEFAULT_VERTICAL, VERTICALS, fill, loadCast, unfilled, verticalFrom } from '../src/cast.js';
import { buildStory, rawStory, renderTalkTrackMarkdown } from '../src/story.js';
import { COMMANDS } from '../src/commands.js';
import { BANNER, FACTS, SCENARIOS, TALK_TRACK, VERTICAL_STORY } from '../src/storyData.js';
import { rawDiagram } from '../src/diagramData.js';
import { COMMAND_KEYS } from '../src/commands.js';
import { mockOutput } from '../src/mockOutput.js';
import { AIRLINE, RETIRED_AIRLINE_NAMES, findRetiredNames } from '../src/brand/airlineBrand.js';

test('every {{token}} in the story and the diagram is defined in every vertical pack; four verticals', () => {
  assert.deepEqual(Object.keys(VERTICALS), ['banking', 'healthcare', 'retail', 'airlines']);
  const text = JSON.stringify([rawStory(), rawDiagram('pingcli-flow')]);
  assert.ok(/\{\{cast/.test(text));
  for (const [name, cast] of Object.entries(VERTICALS)) {
    assert.deepEqual(unfilled(text, cast), [], name);
    assert.deepEqual(unfilled(JSON.stringify(rawStory(name)), cast), [], `${name} (its own wording)`);
    for (const t of CAST_TOKENS) assert.equal(typeof cast[t], 'string', `${name}.${t}`);
  }
  assert.ok(!JSON.stringify(buildStory(DEFAULT_CAST)).includes('{{'));
});

test('the airline story is about running an airline; the other verticals keep the generic wording', () => {
  const air = buildStory(VERTICALS.airlines);
  const generic = rawStory();
  assert.ok(air.intro.includes(AIRLINE.name) && /holiday peak/.test(air.intro), air.intro);
  assert.equal(air.scenarios.length, generic.scenarios.length);
  air.scenarios.forEach((sc, i) => { assert.equal(sc.commandKey, generic.scenarios[i].commandKey); assert.deepEqual(sc.expect, generic.scenarios[i].expect); });
  assert.ok(air.scenarios.some((sc) => sc.say.includes(AIRLINE.loyaltyProgram)), 'names the loyalty programme');
  assert.ok(/check-in kiosk/.test(JSON.stringify(air.scenarios)) && /gate agent/.test(JSON.stringify(air.scenarios)));
  assert.equal(air.talkTrack.find((x) => x.title === 'Open').say.startsWith(`This is ${AIRLINE.name}, six weeks`), true);
  for (const v of ['banking', 'healthcare', 'retail']) assert.deepEqual(rawStory(v), generic, v);
  assert.deepEqual(findRetiredNames(JSON.stringify(air)), []);
});

test('vertical wording only names scenarios and talk-track steps that exist', () => {
  const ids = new Set(SCENARIOS.map((s) => s.id)); const titles = new Set(TALK_TRACK.map((t) => t.title));
  for (const [v, o] of Object.entries(VERTICAL_STORY)) {
    assert.ok(Object.hasOwn(VERTICALS, v), v);
    for (const k of Object.keys(o.scenarios || {})) assert.ok(ids.has(k), `${v}: unknown scenario ${k}`);
    for (const k of Object.keys(o.talkTrack || {})) assert.ok(titles.has(k), `${v}: unknown talk-track step ${k}`);
  }
});

test('an undefined token is caught', () => {
  assert.deepEqual(unfilled('Hello {{castOrg}} and {{castNope}}', DEFAULT_CAST), ['castNope']);
  assert.deepEqual(unfilled('{{seed}}', DEFAULT_CAST), ['seed'], 'only string cast tokens fill');
  assert.equal(fill('{{castNope}}', DEFAULT_CAST), '{{castNope}}');
});

test('docs/talk-track.md is exactly what the data generates (no drift)', () => {
  const doc = fs.readFileSync(new URL('../../docs/talk-track.md', import.meta.url), 'utf8');
  assert.equal(doc, renderTalkTrackMarkdown(DEFAULT_CAST));
});

test('scenarios name allow-listed commands; facts carry a status, and observed ones name their AI-DEMO2 source', () => {
  assert.ok(SCENARIOS.length >= 5);
  for (const sc of SCENARIOS) assert.ok(Object.hasOwn(COMMANDS, sc.commandKey), sc.id);
  const ok = new Set(['observed-in-AI-DEMO2', 'captured', 'verified-real', 'UNVERIFIED', 'lab']);
  for (const f of FACTS) {
    assert.ok(ok.has(f.status), f.id);
    if (f.status === 'observed-in-AI-DEMO2') { assert.match(f.source, /^AI-DEMO2 [\w/.-]+$/); assert.match(f.text, /UNVERIFIED in this lab/); }
    if (f.status === 'captured') assert.equal(f.source, 'pingcli 1.2.0, 2026-11-09');
    if (f.status === 'verified-real') assert.match(f.source, /^pingcli 1\.2\.0 against the owner's tenant, \d{4}-\d{2}-\d{2}$/);
  }
  assert.match(FACTS.find((f) => f.id === 'pingone-api-path').text, /work once they get --environment-id/);
});

test('the honesty banner is defined server-side for both modes and says what is simulated', () => {
  assert.match(BANNER.mock, /^MOCK: no pingcli binary runs and nothing leaves this machine/);
  assert.match(BANNER.real, /^REAL: /);
  assert.match(BANNER.real, /write-only/);
});

test('customer.config can only set org, admin, envName and host, as short plain text with no URL or markup', () => {
  const file = new URL('../../.tmp-cast.json', import.meta.url).pathname;
  fs.writeFileSync(file, JSON.stringify({ cast: { org: 'Acme https://evil.example/x', admin: 'Pat Lee', envName: 'a@b.c', host: 'Bad Host!', seed: { users: [] }, other: 'x' } }));
  try {
    const cast = loadCast(file, 'banking');
    assert.equal(cast.castOrg, VERTICALS.banking.castOrg, 'an org with a URL is ignored');
    assert.equal(cast.castAdmin, 'Pat Lee');
    assert.equal(cast.castEnvName, VERTICALS.banking.castEnvName);
    assert.equal(cast.castHost, VERTICALS.banking.castHost);
    assert.equal(cast.seed, VERTICALS.banking.seed, 'the seed is never taken from the file');
  } finally { fs.rmSync(file, { force: true }); }
});

test('the tenant facts were checked against a tenant (2026-12-06) and say where Mock differs', () => {
  for (const id of ['pingone-api-path', 'auth-login', 'env-vars-win', 'output-shapes']) assert.equal(FACTS.find((f) => f.id === id).status, 'verified-real', id);
  assert.match(FACTS.find((f) => f.id === 'output-shapes').text, /Mock .* leaves out errors, meta and warnings/);
});

// The shared fictional airline (AIRLINE, from the copied brand file) is the default story; the older packs still work.
const RETIRED_NAMES = /Meridian|Northwind|Fabrikam|Contoso|Harbor|Vellum|Skyline|Tessera|Larkspur|Jordan Ellis|Dana Okafor|Sam Whitfield/i;

test('the default vertical is airlines: the shared airline brand and host', () => {
  assert.equal(DEFAULT_VERTICAL, 'airlines');
  assert.equal(DEFAULT_CAST, VERTICALS.airlines);
  assert.equal(DEFAULT_CAST.castOrg, AIRLINE.name);
  assert.equal(DEFAULT_CAST.castHost, AIRLINE.host);
  assert.equal(`${DEFAULT_CAST.castHost}.example`, AIRLINE.emailDomain, 'Mock emails land on the shared email domain');
  assert.equal(fill('{{castOrg}}', DEFAULT_CAST), AIRLINE.name);
  assert.equal(verticalFrom(undefined), 'airlines');
  assert.equal(verticalFrom('__proto__'), 'airlines', 'an unknown id falls back to the airline default');
  assert.equal(verticalFrom('retail'), 'retail', 'a saved retail config keeps working');
  assert.equal(loadCast(null, 'finance').castOrg, AIRLINE.name, 'an unknown id does not crash');
});

test('the airline run (story, talk track, diagram, every command output, seed) names no retired brand', () => {
  const cast = loadCast(null);
  const rendered = JSON.stringify([buildStory(cast), renderTalkTrackMarkdown(cast), JSON.parse(fill(JSON.stringify(rawDiagram('pingcli-flow')), cast)), COMMAND_KEYS.map((k) => mockOutput(k, cast).text), cast.seed]);
  assert.ok(rendered.includes(AIRLINE.name));
  assert.doesNotMatch(rendered, RETIRED_NAMES);
  assert.deepEqual(findRetiredNames(rendered), []);
});

test('a colleague customer.config that still names the old airline keeps winning over the default', () => {
  const file = new URL('../../.tmp-cast.json', import.meta.url).pathname;
  const old = RETIRED_AIRLINE_NAMES[0];
  fs.writeFileSync(file, JSON.stringify({ cast: { org: old } }));
  try {
    const cast = loadCast(file);
    assert.equal(cast.castOrg, old, 'the override is the colleague\'s choice');
    assert.equal(cast.castHost, AIRLINE.host, 'values the file does not set keep the shared brand');
    assert.ok(JSON.stringify(buildStory(cast)).includes(old));
  } finally { fs.rmSync(file, { force: true }); }
});

test('each older pack still renders its own brand and none of the airline brand', () => {
  for (const [id, brand] of [['banking', 'Fabrikam Bank'], ['healthcare', 'Contoso Health'], ['retail', 'Northwind Retail']]) {
    const cast = loadCast(null, id);
    const rendered = JSON.stringify([buildStory(cast), COMMAND_KEYS.map((k) => mockOutput(k, cast).text)]);
    assert.ok(rendered.includes(brand), id);
    assert.ok(!rendered.includes(AIRLINE.shortName) && !rendered.includes(AIRLINE.emailDomain), id);
    assert.deepEqual(findRetiredNames(rendered), [], id);
  }
});
