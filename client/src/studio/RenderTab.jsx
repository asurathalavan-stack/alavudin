import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api, fmtBytes } from '../api.js';
import { useApp } from '../main.jsx';

function fmtSec(sec) {
  const s = Math.round(Number(sec) || 0);
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${s % 60 ? (s % 60) + 's' : ''}`.trim();
}

export default function RenderTab({ project, patchProject, onRefresh, onGoTab }) {
  const { toast } = useApp();
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState('');
  const [opts, setOpts] = useState({ quality: 'source', grain: 'auto', ...(project.renderOptions || {}) });
  const wasRendering = useRef(false);
  const pid = project.id;
  const [pre, setPre] = useState(null);
  const [preBusy, setPreBusy] = useState(false);

  useEffect(() => {
    setOpts({ quality: 'source', grain: 'auto', ...(project.renderOptions || {}) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  const setRenderOption = async (patch) => {
    const next = { ...opts, ...patch };
    setOpts(next);
    try {
      await patchProject({ renderOptions: next });
    } catch (e) {
      toast('Could not save render options: ' + e.message, 'error');
    }
  };

  const fetchStatus = useCallback(async () => {
    try {
      const r = await api(`/api/projects/${pid}/render/status`);
      setInfo(r);
      const rendering = r.render?.status === 'rendering';
      if (wasRendering.current && !rendering) {
        wasRendering.current = false;
        if (r.render?.status === 'completed') {
          toast('🎉 Final video rendered — ready to play and download!', 'success', 5000);
        } else if (r.render?.status === 'failed') {
          toast('Render failed: ' + (r.render.error || 'unknown error'), 'error', 8000);
        } else if (r.render?.status === 'cancelled') {
          toast('Render cancelled.', 'info');
        }
        await onRefresh?.();
      }
      if (rendering) wasRendering.current = true;
    } catch (e) {
      // project may have been deleted
    }
  }, [pid, toast, onRefresh]);

  // Pre-flight verification (superpowers: verify with real evidence before rendering).
  async function runPre(silent) {
    setPreBusy(true);
    try {
      const r = await api(`/api/projects/${pid}/preflight`);
      setPre(r.preflight);
      if (!silent) {
        toast(
          r.preflight.ready ? `Pre-flight: ${r.preflight.passed}/${r.preflight.total} checks passed — ready to render.` : `${r.preflight.requiredFailed} required check(s) failing — fix them first.`,
          r.preflight.ready ? 'success' : 'error',
          5200
        );
      }
    } catch (e) {
      if (!silent) toast(e.message, 'error');
    } finally {
      setPreBusy(false);
    }
  }

  useEffect(() => {
    setInfo(null);
    wasRendering.current = false;
    runPre(true);
    fetchStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pid]);

  const rendering = info?.render?.status === 'rendering';
  useEffect(() => {
    if (!rendering) return;
    const iv = setInterval(fetchStatus, 900);
    return () => clearInterval(iv);
  }, [rendering, fetchStatus]);

  const startRender = async () => {
    setBusy('start');
    try {
      await api(`/api/projects/${pid}/render`, { method: 'POST', body: {} });
      wasRendering.current = true;
      await fetchStatus();
      toast('Final render started — clips are being concatenated, voiced, scored and encoded.', 'info', 4200);
    } catch (e) {
      toast('Cannot render: ' + e.message, 'error', 7000);
    } finally {
      setBusy('');
    }
  };

  const cancel = async () => {
    if (!window.confirm('Cancel the render in progress?')) return;
    setBusy('cancel');
    try {
      await api(`/api/projects/${pid}/render/cancel`, { method: 'POST', body: {} });
      toast('Cancelling render…', 'info');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy('');
    }
  };

  const scenes = project.scenes || [];
  const missing = scenes.filter((s) => s.status !== 'completed');
  const render = info?.render || project.render || { status: 'idle', progress: 0 };
  const history = info?.history || project.renderHistory || [];
  const pct = Math.round((render.progress || 0) * 100);
  const canRender = scenes.length > 0 && missing.length === 0 && !rendering;
  const entry = render.entry || (render.output ? history.find((h) => h.file === render.output) : null);
  const hasOutput = render.status === 'completed' && render.output;

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="card">
        <div className="panel-title">
          <div>
            <span className="eyebrow">Step 4</span>
            <h3>🎬 Final Render &amp; Export</h3>
          </div>
          <span className={`badge ${render.status === 'completed' ? 'green' : render.status === 'rendering' ? 'amber' : render.status === 'failed' ? 'red' : 'gray'}`}>
            {rendering && <span className="status-dot pulse" />} {render.status}
          </span>
        </div>

        <dl className="kv" style={{ marginBottom: 16 }}>
          <dt>Scenes</dt>
          <dd>
            {scenes.length - missing.length}/{scenes.length} completed {missing.length ? <span style={{ color: '#ff9b9b' }}>· {missing.length} not ready</span> : null}
          </dd>
          <dt>Video format</dt>
          <dd>
            {project.aspect} · {project.fps} fps · H.264 + AAC MP4 · {scenes[0]?.clip ? `${scenes[0].clip.width}×${scenes[0].clip.height}` : (project.aspect === '9:16' ? '720×1280' : project.aspect === '1:1' ? '960×960' : '1280×720')}
          </dd>
          <dt>Estimated duration</dt>
          <dd>{fmtSec(project.totalDuration || 0)} (sum of voiceover-fitted scenes)</dd>
          <dt>Voiceover</dt>
          <dd>
            {project.voice?.voice || 'en-US-AriaNeural'} · rate {project.voice?.rate > 0 ? '+' : ''}{project.voice?.rate || 0}% · pitch {project.voice?.pitch > 0 ? '+' : ''}{project.voice?.pitch || 0} Hz
          </dd>
          <dt>Subtitles</dt>
          <dd>{project.subtitles !== false ? 'Burned-in captions from word-timed voiceover' : 'Off'}</dd>
          <dt>Music</dt>
          <dd>
            {project.music?.source === 'none' ? 'None' : project.music?.source === 'media' ? `Uploaded file (${Math.round((project.music?.volume || 0) * 100)}%)` : `Procedural preset “${project.music?.preset || 'arabian'}” (${Math.round((project.music?.volume || 0) * 100)}%)`}
          </dd>
          <dt>Transition SFX</dt>
          <dd>{project.sfx ? 'Procedural shimmer chime at scene changes' : 'Off'}</dd>
          <dt>Audio master</dt>
          <dd>Two-pass loudnorm −14 LUFS / −1.2 dBTP · 4× oversampled limiter −1.6 dBFS</dd>
        </dl>

        <div className="row" style={{ marginBottom: 14 }}>
          <div className="field" style={{ flex: '1 1 200px' }}>
            <label>Quality</label>
            <select className="select" value={opts.quality || 'source'} onChange={(e) => setRenderOption({ quality: e.target.value })} disabled={rendering}>
              <option value="source">Source (fast, 720p-class clips)</option>
              <option value="1080p">Full HD 1080p (upscaled master)</option>
            </select>
            <span className="hint">1080p renders scene frames at 1920×1080 (or 1080×1920 / 1440×1440) and masters the final video at full HD.</span>
          </div>
          <div className="field" style={{ flex: '1 1 200px' }}>
            <label>Film grain</label>
            <select className="select" value={String(opts.grain ?? 'auto')} onChange={(e) => setRenderOption({ grain: e.target.value === 'auto' ? 'auto' : Number(e.target.value) })} disabled={rendering}>
              <option value="auto">Auto (per style)</option>
              <option value="0">Off (0)</option>
              <option value="2">Subtle (2)</option>
              <option value="4">Medium (4)</option>
              <option value="8">Heavy (8)</option>
            </select>
            <span className="hint">Auto adds fine grain to cinematic, ink, print, comic and 3D styles, and none to clean vector/pixel/UI styles.</span>
          </div>
          <div className="field" style={{ flex: '1 1 240px' }}>
            <label>Pre-visualise &amp; captions</label>
            <div className="row tight">
              <a className="btn btn-sm" href={`/api/projects/${pid}/storyboard/sheet`} target="_blank" rel="noreferrer" title="Contact sheet of every scene rendered live in the chosen style">🎞 Contact sheet</a>
              <a className="btn btn-sm" href={`/api/projects/${pid}/subtitles.srt`} download>⬇ SRT</a>
            </div>
            <span className="hint">The contact sheet renders one still per scene on demand (cached until your scenes or style change).</span>
          </div>
        </div>

        {!scenes.length && (
          <div className="test-result err" style={{ marginBottom: 14 }}>
            This project has no scenes yet. Go to <b>Script</b> to generate them.
            <button className="btn btn-sm" style={{ marginLeft: 10 }} onClick={() => onGoTab('script')}>Open Script</button>
          </div>
        )}
        {scenes.length > 0 && missing.length > 0 && (
          <div className="test-result err" style={{ marginBottom: 14 }}>
            {missing.length} scene(s) are not completed yet (first: scene {missing[0].index + 1} — {missing[0].status}). Finish or retry them before rendering the final cut.
            <button className="btn btn-sm" style={{ marginLeft: 10 }} onClick={() => onGoTab('scenes')}>Open Scenes</button>
          </div>
        )}

        {rendering && (
          <div style={{ marginBottom: 14 }}>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
              <span className="small">{info.render.message || 'Rendering…'}</span>
              <b className="gold">{pct}%</b>
            </div>
            <div className="progress" style={{ height: 12 }}>
              <i style={{ width: `${Math.max(2, pct)}%` }} />
            </div>
            <div className="small muted" style={{ marginTop: 6 }}>
              Mixing voiceover + music, generating subtitles and encoding H.264 — you can leave this tab open; rendering continues on the server.
            </div>
          </div>
        )}

        {render.status === 'failed' && render.error && (
          <div className="test-result err" style={{ marginBottom: 14 }}>⚠️ Last render failed: {render.error}</div>
        )}

        {pre && (
          <div style={{ marginBottom: 14 }}>
            <div className="divider" />
            <div className="row tight" style={{ marginBottom: 8 }}>
              <span className="eyebrow" style={{ margin: 0 }}>Pre-flight check</span>
              <span className={`badge ${pre.ready ? 'green' : pre.requiredFailed ? 'red' : 'amber'}`}>{pre.ready ? 'ready' : `${pre.requiredFailed} required failing`}</span>
              <span className="small muted">{pre.passed}/{pre.total} checks passed</span>
              <button className="btn btn-xs" style={{ marginLeft: 'auto' }} onClick={() => runPre(false)} disabled={preBusy}>
                {preBusy ? <span className="spinner" /> : '↻'} Re-run
              </button>
            </div>
            <div className="grid two" style={{ gap: 6 }}>
              {pre.checks.map((c) => (
                <div key={c.id} className="small" style={{ display: 'flex', gap: 8, alignItems: 'flex-start', background: 'var(--surface-3)', borderRadius: 8, padding: '7px 10px' }}>
                  <span style={{ color: c.ok ? '#6ee7b7' : c.severity === 'required' ? '#ff9b9b' : '#ffd166', fontWeight: 800 }}>{c.ok ? '✓' : c.severity === 'required' ? '✗' : '!'}</span>
                  <span>
                    <b>{c.label}</b>
                    <span style={{ display: 'block', color: 'var(--muted)' }}>{c.detail}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="row tight">
          {!rendering ? (
            <button className="btn btn-primary btn-lg" onClick={startRender} disabled={!canRender || busy === 'start'}>
              {busy === 'start' ? <span className="spinner" /> : '🎬'} {render.status === 'completed' ? 'Re-render Final Video' : 'Render Final Video'}
            </button>
          ) : (
            <button className="btn btn-danger" onClick={cancel} disabled={busy === 'cancel'}>
              ⏹ Cancel render
            </button>
          )}
          {hasOutput && (
            <>
              <a className="btn btn-lg" href={`/api/projects/${pid}/download`} download>
                ⬇ Download MP4
              </a>
              <span className="small muted">
                {entry ? `${fmtSec(entry.duration)} · ${fmtBytes(entry.size)} · ` : ''}ready {new Date(render.renderedAt || Date.now()).toLocaleString()}
              </span>
            </>
          )}
        </div>
      </div>

      {hasOutput && (
        <div className="card">
          <div className="panel-title">
            <h3>▶ Preview Final Video</h3>
            <a className="btn btn-primary btn-sm" href={`/api/projects/${pid}/download`} download>⬇ Download MP4</a>
          </div>
          <video key={render.output + (render.renderedAt || '')} className="player" controls preload="metadata" src={`/api/projects/${pid}/render/video?v=${encodeURIComponent(render.renderedAt || '')}`} />
        </div>
      )}

      {history.length > 0 && (
        <div className="card">
          <div className="panel-title">
            <h3>🕘 Render History</h3>
            <span className="badge gray">{history.length} saved</span>
          </div>
          <div className="grid" style={{ gap: 8 }}>
            {history.map((h) => (
              <div key={h.id} className="char-card" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: '10px 12px' }}>
                <span>🎞️</span>
                <div style={{ flex: 1, minWidth: 180 }}>
                  <b className="small">{h.aspect} · {fmtSec(h.duration)} · {fmtBytes(h.size)}</b>
                  <div className="small muted">{new Date(h.createdAt).toLocaleString()} · {h.scenes} scenes · {h.file}{h.quality ? ` · ${h.quality === '1080p' ? '1080p' : 'source'} · grain ${h.grain ?? 'auto'}${h.sfx ? ' · SFX' : ''}` : ''}{h.loudness?.lufs != null ? ` · ${h.loudness.lufs} LUFS` : ''}</div>
                </div>
                {h.file === render.output ? <span className="badge green">current</span> : null}
                <a className="btn btn-xs" href={`/api/projects/${pid}/render/video?file=${encodeURIComponent(h.file)}`} target="_blank" rel="noreferrer">▶ Play</a>
                <a className="btn btn-xs btn-primary" href={`/api/projects/${pid}/download?file=${encodeURIComponent(h.file)}`} download>⬇ Download</a>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
