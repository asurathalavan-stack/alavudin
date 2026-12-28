import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../main.jsx';
import ScriptTab from '../studio/ScriptTab.jsx';
import ScenesTab from '../studio/ScenesTab.jsx';
import CharactersTab from '../studio/CharactersTab.jsx';
import VoiceTab from '../studio/VoiceTab.jsx';
import RenderTab from '../studio/RenderTab.jsx';

const DUR_PRESETS = [30, 60, 120, 240, 300, 480, 600, 780, 900, 1080, 1200];
const LANGS_BY_LABEL = {
  English: 'English', Tamil: 'Tamil', Hindi: 'Hindi', Arabic: 'Arabic', Spanish: 'Spanish', French: 'French',
  German: 'German', Japanese: 'Japanese', Chinese: 'Chinese', Korean: 'Korean', Portuguese: 'Portuguese', Russian: 'Russian',
};

export function durLabel(sec) {
  const s = Math.round(Number(sec) || 0);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}m${r ? ' ' + r + 's' : ''}`;
}

function NewProjectModal({ initialDuration, onClose, onCreated }) {
  const { toast } = useApp();
  const [styles, setStyles] = useState([]);
  const [voices, setVoices] = useState([]);
  const [f, setF] = useState({
    title: '',
    idea: '',
    style: 'arabian-night',
    aspect: '16:9',
    durationTarget: initialDuration || 60,
    fps: 15,
    language: 'English',
    voice: 'en-US-AriaNeural',
  });
  const [busy, setBusy] = useState(false);
  const [styleQ, setStyleQ] = useState('');
  const [styleCat, setStyleCat] = useState('All');

  useEffect(() => {
    api('/api/styles').then((r) => setStyles(r.styles || [])).catch(() => {});
    api('/api/tts/voices').then((r) => setVoices(r.voices || [])).catch(() => {});
  }, []);

  const styleCats = useMemo(() => ['All', ...new Set(styles.map((s) => s.category))], [styles]);
  const styleGroups = useMemo(() => {
    const needle = styleQ.trim().toLowerCase();
    const list = styles.filter((s) => {
      if (styleCat !== 'All' && s.category !== styleCat) return false;
      if (!needle) return true;
      return [s.name, s.category, s.description, (s.uses || []).join(' ')].join(' ').toLowerCase().includes(needle);
    });
    const map = new Map();
    list.forEach((s) => {
      if (!map.has(s.category)) map.set(s.category, []);
      map.get(s.category).push(s);
    });
    return [...map.entries()];
  }, [styles, styleQ, styleCat]);
  const currentStyle = styles.find((s) => s.id === f.style);

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const p = await api('/api/projects', { method: 'POST', body: f });
      toast(`Project “${p.title}” created.`, 'success');
      onCreated(p);
    } catch (err) {
      toast('Create failed: ' + err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={submit} style={{ width: 'min(720px, 96vw)' }}>
        <div className="panel-title">
          <h2>🧞 New Video Project</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="field">
          <label>Title (optional — AI can name it)</label>
          <input className="input" value={f.title} onChange={set('title')} placeholder="e.g. Midnight City Awakens" maxLength={120} />
        </div>
        <div className="field">
          <label>Your idea *</label>
          <textarea className="textarea" rows={3} value={f.idea} onChange={set('idea')} placeholder="A small delivery robot discovers a hidden garden in a neon city and decides to protect it." />
          <span className="hint">You can also generate the script later from the Script tab.</span>
        </div>
        <div className="row">
          <div className="field" style={{ flex: '2 1 300px' }}>
            <label>Video Style ({styles.length || 17} styles available)</label>
            <div className="row tight" style={{ marginBottom: 6 }}>
              <select className="select" style={{ flex: '0 1 190px' }} value={styleCat} onChange={(e) => setStyleCat(e.target.value)} aria-label="Style category">
                {styleCats.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input className="input" style={{ flex: '1 1 140px' }} placeholder="Search styles…" value={styleQ} onChange={(e) => setStyleQ(e.target.value)} aria-label="Search styles" />
            </div>
            <select className="select" value={f.style} onChange={set('style')}>
              {!styleGroups.some(([, arr]) => arr.some((s) => s.id === f.style)) ? (
                <option value={f.style}>{currentStyle?.name || f.style} (current)</option>
              ) : null}
              {styleGroups.map(([category, arr]) => (
                <optgroup key={category} label={category}>
                  {arr.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}{s.engine === 'webgl' ? ' · 3D' : ` · ${s.mode || 'canvas'}`}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <span className="hint">{currentStyle?.description || 'Pick from 16 built-in engines or the 99-style lemo library.'}</span>
          </div>
          <div className="field" style={{ flex: '0 1 120px' }}>
            <label>Aspect</label>
            <select className="select" value={f.aspect} onChange={set('aspect')}>
              <option value="16:9">16:9</option>
              <option value="9:16">9:16</option>
              <option value="1:1">1:1</option>
            </select>
          </div>
          <div className="field" style={{ flex: '0 1 120px' }}>
            <label>FPS</label>
            <select className="select" value={f.fps} onChange={(e) => setF((x) => ({ ...x, fps: Number(e.target.value) }))}>
              <option value={12}>12 (fast)</option>
              <option value={15}>15</option>
              <option value={24}>24</option>
            </select>
          </div>
        </div>
        <div className="field">
          <label>Duration — up to 20 minutes</label>
          <div className="chips" style={{ marginBottom: 8 }}>
            {DUR_PRESETS.map((d) => (
              <button type="button" key={d} className={`chip ${Number(f.durationTarget) === d ? 'active' : ''}`} onClick={() => setF((x) => ({ ...x, durationTarget: d }))} style={{ color: Number(f.durationTarget) === d ? '#1d1503' : 'var(--ink)' }}>
                {durLabel(d)}
              </button>
            ))}
          </div>
          <div className="row tight">
            <input type="number" className="input" style={{ width: 130 }} min={10} max={1200} value={f.durationTarget} onChange={(e) => setF((x) => ({ ...x, durationTarget: Math.max(10, Math.min(1200, Number(e.target.value) || 10)) }))} />
            <span className="small muted">seconds · {Math.min(100, Math.max(2, Math.round(f.durationTarget / 12)))} scenes planned (~12s each)</span>
          </div>
        </div>
        <div className="row">
          <div className="field">
            <label>Narration Language</label>
            <select className="select" value={f.language} onChange={set('language')}>
              {Object.keys(LANGS_BY_LABEL).map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Narrator Voice</label>
            <select className="select" value={f.voice} onChange={set('voice')}>
              {(voices.length ? voices : [{ id: 'en-US-AriaNeural', label: 'Aria (English, US)' }]).slice(0, 80).map((v) => (
                <option key={v.id} value={v.id}>{v.label || v.id}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="row tight" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? <span className="spinner" /> : '✨'} Create &amp; Open Studio
          </button>
        </div>
      </form>
    </div>
  );
}

export default function StudioPage() {
  const { projectId } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast, setSettings, t } = useApp();

  const [list, setList] = useState([]);
  const [activeGen, setActiveGen] = useState(null);
  const [data, setData] = useState(null); // {project, queue, limits}
  const [loading, setLoading] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [newDuration, setNewDuration] = useState(60);
  const tab = params.get('tab') || 'script';
  const prevActiveRef = useRef(false);

  const loadList = useCallback(async () => {
    try {
      const r = await api('/api/projects');
      setList(r.projects || []);
      setActiveGen(r.activeGeneration || null);
    } catch (e) {
      toast('Could not load projects: ' + e.message, 'error');
    }
  }, [toast]);

  const refresh = useCallback(
    async (id = projectId) => {
      if (!id) return null;
      try {
        const r = await api(`/api/projects/${id}`);
        setData(r);
        return r;
      } catch (e) {
        if (e.status === 404) {
          setData(null);
          navigate('/studio');
        } else toast('Refresh failed: ' + e.message, 'error');
        return null;
      }
    },
    [projectId, navigate, toast],
  );

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    if (params.get('create') === '1') {
      setNewDuration(Number(params.get('duration')) || 60);
      setShowNew(true);
      const next = new URLSearchParams(params);
      next.delete('create');
      next.delete('duration');
      setParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (projectId) {
      setLoading(true);
      refresh(projectId).then(() => !cancelled && setLoading(false));
    } else {
      setData(null);
    }
    return () => {
      cancelled = true;
    };
  }, [projectId, refresh]);

  // Poll while the queue / render is active.
  const queueActive = Boolean(data?.queue?.active);
  const renderBusy = ['rendering'].includes(data?.project?.render?.status);
  const anySceneBusy = Boolean(data?.project?.scenes?.some((s) => s.status === 'generating'));

  useEffect(() => {
    if (!projectId) return;
    const wasActive = prevActiveRef.current;
    if (wasActive && !queueActive) {
      // queue just finished — surface the outcome + refresh list
      const total = data?.project?.scenes?.length || 0;
      const done = data?.project?.scenes?.filter((s) => s.status === 'completed').length || 0;
      const failed = data?.project?.scenes?.filter((s) => s.status === 'failed').length || 0;
      if (total && done === total) toast(`All ${total} scenes completed ✓`, 'success');
      else if (failed) toast(`${failed} scene(s) failed — open the card to see why, then Retry.`, 'error', 6000);
      else if (data?.queue?.message) toast(data.queue.message, 'info', 4200);
      loadList();
    }
    prevActiveRef.current = queueActive;
  }, [queueActive, data, projectId, toast, loadList]);

  useEffect(() => {
    if (!projectId || !(queueActive || renderBusy || anySceneBusy)) return;
    const iv = setInterval(async () => {
      try {
        const r = await api(`/api/projects/${projectId}`);
        setData(r);
      } catch (e) {
        if (e.status === 404) {
          clearInterval(iv);
          navigate('/studio');
        }
      }
    }, 1100);
    return () => clearInterval(iv);
  }, [projectId, queueActive, renderBusy, anySceneBusy, navigate]);

  const setTab = (id) => {
    const next = new URLSearchParams(params);
    next.set('tab', id);
    setParams(next, { replace: true });
  };

  const createProject = (p) => {
    setShowNew(false);
    loadList();
    navigate(`/studio/${p.id}?tab=script&fresh=1`);
  };

  const deleteProject = async (p) => {
    if (!window.confirm(`Delete project “${p.title}” and all its clips, audio and renders? This cannot be undone.`)) return;
    try {
      await api(`/api/projects/${p.id}`, { method: 'DELETE' });
      toast('Project deleted.', 'success');
      if (projectId === p.id) navigate('/studio');
      loadList();
    } catch (e) {
      toast('Delete failed: ' + e.message, 'error');
    }
  };

  const patchProject = async (patch) => {
    const p = await api(`/api/projects/${projectId}`, { method: 'PATCH', body: patch });
    setData((d) => (d ? { ...d, project: p } : d));
    loadList();
    return p;
  };

  const project = data?.project;
  const queue = data?.queue || { active: false };
  const limits = data?.limits || { aspects: {}, durations: [] };
  const counts = useMemo(() => {
    const sc = project?.scenes || [];
    return {
      scenes: sc.length,
      completed: sc.filter((s) => s.status === 'completed').length,
      pending: sc.filter((s) => s.status === 'pending').length,
      failed: sc.filter((s) => s.status === 'failed').length,
      chars: project?.characters?.length || 0,
    };
  }, [project]);
  const styleName = project ? project.style : '';

  return (
    <div className="page">
      <div className="container">
        <div className="studio-layout">
          {/* ---------------- sidebar ---------------- */}
          <aside className="card" style={{ padding: 14, position: 'sticky', top: 84 }}>
            <div className="panel-title" style={{ marginBottom: 10 }}>
              <h3 style={{ fontSize: 16 }}>🎬 {t('myProjects')}</h3>
              <button className="btn btn-primary btn-sm" onClick={() => { setNewDuration(60); setShowNew(true); }}>
                ＋ {t('newProject')}
              </button>
            </div>
            {activeGen && (
              <div className="small" style={{ marginBottom: 10, padding: '8px 10px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--gold-soft)' }}>
                <span className="status-dot pulse" style={{ color: 'var(--gold)', marginRight: 6 }} />
                Rendering session active — only one scene renders at a time on this machine.
              </div>
            )}
            <div className="proj-list">
              {!list.length && <div className="small muted" style={{ padding: 8 }}>No projects yet. Create your first video!</div>}
              {list.map((p) => (
                <div key={p.id} className={`proj-item ${p.id === projectId ? 'active' : ''}`} onClick={() => navigate(`/studio/${p.id}?tab=${tab}`)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && navigate(`/studio/${p.id}?tab=${tab}`)}>
                  {p.posterSceneId ? <img className="thumb" src={`/api/projects/${p.id}/scenes/${p.posterSceneId}/poster`} alt="" onError={(e) => (e.currentTarget.style.display = 'none')} /> : <span className="thumb" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>🎞️</span>}
                  <span className="meta">
                    <b>{p.title}</b>
                    <span>
                      {p.aspect} · {p.completed}/{p.sceneCount} scenes · {durLabel(p.totalDuration || p.durationTarget)}
                    </span>
                    <span style={{ display: 'block' }}>
                      {p.queue?.state === 'error' ? <span className="badge red">failed</span> : p.render === 'completed' ? <span className="badge green">rendered</span> : p.completed && p.completed === p.sceneCount ? <span className="badge blue">scenes ready</span> : p.sceneCount ? <span className="badge amber">{p.completed ? 'in progress' : p.queue?.state || 'draft'}</span> : <span className="badge gray">draft</span>}
                    </span>
                  </span>
                  <button className="btn btn-xs btn-danger" title="Delete project" onClick={(e) => { e.stopPropagation(); deleteProject(p); }}>
                    ×
                  </button>
                </div>
              ))}
            </div>
          </aside>

          {/* ---------------- main ---------------- */}
          <main style={{ minWidth: 0 }}>
            {!projectId && (
              <div className="empty" style={{ padding: '48px 22px' }}>
                <h2>🧞 Welcome to the Studio</h2>
                <p style={{ maxWidth: 520, margin: '0 auto 18px' }}>
                  Pick a project on the left, or start a new one. You&apos;ll describe your idea, let AI write the script and scenes, generate each scene sequentially with voiceover, then render and
                  download your MP4.
                </p>
                <button className="btn btn-primary btn-lg" onClick={() => { setNewDuration(60); setShowNew(true); }}>
                  ✨ {t('newProject')}
                </button>
              </div>
            )}

            {projectId && loading && !project && (
              <div className="empty"><span className="spinner" /> Loading project…</div>
            )}

            {project && (
              <>
                <div className="card" style={{ marginBottom: 16, padding: 16 }}>
                  <div className="row" style={{ alignItems: 'center' }}>
                    <div style={{ flex: '2 1 260px' }}>
                      <input
                        key={project.id + project.title}
                        className="input"
                        style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 700, padding: '8px 10px' }}
                        defaultValue={project.title}
                        onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== project.title && patchProject({ title: e.target.value.trim() }).catch((err) => toast(err.message, 'error'))}
                        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                        aria-label="Project title"
                      />
                    </div>
                    <div className="row tight" style={{ flex: '0 0 auto' }}>
                      <span className="badge">{project.style}</span>
                      <span className="badge blue">{project.aspect}</span>
                      <span className="badge gray">{project.fps} fps</span>
                      <span className="badge gray">target {durLabel(project.durationTarget)}</span>
                      <span className="badge green">{counts.completed}/{counts.scenes} scenes</span>
                      <button className="btn btn-sm btn-danger" onClick={() => deleteProject(project)}>× Delete</button>
                    </div>
                  </div>
                  <div className="timeline" style={{ marginTop: 10 }}>
                    {(project.scenes || []).map((s) => (
                      <div
                        key={s.id}
                        className={`tl-block ${s.status || 'pending'}`}
                        style={{ minWidth: Math.max(46, Math.round((s.duration || 6) * 7)) }}
                        title={`Scene ${s.index + 1}: ${s.title} — ${s.status}`}
                        onClick={() => setTab('scenes')}
                      >
                        {s.index + 1} · {s.status === 'completed' ? '✓' : s.status === 'generating' ? '⟳' : s.status === 'failed' ? '✕' : '·'}
                      </div>
                    ))}
                    {!project.scenes.length && <span className="small muted" style={{ padding: '6px 4px' }}>Scene timeline appears here after the script is generated.</span>}
                  </div>
                </div>

                <div className="tabs">
                  {[
                    ['script', '📝 Script', ''],
                    ['scenes', `🎞️ ${t('scenes')}`, counts.scenes || ''],
                    ['characters', `🧑‍🎤 ${t('characters')}`, counts.chars || ''],
                    ['voice', `🎙️ ${t('voice')}`, ''],
                    ['render', `🎬 ${t('finalRender')}`, ''],
                  ].map(([id, label, c]) => (
                    <button key={id} className={`tab ${tab === id ? 'active' : ''}`} onClick={() => setTab(id)}>
                      {label} {c !== '' ? <span className="count">{c}</span> : null}
                    </button>
                  ))}
                </div>

                {tab === 'script' && (
                  <ScriptTab
                    project={project}
                    queue={queue}
                    fresh={params.get('fresh') === '1'}
                    onPatched={(p) => { setData((d) => ({ ...d, project: p })); loadList(); }}
                    onRefresh={async () => { const r = await refresh(); loadList(); return r; }}
                    onGoTab={setTab}
                  />
                )}
                {tab === 'scenes' && (
                  <ScenesTab
                    project={project}
                    queue={queue}
                    limits={limits}
                    queueActive={queueActive}
                    onRefresh={async () => { const r = await refresh(); return r; }}
                    patchProject={patchProject}
                  />
                )}
                {tab === 'characters' && <CharactersTab project={project} onPatched={(p) => setData((d) => ({ ...d, project: p }))} />}
                {tab === 'voice' && (
                  <VoiceTab
                    project={project}
                    patchProject={patchProject}
                    onRefresh={async () => { const r = await refresh(); return r; }}
                  />
                )}
                {tab === 'render' && (
                  <RenderTab
                    project={project}
                    patchProject={patchProject}
                    onRefresh={refresh}
                    onGoTab={setTab}
                  />
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {showNew && <NewProjectModal initialDuration={newDuration} onClose={() => setShowNew(false)} onCreated={createProject} />}
    </div>
  );
}
