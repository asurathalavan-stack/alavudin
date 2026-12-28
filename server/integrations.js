// Which installed skill/tool repos were applied to ALAVUDIN LAMP ERA and how.
// The source repos live outside this project and were only read, never modified.
export const INTEGRATIONS = [
  {
    id: 'awesome-design-md',
    name: 'awesome-design-md',
    kind: 'Design system',
    active: true,
    used: [
      'DESIGN.md at project root (tokens, atmosphere, typography, components, do/don\'t)',
      'Cinematic creative-tool references (runwayml, elevenlabs, suno, framer) adapted to the lamp theme',
      'Live token export at GET /api/design + Design panel in Admin',
    ],
    excluded: ['Third-party brand assets, fonts and full page layouts copied verbatim'],
  },
  {
    id: 'stitch-skills',
    name: 'stitch-skills',
    kind: 'UI taste & guardrails',
    active: true,
    used: [
      'taste-design guardrails: anti-generic rules, calibrated tokens, hero micro-motion, focus-visible rings, prefers-reduced-motion',
      'DESIGN.md structure and guardrail list served through /api/design',
      'Banned-pattern checklist shown in Admin → Design & Skills',
    ],
    excluded: ['Stitch MCP / Google Stitch API calls and shadcn/React Native scaffolds (no key, not needed)'],
  },
  {
    id: 'humanizer',
    name: 'humanizer',
    kind: 'Writing quality',
    active: true,
    used: [
      '26-pattern deterministic prose lint (server/engine/humanizer.js)',
      'Narration style guardrails injected into script, chat and enhance prompts',
      'Studio Script tab: naturalness check + AI rewrite of scene narration (POST /api/tools/humanize/*, /api/projects/:id/humanize)',
    ],
    excluded: ['Nothing installed globally; rules re-implemented inside this project (MIT)'],
  },
  {
    id: 'Claude-BugHunter',
    name: 'Claude-BugHunter',
    kind: 'Security hardening',
    active: true,
    used: [
      'Web bug-class review applied to the Express server: CSP + security headers, origin guard, rate limits, body caps',
      'Prototype-pollution body scrubber, upload extension allow-list, path containment helper',
      'Security audit matrix at GET /api/security/status shown in Admin',
    ],
    excluded: ['Offensive scanning/recon tooling, Burp MCP, HackerOne workflows (not appropriate for our own local site)'],
  },
  {
    id: 'superpowers',
    name: 'superpowers',
    kind: 'Verification workflow',
    active: true,
    used: [
      'verification-before-completion as a real feature: render pre-flight checklist (GET /api/projects/:id/preflight) in the Render tab',
      'scripts/verify.mjs + scripts/e2e-integrations.mjs run evidence checks before calling work done',
      'Studio pre-flight checks real files/statuses (scenes, voiceover, subtitles, continuity) instead of assuming',
    ],
    excluded: ['Subagent/worktree/planning skills are coding-agent process only — kept in docs, not shipped in the app'],
  },
];

export function integrationPayload() {
  return { integrations: INTEGRATIONS, count: INTEGRATIONS.length };
}
