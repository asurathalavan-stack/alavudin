// Pre-flight verification before the final render.
// Derived from the `superpowers` verification-before-completion practice:
// check the real evidence (files, statuses, readability) rather than assuming.
import { checkReadability } from './subtitles.js';

export function buildPreflight(project) {
  const scenes = project.scenes || [];
  const completed = scenes.filter((s) => s.status === 'completed');
  const missing = scenes.filter((s) => s.status !== 'completed');
  const withoutNarration = scenes.filter((s) => !String(s.narration || '').trim());
  const withoutVisual = scenes.filter((s) => !String(s.visualPrompt || '').trim());
  const withAudio = scenes.filter((s) => s.audio && s.audio.file && s.audio.duration > 0);
  const readability = checkReadability(project);
  const chars = project.characters || [];
  const namedChars = new Set(scenes.flatMap((s) => s.characters || []));
  const knownNames = new Set(chars.map((c) => String(c.name || '').toLowerCase()));
  const unknownChars = [...namedChars].filter((n) => !knownNames.has(String(n).toLowerCase()));
  const target = Number(project.durationTarget) || 60;
  const total = Number(project.totalDuration) || 0;
  const durationRatio = total > 0 ? total / target : 0;

  const checks = [
    {
      id: 'idea',
      label: 'Story idea written',
      ok: String(project.idea || '').trim().length >= 8,
      detail: String(project.idea || '').trim().length >= 8 ? 'Idea captured on the project.' : 'Add at least a sentence in Script → Your Idea.',
      severity: 'required',
    },
    {
      id: 'script',
      label: 'AI script generated',
      ok: scenes.length > 0,
      detail: scenes.length ? `${scenes.length} scene(s) in the script.` : 'Generate the script first.',
      severity: 'required',
    },
    {
      id: 'scenes-complete',
      label: 'Every scene rendered',
      ok: scenes.length > 0 && missing.length === 0,
      detail: scenes.length === 0 ? 'No scenes yet.' : missing.length === 0 ? `${completed.length}/${scenes.length} scenes completed.` : `${missing.length} scene(s) not completed (first: scene ${missing[0].index + 1} — ${missing[0].status}).`,
      severity: 'required',
    },
    {
      id: 'narration',
      label: 'Narration present in every scene',
      ok: scenes.length > 0 && withoutNarration.length === 0,
      detail: withoutNarration.length ? `${withoutNarration.length} scene(s) have empty narration.` : 'All scenes have narration text.',
      severity: 'required',
    },
    {
      id: 'visuals',
      label: 'Visual prompt present in every scene',
      ok: scenes.length > 0 && withoutVisual.length === 0,
      detail: withoutVisual.length ? `${withoutVisual.length} scene(s) have no visual prompt.` : 'All scenes have a visual prompt.',
      severity: 'recommended',
    },
    {
      id: 'voiceover',
      label: 'Voiceover audio generated',
      ok: scenes.length > 0 && withAudio.length === scenes.length,
      detail: scenes.length === 0 ? 'No scenes yet.' : withAudio.length === scenes.length ? `${withAudio.length}/${scenes.length} scenes have audio.` : `${scenes.length - withAudio.length} scene(s) still need voiceover (they render during scene generation).`,
      severity: 'recommended',
    },
    {
      id: 'subtitles',
      label: 'Subtitle readability',
      ok: !project.subtitles || readability.ok,
      detail:
        project.subtitles === false
          ? 'Subtitles are off.'
          : readability.ok
            ? `Readable (${readability.summary.avgCharsPerSec} chars/sec avg${readability.summary.warnings ? `, ${readability.summary.warnings} warning(s)` : ''}).`
            : `${readability.summary.errors} readability error(s) — see Voice & Audio.`,
      severity: 'recommended',
    },
    {
      id: 'characters',
      label: 'Character continuity',
      ok: unknownChars.length === 0,
      detail: unknownChars.length ? `Scenes mention unlisted character(s): ${unknownChars.join(', ')}` : chars.length ? `${chars.length} character(s) defined and consistent.` : 'No recurring characters (fine for a montage/narration).',
      severity: 'recommended',
    },
    {
      id: 'duration',
      label: 'Duration near target',
      ok: total === 0 ? false : durationRatio >= 0.6 && durationRatio <= 1.6,
      detail: total > 0 ? `${Math.round(total)}s rendered vs ${target}s target.` : `Target ${target}s — duration is known once scenes are rendered.`,
      severity: 'info',
    },
  ];

  const requiredFailed = checks.filter((c) => c.severity === 'required' && !c.ok).length;
  const recommendedFailed = checks.filter((c) => c.severity === 'recommended' && !c.ok).length;
  const passed = checks.filter((c) => c.ok).length;
  return {
    ready: requiredFailed === 0,
    passed,
    total: checks.length,
    requiredFailed,
    recommendedFailed,
    checks,
    generatedAt: new Date().toISOString(),
  };
}
