import { fillDeep } from './cast.js';
import { BANNER, FACTS, INTRO, SCENARIOS, TALK_TRACK, TITLE, VERTICAL_STORY } from './storyData.js';

// The generic story, with a vertical's own wording laid over it (same scenario ids, commands and checks).
export const rawStory = (vertical) => {
  const v = (vertical && Object.hasOwn(VERTICAL_STORY, vertical)) ? VERTICAL_STORY[vertical] : {};
  return {
    title: TITLE, intro: v.intro ?? INTRO, banner: BANNER, facts: FACTS,
    scenarios: SCENARIOS.map((sc) => ({ ...sc, ...(v.scenarios?.[sc.id] || {}) })),
    talkTrack: TALK_TRACK.map((tt) => (v.talkTrack?.[tt.title] ? { ...tt, say: v.talkTrack[tt.title] } : tt)),
  };
};

// The story with the cast filled in. The seed lists stay server-side (the Mock output uses them).
export function buildStory(cast) {
  const { seed: _seed, ...shown } = cast;
  const s = fillDeep(rawStory(cast.vertical), cast);
  return { ...s, tokenLabel: 'MOCK output and MOCK identifiers in Mock: for education, never real tenant data', cast: shown };
}

// docs/talk-track.md is generated from the same data the UI reads (`npm run talk-track`); a test fails if they drift.
export function renderTalkTrackMarkdown(cast) {
  const s = buildStory(cast);
  const parts = ['# Talk track', '', '<!-- Generated from server/src/storyData.js by `npm run talk-track`. Do not edit by hand. -->', ''];
  for (const t of s.talkTrack) parts.push(`## ${t.title}`, '', t.say, '');
  parts.push('## The scenarios', '');
  s.scenarios.forEach((sc, i) => parts.push(`${i + 1}. **${sc.title}** (\`${sc.commandKey}\`). ${sc.say} *${sc.lesson}*`));
  return `${parts.join('\n')}\n`;
}
