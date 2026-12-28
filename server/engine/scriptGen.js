// AI script generation: one-pass for short videos, outline + batched scene
// writing for long ones (up to 20 minutes ≈ 100 scenes) so output limits never truncate.
import { chatOnce, resolveActive } from '../providers/index.js';
import { extractJSON } from '../providers/util.js';
import { scriptSystem, scriptUser, SCRIPT_REPAIR } from './prompts.js';
import { getStyle } from './styles.js';

const PALETTE_HEX = ['#f6c453', '#3ba7ff', '#e05a47', '#7c3aed', '#0e7490', '#2a9d8f', '#c68642', '#e0ac69', '#1f1300'];

export function targetSceneCount(durationTarget) {
  return Math.min(100, Math.max(2, Math.round((Number(durationTarget) || 60) / 12)));
}

function hex(v, fallback) {
  return /^#[0-9a-fA-F]{6}$/.test(String(v || '')) ? v : fallback;
}

function normCharacter(c, i) {
  return {
    id: `char_${Date.now().toString(36)}_${i}`,
    name: String(c?.name || `Character ${i + 1}`).slice(0, 60),
    role: ['protagonist', 'antagonist', 'supporting'].includes(String(c?.role || '').toLowerCase()) ? String(c.role).toLowerCase() : 'supporting',
    appearance: String(c?.appearance || '').slice(0, 600),
    face: String(c?.face || '').slice(0, 300),
    outfit: String(c?.outfit || '').slice(0, 400),
    outfitColor: hex(c?.outfitColor, PALETTE_HEX[(i * 2) % PALETTE_HEX.length]),
    skinTone: hex(c?.skinTone, '#d9a066'),
    hairColor: hex(c?.hairColor, '#1f1300'),
    voice: String(c?.voice || '').slice(0, 120),
    personality: String(c?.personality || '').slice(0, 300),
    heightFactor: Math.min(1.25, Math.max(0.8, Number(c?.heightFactor) || 1)),
  };
}

function normScene(s, i) {
  return {
    title: String(s?.title || `Scene ${i + 1}`).slice(0, 120),
    narration: String(s?.narration || '').replace(/\s+/g, ' ').trim().slice(0, 1200),
    visualPrompt: String(s?.visualPrompt || s?.summary || s?.title || '').slice(0, 800),
    camera: String(s?.camera || 'slow push-in').slice(0, 60),
    mood: String(s?.mood || '').slice(0, 40),
    subject: String(s?.subject || 'spark').toLowerCase().slice(0, 30),
    characters: Array.isArray(s?.characters) ? s.characters.map((x) => String(x).slice(0, 60)).slice(0, 4) : [],
  };
}

async function callJSON({ system, user, provider, model, temperature = 0.8, maxTokens = 2400, label }) {
  const messages = [{ role: 'user', content: user }];
  let raw = await chatOnce({ provider, model, system, messages, temperature, maxTokens });
  try {
    return extractJSON(raw);
  } catch {
    // one repair attempt
    raw = await chatOnce({
      provider,
      model,
      system,
      messages: [
        { role: 'user', content: user },
        { role: 'assistant', content: raw.slice(0, 6000) },
        { role: 'user', content: SCRIPT_REPAIR },
      ],
      temperature: 0.2,
      maxTokens,
    });
    try {
      return extractJSON(raw);
    } catch {
      throw new Error(`${label || 'AI'} returned invalid JSON twice. Try again or pick a stronger model.`);
    }
  }
}

const OUTLINE_SYSTEM = `You are a senior screenwriter planning a narration-driven video. Return ONLY valid JSON, no markdown fences.
Shape:
{
  "title": "string",
  "logline": "one sentence",
  "characters": [ { "name": "string", "role": "protagonist|antagonist|supporting", "appearance": "face, body, proportions", "face": "short", "outfit": "clothing", "outfitColor": "#rrggbb", "skinTone": "#rrggbb", "hairColor": "#rrggbb", "voice": "voice tone", "personality": "string" } ],
  "beats": [ { "title": "short scene title", "summary": "what happens in this scene, one sentence", "subject": "spark|rocket|robot|planet|product|clapper|book|palette|leaf|city|chart|gamepad|chip|atom|mic|trophy|character|landscape|abstract|nature", "characters": ["names on screen"] } ]
}
Rules: beats must be in story order and form ONE continuous story; use 0-4 characters; keep each character's look identical in every beat description.`;

const BATCH_SYSTEM = `You write detailed scene narration and image prompts for an AI video studio. Return ONLY valid JSON: an array of scene objects, no markdown fences.
Each scene object:
{ "index": number, "title": "short scene title", "narration": "voiceover text to be spoken (~2.3 words per second for the given scene length)", "visualPrompt": "rich image prompt: subject, setting, action, lighting, camera angle; include character names and outfits", "camera": "camera move", "mood": "one or two words", "subject": "spark|rocket|robot|planet|product|clapper|book|palette|leaf|city|chart|gamepad|chip|atom|mic|trophy|character|landscape|abstract|nature", "characters": ["names on screen"] }
Rules: narration must be spoken-style, short clauses, flow from the previous scene and into the next; character looks must match the character sheet exactly; write exactly the requested number of scenes with the given indexes.`;

