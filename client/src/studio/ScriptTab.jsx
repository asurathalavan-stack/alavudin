import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../main.jsx';
import { durLabel } from '../pages/StudioPage.jsx';

function HumanReport({ report }) {
  const o = report?.overall || {};
  const tone = o.verdict === 'natural' ? 'green' : o.verdict === 'light polish' ? 'amber' : o.verdict === 'empty' ? 'gray' : 'red';
  return (
    <div>
      <div className="row tight" style={{ marginBottom: 8 }}>
        <span className={`badge ${tone}`}>{o.score}/100 · {o.verdict}</span>
        <span className="small muted">{o.words} words · {o.totalIssues} flagged phrase(s) · {o.rulesChecked} rules applied</span>
        {report.sceneCount ? <span className="small muted">· {report.flaggedScenes}/{report.sceneCount} scene(s) flagged</span> : null}
      </div>
      {(o.issues || []).length ? (
        <div className="grid" style={{ gap: 6 }}>
          {o.issues.slice(0, 10).map((i) => (
            <div key={i.id} className="small" style={{ background: 'var(--surface-3)', borderRadius: 8, padding: '7px 10px' }}>
              <b className="gold">{i.name}</b> <span className="muted">×{i.count}</span>
              <span style={{ display: 'block', color: 'var(--muted)' }}>{i.advice}{i.examples?.length ? ` — e.g. “${i.examples[0]}”` : ''}</span>
            </div>
          ))}
          {o.issues.length > 10 && <div className="small muted">+ {o.issues.length - 10} more pattern(s)…</div>}
        </div>
      ) : (
        <div className="small" style={{ color: '#6ee7b7' }}>✓ No AI-tell patterns found — the narration reads natural.</div>
      )}
    </div>
  );
}

const DUR_PRESETS = [30, 60, 120, 240, 300, 480, 600, 780, 900, 1080, 1200];
const LANGUAGES = ['English', 'Tamil', 'Hindi', 'Arabic', 'Spanish', 'French', 'German', 'Japanese', 'Chinese', 'Korean', 'Portuguese', 'Russian'];

