// Humanizer integration (derived from the installed `humanizer` skill, MIT, v5.0.0).
// Two jobs:
//   1) deterministic lint of prose for the 26 "AI tell" patterns (no network needed)
//   2) prompt guardrails used by the script / chat / enhance / rewrite prompts
// Keep the rule list compact and explainable — the UI shows each finding with advice.

const RULES = [
  // A. Staging instead of stating
  {
    id: 'not-x-but-y',
    name: 'Not X but Y',
    group: 'Staging instead of stating',
    weight: 8,
    re: /\b(not (just|only|merely|simply) [^.!?\n]{1,70},? but\b|less [^.!?\n]{1,45},? more\b|rather than simply\b)/gi,
    advice: 'Drop the negative half unless it corrects a real objection. State the point directly.',
  },
  {
    id: 'one-line-closer',
    name: 'One-line closer / dramatic fragment',
    group: 'Staging instead of stating',
    weight: 7,
    re: /\b(that'?s the real win|that is the real win|let that sink in|this matters because|that'?s the power of|at the end of the day)\b/gi,
    advice: 'Cut the verdict that repeats the paragraph; stop after the consequence or detail.',
  },
  {
    id: 'deep-sayings',
    name: 'Sayings that sound deep',
    group: 'Staging instead of stating',
    weight: 8,
    re: /\b(at its core|what really matters|the deeper issue|the currency of|the architecture of|a testament to|an enduring testament|the landscape of|a tapestry of)\b/gi,
    advice: 'Replace the metaphor with what actually happened or what the reader should do.',
  },
  {
    id: 'staged-runup',
    name: 'Staged run-up before the point',
    group: 'Staging instead of stating',
    weight: 7,
    re: /\b(let'?s dive in|here'?s the thing|here'?s what you need to know|i'?m thrilled to announce|we'?re thrilled to announce|it'?s worth noting that|the part (nobody|worth) (tells you|sharing))\b/gi,
    advice: 'Delete the announcement and start with the point itself.',
  },
  {
    id: 'arguing-with-no-one',
    name: 'Arguing with no one',
    group: 'Staging instead of stating',
    weight: 6,
    re: /\b(some might say|one could argue|it could be argued|i'?m not saying|don'?t get me wrong|needless to say)\b/gi,
    advice: 'Remove the invented objection unless the reader genuinely faces that tradeoff.',
  },
  // B. Rhythm by rule
  {
    id: 'forced-triad',
    name: 'Forced triad',
    group: 'Rhythm by rule',
    weight: 5,
    re: /\b\w+(?:tion|ity|ment|ness|ance|ence), \w+(?:tion|ity|ment|ness|ance|ence),? and \w+(?:tion|ity|ment|ness|ance|ence)\b/gi,
    advice: 'Keep only items that carry a distinct idea; do not pad a list to three.',
  },
  {
    id: 'dash-connector',
    name: 'Dashes as the universal connector',
    group: 'Rhythm by rule',
    weight: 4,
    re: /\s[—–]\s|--/g,
    advice: 'Use words or commas to show the relationship; keep dashes rare.',
  },
  {
    id: 'stacked-qualifiers',
    name: 'Stacked qualifiers',
    group: 'Rhythm by rule',
    weight: 5,
    re: /\b((could|might|may) (potentially|possibly|arguably|perhaps)|might arguably|could arguably|very (unique|important|crucial|essential))\b/gi,
    advice: 'Collapse redundant hedges; keep the real degree of uncertainty.',
  },
  {
    id: 'passive-voice',
    name: 'Passive voice / missing subject',
    group: 'Rhythm by rule',
    weight: 3,
    re: /\b(was|were|is|are|been|being) \w+ed by\b/gi,
    advice: 'Name the actor when it clarifies who does what. Weak on its own.',
  },
  // C. Inflation and borrowed authority
  {
    id: 'ai-words',
    name: 'Overused AI words',
    group: 'Inflation and borrowed authority',
    weight: 4,
    re: /\b(additionally|crucial|delve|delves|delving|enduring|intricate|landscape|meaningful|pivotal|quietly|robust|showcase|showcases|showcasing|tapestry|testament|underscore|underscores|leverag\w*|seamless\w*|elevate|elevates|unleash\w*|game[- ]chang\w*|cutting[- ]edge|world[- ]class|groundbreaking|transformative|empower\w*|unlock\w*|revolutioniz\w*)\b/gi,
    advice: 'Replace empty praise with concrete detail. A single match proves nothing — look for clusters.',
  },
  {
    id: 'inflated-significance',
    name: 'Inflated significance',
    group: 'Inflation and borrowed authority',
    weight: 7,
    re: /\b(plays? a (crucial|vital|pivotal|key) role|stands? as a testament|marks? a (significant|pivotal|historic) moment|underscores? the importance of)\b/gi,
    advice: 'Say what happened and why it matters in plain words.',
  },
  {
    id: 'vague-connection',
    name: 'Vague connection',
    group: 'Inflation and borrowed authority',
    weight: 5,
    re: /\b((tied|linked|connected) to the broader|part of a larger (trend|conversation|movement))\b/gi,
    advice: 'Name the actual link or drop the sentence.',
  },
  {
    id: 'shallow-ing',
    name: 'Shallow -ing phrase',
    group: 'Inflation and borrowed authority',
    weight: 6,
    re: /,\s+(highlighting|underscoring|reflecting|showcasing|emphasizing|illustrating)\s+[^.!?\n]+[.!?]/gi,
    advice: 'Cut the trailing participle clause or turn it into a real sentence with detail.',
  },
  {
    id: 'sales-language',
    name: 'Sales language',
    group: 'Inflation and borrowed authority',
    weight: 8,
    re: /\b(game[- ]changer|unlock the (power|potential)|take (it|your \w+) to the next level|transform your|revolutionary|best[- ]in[- ]class|effortless\w*|must[- ]have|don'?t miss out|act now|limited time|elevate your)\b/gi,
    advice: 'Describe the concrete benefit instead of selling.',
  },
  {
    id: 'borrowed-authority',
    name: 'Borrowed authority',
    group: 'Inflation and borrowed authority',
    weight: 5,
    re: /\b(experts agree|studies show|it is widely (known|believed)|many people say|according to industry leaders)\b/gi,
    advice: 'Cite the actual source or remove the appeal.',
  },
  {
    id: 'avoid-is-are',
    name: 'Avoiding "is / are / has"',
    group: 'Inflation and borrowed authority',
    weight: 4,
    re: /\b(serves as|stands as|functions as|represents a|boasts a|features a)\b/gi,
    advice: 'Use plain "is / are / has" when that is what you mean.',
  },
  // D. Formatting by rule
  {
    id: 'bold-decoration',
    name: 'Bold as decoration',
    group: 'Formatting by rule',
    weight: 4,
    re: /\*\*[^*\n]{1,40}\*\*:/g,
    advice: 'Use bold for labels only when the format needs them; avoid bold lead-ins everywhere.',
  },
  {
    id: 'decorative-heading',
    name: 'Decorative heading',
    group: 'Formatting by rule',
    weight: 5,
    re: /^#{1,6}\s+.*(—|–|:)\s*(the|a|why|how|what|when|where)\b.*$/gim,
    advice: 'Name the section plainly; skip dramatic two-part titles.',
  },
  {
    id: 'curly-quotes',
    name: 'Curly quotation marks',
    group: 'Formatting by rule',
    weight: 2,
    re: /[“”‘’]/g,
    advice: 'Weak alone — plain straight quotes read cleaner in plain-text output.',
  },
  // E. Leftovers from chat and draft
  {
    id: 'chatbot-residue',
    name: 'Chatbot residue',
    group: 'Leftovers from chat and draft',
    weight: 9,
    re: /\b(great question|certainly!|of course!|sure thing!|i hope this helps|let me know if you (have|need)|feel free to ask|as an ai\b|i'?m happy to help|i'?d be glad to|happy to help)\b/gi,
    advice: 'Remove assistant wrappers; answer or narrate directly.',
  },
  {
    id: 'knowledge-disclaimer',
    name: 'Knowledge-limit disclaimer',
    group: 'Leftovers from chat and draft',
    weight: 6,
    re: /\b(as of my (last )?(knowledge|training)|i don'?t have access to real-time|cannot browse the web|it'?s important to note that|it is important to note that)\b/gi,
    advice: 'State what is known; skip boilerplate disclaimers inside creative narration.',
  },
  {
    id: 'document-talk',
    name: 'Writing about the document',
    group: 'Leftovers from chat and draft',
    weight: 5,
    re: /\b(in this (article|section|guide|piece)|this (article|section|guide) will|below,? we)\b/gi,
    advice: 'Talk about the subject, not the text itself.',
  },
  // F. Writing for the wrong reader
  {
    id: 're-explaining',
    name: 'Re-explaining what the reader knows',
    group: 'Writing for the wrong reader',
    weight: 4,
    re: /\b(as you know|as previously mentioned|as mentioned earlier|basically,? what this means is)\b/gi,
    advice: 'Cut the recap; trust the reader to follow.',
  },
  {
    id: 'rhetorical-question',
    name: 'Self-posed rhetorical question',
    group: 'Staging instead of stating',
    weight: 6,
    re: /\b(but what (does|is|are|if) [^?\n]{1,45}\?|so what (does|is|are) [^?\n]{1,45}\?|what if I told you\b)/gi,
    advice: 'Ask only questions the reader would really ask; state the point directly instead of setting up a reveal.',
  },
  {
    id: 'no-x-no-y',
    name: '"No X. No Y. Just Z." litany',
    group: 'Rhythm by rule',
    weight: 6,
    re: /\bno [a-z]{2,14}\. no [a-z]{2,14}\.[^.!?\n]{0,30}\bjust\b/gi,
    advice: 'Describe the thing itself instead of stacking negations for rhythm.',
  },
  {
    id: 'conclusion-signpost',
    name: 'Conclusion signpost',
    group: 'Leftovers from chat and draft',
    weight: 5,
    re: /\b(in conclusion|to sum( it)? up|in summary|all in all)\b/gi,
    advice: 'End on the last real point; a recap label adds nothing.',
  },
];

function countRepeatedOpenings(text) {
  // 3+ consecutive sentences that begin with the same word (e.g. "She ... She ... She ...").
  const sentences = String(text)
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => (s.match(/^[A-Za-z']+/) || [''])[0].toLowerCase())
    .filter(Boolean);
  let streak = 1;
  let worst = 0;
  for (let i = 1; i < sentences.length; i++) {
    if (sentences[i] === sentences[i - 1] && sentences[i].length > 1) {
      streak++;
      worst = Math.max(worst, streak);
    } else streak = 1;
  }
  return worst >= 3 ? worst - 2 : 0;
}

function uniqueMatches(matches, limit = 3) {
  const seen = new Set();
  const out = [];
  for (const m of matches) {
    const key = String(m).trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(String(m).trim());
    if (out.length >= limit) break;
  }
  return out;
}

export function lintText(input) {
  const text = String(input || '');
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  if (!words) {
    return { words: 0, score: 100, verdict: 'empty', totalIssues: 0, issues: [], rulesChecked: RULES.length };
  }
  const issues = [];
  let weighted = 0;
  for (const rule of RULES) {
    rule.re.lastIndex = 0;
    const matches = text.match(rule.re) || [];
    rule.re.lastIndex = 0;
    if (!matches.length) continue;
    weighted += matches.length * rule.weight;
    issues.push({
      id: rule.id,
      name: rule.name,
      group: rule.group,
      count: matches.length,
      weight: rule.weight,
      examples: uniqueMatches(matches),
      advice: rule.advice,
    });
  }
  const repeat = countRepeatedOpenings(text);
  if (repeat > 0) {
    weighted += repeat * 6;
    issues.push({
      id: 'repeated-openings',
      name: 'Repeated sentence openings',
      group: 'Rhythm by rule',
      count: repeat,
      weight: 6,
      examples: [],
      advice: 'Combine sentences or start with the action so consecutive sentences do not share the same opening.',
    });
  }
  // Normalise so one finding in a short narration is not a death sentence.
  const scale = Math.max(0.5, words / 80);
  const penalty = weighted / scale;
  const score = Math.max(0, Math.min(100, Math.round(100 - penalty)));
  issues.sort((a, b) => b.count * b.weight - a.count * a.weight);
  const verdict = score >= 85 ? 'natural' : score >= 60 ? 'light polish' : 'rewrite suggested';
  return {
    words,
    score,
    verdict,
    totalIssues: issues.reduce((n, i) => n + i.count, 0),
    issues,
    rulesChecked: RULES.length,
  };
}

export function lintScenes(scenes) {
  const list = Array.isArray(scenes) ? scenes : [];
  const perScene = list.map((s, i) => ({
    index: i,
    id: s.id,
    title: s.title || `Scene ${i + 1}`,
    ...lintText(s.narration || ''),
  }));
  const combined = list.map((s) => s.narration || '').join('\n\n');
  const overall = lintText(combined);
  return {
    overall,
    scenes: perScene,
    flaggedScenes: perScene.filter((s) => s.totalIssues > 0).length,
    sceneCount: list.length,
  };
}

export function ruleCatalog() {
  return RULES.map((r) => ({ id: r.id, name: r.name, group: r.group, weight: r.weight, advice: r.advice }));
}

// Short guardrail appended to script / chat / enhance prompts.
export const HUMANIZER_GUIDE = `Write like a person telling the story, not like an AI assistant.
- State things directly. No "not just X, but Y" setups, dramatic one-line closers, staged run-ups ("Let's dive in", "Here's the thing"), or sayings like "at its core" / "a testament to".
- Avoid stock AI words and sales language: delve, tapestry, pivotal, crucial, robust, seamless, unleash, game-changer, elevate, unlock, transformative, landscape, underscore, showcase, empower.
- Vary sentence rhythm; do not force trios or start consecutive sentences the same way. Use dashes sparingly.
- No chatbot residue ("Great question!", "I hope this helps", "Let me know if you need anything"). No inflated claims or borrowed authority ("experts agree").
- In narration, use plain, concrete, spoken sentences a voice actor can read naturally. Keep every fact and story beat intact.`;

export function humanizeSystemPrompt({ voiceSample = '', language = '' } = {}) {
  return `You are a careful prose editor following the Humanizer rules. Rewrite the input so it reads like a person wrote it, keeping every fact, story beat, character name and meaning unchanged. Do not add new events or details.
${HUMANIZER_GUIDE}
${voiceSample ? `Match this writing voice as closely as you can:\n"""${String(voiceSample).slice(0, 1200)}"""\n` : ''}${language ? `Write in ${language}.\n` : ''}Return ONLY the rewritten text — no preamble, no quotes, no markdown fences.`;
}

export function humanizeScenesSystemPrompt() {
  return `You are a careful prose editor following the Humanizer rules. You receive a JSON array of scene narrations: [{"index": 0, "text": "..."}].
Rewrite each narration so it sounds spoken and human while keeping every fact, character name, story beat and approximate length (so the voiceover timing still fits). Do not merge, split, reorder or skip scenes.
${HUMANIZER_GUIDE}
Return ONLY valid JSON of the exact shape: {"narrations": [{"index": 0, "text": "rewritten narration"}]} with one entry per input scene. No markdown fences, no commentary.`;
}