/**
 * Generate a full script for a project and return the normalised data.
 */
export async function generateScript(project, { provider, model } = {}) {
  // Fail early with a clear credentials error before any long work.
  resolveActive({ provider, model });

  const style = getStyle(project.style);
  const duration = Number(project.durationTarget) || 60;
  const count = targetSceneCount(duration);
  const secPerScene = Math.round((duration / count) * 10) / 10;
  const wordsPerScene = Math.max(8, Math.round(secPerScene * 2.3));
  const language = project.language || 'English';

  let title = project.title;
  let logline = '';
  let characters = [];
  let scenes = [];

  if (count <= 20) {
    const data = await callJSON({
      system: scriptSystem(project.style),
      user: scriptUser({ ...project, durationTarget: duration }),
      provider,
      model,
      temperature: 0.85,
      label: 'Script model',
    });
    title = data?.title || title;
    logline = data?.logline || '';
    characters = (Array.isArray(data?.characters) ? data.characters : []).slice(0, 6).map(normCharacter);
    const rawScenes = (Array.isArray(data?.scenes) ? data.scenes : []).filter((s) => s && (s.narration || s.title));
    scenes = rawScenes.slice(0, 60).map(normScene);
  } else {
    // ---- long form: outline then batches of scenes ----
    const outlineUser = `Plan a ${duration}-second video with exactly ${count} scenes (about ${secPerScene}s each).
Title idea: ${project.title || '(suggest one)'}
Story idea: ${project.idea}
Style: ${style.name} — ${style.description}
Narration language: ${language}
${project.extraInstructions ? 'Extra instructions: ' + project.extraInstructions : ''}
Return exactly ${count} beats in "beats".`;
    const outline = await callJSON({ system: OUTLINE_SYSTEM, user: outlineUser, provider, model, temperature: 0.8, label: 'Outline model' });
    title = outline?.title || title;
    logline = outline?.logline || '';
    characters = (Array.isArray(outline?.characters) ? outline.characters : []).slice(0, 6).map(normCharacter);
    let beats = Array.isArray(outline?.beats) ? outline.beats : [];
    if (beats.length < count) {
      // pad by repeating pattern defensively
      while (beats.length < count) beats.push(beats[beats.length % Math.max(1, beats.length)] || { title: `Scene ${beats.length + 1}`, summary: '', subject: 'spark', characters: [] });
    }
    beats = beats.slice(0, count);

    const charSheet = characters
      .map((c) => `${c.name} (${c.role}): ${c.appearance}; face: ${c.face}; outfit: ${c.outfit}; colours outfit ${c.outfitColor}, skin ${c.skinTone}, hair ${c.hairColor}; voice ${c.voice}; personality ${c.personality}`)
      .join('\n') || '(no recurring characters)';

    const BATCH = 10;
    for (let start = 0; start < count; start += BATCH) {
      const slice = beats.slice(start, start + BATCH);
      const prev = scenes.slice(-2).map((s, i) => `Scene ${scenes.length - 2 + i + 1}: ${s.narration}`).join('\n');
      const nextBeat = beats[start + slice.length];
      const batchUser = `Write scenes ${start + 1} to ${start + slice.length} of ${count} for the video "${title}".
Logline: ${logline}
Story idea: ${project.idea}
Style: ${style.name}
Narration language: ${language}
Narration length: about ${wordsPerScene} words per scene (${secPerScene}s of speech).
Characters:
${charSheet}
Previous scenes:
${prev || '(this is the opening)'}
Beats to write now (index = scene number, 1-based):
${slice.map((b, i) => `${start + i + 1}. ${b.title} — ${b.summary || ''} [subject: ${b.subject || 'spark'}; characters: ${(b.characters || []).join(', ') || 'none'}]`).join('\n')}
${nextBeat ? `The next scene after this batch will be: ${nextBeat.title} — ${nextBeat.summary || ''}` : 'This batch ends the video.'}`;
      let arr = await callJSON({ system: BATCH_SYSTEM, user: batchUser, provider, model, temperature: 0.85, label: 'Scene batch model' });
      if (!Array.isArray(arr)) arr = Array.isArray(arr?.scenes) ? arr.scenes : [];
      arr.sort((a, b) => (Number(a?.index) || 0) - (Number(b?.index) || 0));
      slice.forEach((b, i) => {
        const got = arr[i] || arr.find((x) => Number(x?.index) === start + i + 1);
        const merged = normScene(
          {
            title: got?.title || b.title,
            narration: got?.narration || b.summary || b.title,
            visualPrompt: got?.visualPrompt || b.summary,
            camera: got?.camera,
            mood: got?.mood,
            subject: got?.subject || b.subject,
            characters: got?.characters?.length ? got.characters : b.characters,
          },
          start + i,
        );
        scenes.push(merged);
      });
    }
  }

  if (!scenes.length) throw new Error('The model returned no scenes. Try again.');
  if (!characters.length) {
    // derive minimal cast from names mentioned in scenes so continuity still works
    const names = new Set();
    scenes.forEach((s) => s.characters.forEach((n) => names.add(n)));
    characters = [...names].slice(0, 4).map((n, i) => normCharacter({ name: n }, i));
  }
  return { title: title || project.title, logline, characters, scenes, count };
}