export default function ScriptTab({ project, queue, fresh, onPatched, onRefresh, onGoTab }) {
  const { toast, settings, t } = useApp();
  const [styles, setStyles] = useState([]);
  const [form, setForm] = useState(() => ({
    title: project.title,
    idea: project.idea,
    extraInstructions: project.extraInstructions || '',
    style: project.style,
    aspect: project.aspect,
    durationTarget: project.durationTarget,
    fps: project.fps,
    language: project.language || 'English',
  }));
  const [busy, setBusy] = useState(false);
  const [showEditor, setShowEditor] = useState(fresh || !(project.scenes || []).length);
  const [hum, setHum] = useState(null);
  const [humBusy, setHumBusy] = useState('');
  const startedRef = useRef(false);

  useEffect(() => {
    api('/api/styles').then((r) => setStyles(r.styles || [])).catch(() => {});
  }, []);

  useEffect(() => {
    // reset form + editor when switching projects
    setForm({
      title: project.title,
      idea: project.idea,
      extraInstructions: project.extraInstructions || '',
      style: project.style,
      aspect: project.aspect,
      durationTarget: project.durationTarget,
      fps: project.fps,
      language: project.language || 'English',
    });
    setShowEditor(!(project.scenes || []).length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  useEffect(() => {
    if (fresh && !startedRef.current) {
      startedRef.current = true;
      if (project.idea && project.idea.trim().length >= 8) generate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const active = settings?.activeProvider;
  const info = active ? settings?.providers?.[active] : null;
  const needsKey = info && !info.hasKey && !info.keyOptional;
  const plannedScenes = Math.min(100, Math.max(2, Math.round((Number(form.durationTarget) || 60) / 12)));

  async function generate() {
    if (busy) return;
    if (!form.idea || form.idea.trim().length < 8) {
      toast('Write your video idea first — at least a short sentence.', 'error');
      setShowEditor(true);
      return;
    }
    if ((project.scenes || []).length) {
      if (!window.confirm(`This project already has ${project.scenes.length} scene(s). Generating a new script replaces them and removes their generated clips/audio${project.render?.output ? ' and leaves the last final render as history' : ''}. Continue?`)) return;
    }
    setBusy(true);
    try {
      await api(`/api/projects/${project.id}`, { method: 'PATCH', body: { ...form, durationTarget: Number(form.durationTarget), fps: Number(form.fps) } });
      const r = await api(`/api/projects/${project.id}/script`, { method: 'POST', body: {} });
      onPatched?.(r.project);
      await onRefresh?.();
      setShowEditor(false);
      toast(`Script ready: ${r.project.scenes.length} scenes written. Next: generate the scenes.`, 'success', 5000);
    } catch (e) {
      toast(e.message || String(e), 'error', 8000);
    } finally {
      setBusy(false);
    }
  }

  const saveOnly = async () => {
    try {
      const p = await api(`/api/projects/${project.id}`, { method: 'PATCH', body: { ...form, durationTarget: Number(form.durationTarget), fps: Number(form.fps) } });
      onPatched?.(p);
      toast('Project settings saved.', 'success', 2200);
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const checkNatural = async () => {
    setHumBusy('check');
    try {
      const scenesIn = (project.scenes || []).map((s) => ({ title: s.title, narration: s.narration }));
      const r = await api('/api/tools/humanize/check', { method: 'POST', body: { scenes: scenesIn } });
      setHum({ report: r.report });
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setHumBusy('');
    }
  };

  const rewriteAll = async () => {
    if (!window.confirm('Rewrite every scene narration with your active AI provider using the Humanizer rules? Facts, names and story beats are kept; affected scenes must be regenerated after this.')) return;
    setHumBusy('rewrite');
    try {
      const r = await api(`/api/projects/${project.id}/humanize`, { method: 'POST', body: {} });
      onPatched?.(r.project);
      setHum({ before: r.before?.overall, report: r.after });
      toast(r.changed ? `Humanized ${r.changed} scene(s) — regenerate them in Scenes to refresh clips.` : 'Narration already reads natural — nothing changed.', r.changed ? 'success' : 'info', 5200);
    } catch (e) {
      toast(e.message, 'error', 7000);
    } finally {
      setHumBusy('');
    }
  };

  const scenes = project.scenes || [];
  const busyQueue = queue?.active;

  return (
    <div className="grid" style={{ gap: 16 }}>
      {!showEditor && scenes.length > 0 && (
        <div className="card">
          <div className="panel-title">
            <div>
              <span className="eyebrow">Script</span>
              <h3>{project.script?.title || project.title}</h3>
              {project.script?.logline ? <p className="muted" style={{ margin: '4px 0 0', fontStyle: 'italic' }}>“{project.script.logline}”</p> : null}
            </div>
            <div className="row tight">
              <button className="btn btn-sm" onClick={() => setShowEditor(true)} disabled={busy || busyQueue}>✏️ Edit idea &amp; regenerate</button>
              <button className="btn btn-primary btn-sm" onClick={() => onGoTab('scenes')}>🎞️ Go to Scenes ({scenes.length}) →</button>
            </div>
          </div>
          <div className="small muted">
            {scenes.length} scenes · {durLabel(project.durationTarget)} target · {project.style} · {project.aspect} · {project.fps} fps · language {project.language}. Generated{' '}
            {project.script?.generatedAt ? new Date(project.script.generatedAt).toLocaleString() : '—'}.
          </div>
          <div className="divider" />
          <div className="grid three" style={{ gap: 10 }}>
            {scenes.slice(0, 9).map((s) => (
              <div key={s.id} className="card flat" style={{ padding: 10, background: 'var(--surface-3)' }}>
                <div className="small gold" style={{ fontWeight: 800 }}>Scene {s.index + 1} · {s.title}</div>
                <div className="small muted" style={{ marginTop: 4 }}>{(s.narration || '').slice(0, 140)}{(s.narration || '').length > 140 ? '…' : ''}</div>
              </div>
            ))}
            {scenes.length > 9 && <div className="small muted" style={{ alignSelf: 'center' }}>+ {scenes.length - 9} more scenes…</div>}
          </div>
        </div>
      )}

      {scenes.length > 0 && (
        <div className="card">
          <div className="panel-title">
            <div>
              <span className="eyebrow">Humanizer</span>
              <h3>🪶 Natural narration check</h3>
            </div>
            <div className="row tight">
              <button className="btn btn-sm" onClick={checkNatural} disabled={Boolean(humBusy) || busyQueue}>
                {humBusy === 'check' ? <span className="spinner" /> : '🔍'} Check naturalness
              </button>
              <button className="btn btn-primary btn-sm" onClick={rewriteAll} disabled={Boolean(humBusy) || busyQueue}>
                {humBusy === 'rewrite' ? <span className="spinner" /> : '🪄'} Rewrite with AI
              </button>
            </div>
          </div>
          <div className="small muted">
            The humanizer lint (26 AI-tell patterns) scores every scene&apos;s narration before you record the voiceover. “Rewrite with AI” sends all narrations through your active provider under
            the same rules — facts, character names and story beats stay intact; affected scenes must be regenerated afterwards.
          </div>
          {hum?.report && (
            <>
              <div className="divider" />
              {hum.before && (
                <div className="small muted" style={{ marginBottom: 6 }}>
                  Before rewrite — score {hum.before.score}, {hum.before.verdict}, {hum.before.totalIssues} flagged phrase(s).
                </div>
              )}
              <HumanReport report={hum.report} />
            </>
          )}
        </div>
      )}

      {showEditor && (
        <div className="card">
          <div className="panel-title">
            <div>
              <span className="eyebrow">Step 1</span>
              <h3>📝 Describe Your Video</h3>
            </div>
            {scenes.length > 0 && (
              <button className="btn btn-sm" onClick={() => setShowEditor(false)} disabled={busy}>Cancel</button>
            )}
          </div>

          {needsKey && (
            <div className="test-result err" style={{ marginBottom: 14 }}>
              ⚠️ No API key saved for the active provider <b>{info.label}</b>. Add one in <a className="gold" href="/admin">Admin → API Settings</a> before generating.
            </div>
          )}
          {busyQueue && (
            <div className="test-result err" style={{ marginBottom: 14 }}>
              ⏳ Scene generation is running for this project. Wait for it to finish (or stop it in the Scenes tab) before rewriting the script.
            </div>
          )}

          <div className="field">
            <label>Title</label>
            <input className="input" value={form.title} onChange={set('title')} placeholder="Leave as Untitled — AI suggests one" maxLength={120} />
          </div>
          <div className="field">
            <label>Your Idea *</label>
            <textarea className="textarea" rows={5} value={form.idea} onChange={set('idea')} placeholder="Describe the story, characters, setting and message. The more specific, the better the script." />
            <span className="hint">A 20-minute video needs a real story idea — the AI plans an outline, then writes scenes in batches of 10 so nothing is truncated.</span>
          </div>
          <div className="field">
            <label>Extra Instructions (optional)</label>
            <input className="input" value={form.extraInstructions} onChange={set('extraInstructions')} placeholder="e.g. Keep each scene under 11 seconds, use a warm fairy-tale tone, end with a moral." />
          </div>

          <div className="row">
            <div className="field">
              <label>Video Style</label>
              <select className="select" value={form.style} onChange={set('style')}>
                {(styles.length ? styles : [{ id: project.style, name: project.style, engine: 'canvas' }]).map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.engine === 'webgl' ? 'WebGL 3D' : 'Canvas 2D'})</option>
                ))}
              </select>
            </div>
            <div className="field" style={{ flex: '0 1 110px' }}>
              <label>Aspect</label>
              <select className="select" value={form.aspect} onChange={set('aspect')}>
                <option value="16:9">16:9</option>
                <option value="9:16">9:16</option>
                <option value="1:1">1:1</option>
              </select>
            </div>
            <div className="field" style={{ flex: '0 1 110px' }}>
              <label>FPS</label>
              <select className="select" value={form.fps} onChange={(e) => setForm((f) => ({ ...f, fps: Number(e.target.value) }))}>
                <option value={12}>12</option>
                <option value={15}>15</option>
                <option value={24}>24</option>
              </select>
            </div>
            <div className="field">
              <label>Narration Language</label>
              <select className="select" value={form.language} onChange={set('language')}>
                {LANGUAGES.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label>Video Duration — up to 20 minutes</label>
            <div className="chips" style={{ marginBottom: 8 }}>
              {DUR_PRESETS.map((d) => (
                <button type="button" key={d} className={`chip ${Number(form.durationTarget) === d ? 'active' : ''}`} onClick={() => setForm((f) => ({ ...f, durationTarget: d }))} style={{ color: Number(form.durationTarget) === d ? '#1d1503' : 'var(--ink)' }}>
                  {durLabel(d)}
                </button>
              ))}
            </div>
            <div className="row tight">
              <input type="number" className="input" style={{ width: 130 }} min={10} max={1200} value={form.durationTarget} onChange={(e) => setForm((f) => ({ ...f, durationTarget: Math.max(10, Math.min(1200, Number(e.target.value) || 10)) }))} />
              <span className="small muted">seconds · {plannedScenes} scenes planned (~12 s each, up to 100 scenes)</span>
            </div>
          </div>

          <div className="row tight" style={{ marginTop: 8 }}>
            <button className="btn btn-primary btn-lg" onClick={generate} disabled={busy || busyQueue || !form.idea || form.idea.trim().length < 8}>
              {busy ? <span className="spinner" /> : '✨'} {busy ? 'AI is writing your script…' : t('generateScript')}
            </button>
            <button className="btn" onClick={saveOnly} disabled={busy}>
              💾 Save settings only
            </button>
            {busy && <span className="small muted">{plannedScenes > 20 ? `Long video: outline + ${Math.ceil(plannedScenes / 10)} batches of scenes. This can take a couple of minutes.` : 'Calling your active AI provider…'}</span>}
          </div>
        </div>
      )}

      {showEditor && (
        <div className="card flat" style={{ background: 'var(--surface-3)' }}>
          <b className="small">How the AI script is made</b>
          <div className="small muted" style={{ marginTop: 6, lineHeight: 1.6 }}>
            The active provider ({info ? `${info.label}${info.model ? ' · ' + info.model : ''}` : 'not configured'}) writes a JSON script with a title, logline, character continuity sheet and per-scene narration + visual prompt. For videos
            longer than ~4 minutes it first plans an outline of beats, then writes scenes in batches while keeping every character&apos;s outfit and look identical.
          </div>
        </div>
      )}
    </div>
  );
}
