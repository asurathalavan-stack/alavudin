import React, { useRef, useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../main.jsx';

const STATUS = {
  pending: ['gray', 'Pending', '·'],
  generating: ['amber', 'Generating', '⟳'],
  completed: ['green', 'Completed', '✓'],
  failed: ['red', 'Failed', '✕'],
};

function fmtDur(sec) {
  const s = Number(sec) || 0;
  return s >= 60 ? `${Math.floor(s / 60)}m ${Math.round(s % 60)}s` : `${s.toFixed(1)}s`;
}

export default function ScenesTab({ project, queue, queueActive, onRefresh, patchProject }) {
  const { toast } = useApp();
  const [busy, setBusy] = useState('');
  const [editId, setEditId] = useState(null);
  const [draft, setDraft] = useState({});
  const [preview, setPreview] = useState(null);
  const [board, setBoard] = useState(null);
  const [boardBusy, setBoardBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newScene, setNewScene] = useState({ title: '', narration: '', visualPrompt: '', subject: 'spark', characters: '' });
  const pollRef = useRef(null);

  const scenes = project.scenes || [];
  const counts = {
    total: scenes.length,
    pending: scenes.filter((s) => s.status === 'pending').length,
    generating: scenes.filter((s) => s.status === 'generating').length,
    completed: scenes.filter((s) => s.status === 'completed').length,
    failed: scenes.filter((s) => s.status === 'failed').length,
  };
  const prog = queue?.progress;
  const currentId = queue?.currentSceneId || prog?.sceneId || null;

  const run = async (label, fn) => {
    if (busy) return;
    setBusy(label);
    try {
      await fn();
      await onRefresh();
    } catch (e) {
      toast(e.message || String(e), 'error', 7000);
    } finally {
      setBusy('');
    }
  };

  const startQueue = () => run('start', () => api(`/api/projects/${project.id}/generate`, { method: 'POST' }));
  const pause = () => run('pause', () => api(`/api/projects/${project.id}/pause`, { method: 'POST' }));
  const resume = () => run('resume', () => api(`/api/projects/${project.id}/resume`, { method: 'POST' }));
  const stop = () => {
    if (!window.confirm('Stop scene generation? The scene currently rendering will be cancelled and left Pending; completed scenes are kept.')) return;
    return run('stop', () => api(`/api/projects/${project.id}/stop`, { method: 'POST' }));
  };

  const regenerate = (s) => run('regen:' + s.id, () => api(`/api/projects/${project.id}/scenes/${s.id}/regenerate`, { method: 'POST' }));
  const voiceOnly = (s) => run('voice:' + s.id, () => api(`/api/projects/${project.id}/scenes/${s.id}/voice`, { method: 'POST' }));
  const remove = (s) => {
    if (!window.confirm(`Delete scene ${s.index + 1} “${s.title}” and its generated clip/audio?`)) return;
    return run('del:' + s.id, async () => {
      await api(`/api/projects/${project.id}/scenes/${s.id}`, { method: 'DELETE' });
      toast('Scene deleted.', 'success', 2000);
    });
  };

  const move = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= scenes.length) return;
    const order = scenes.map((s) => s.id);
    [order[i], order[j]] = [order[j], order[i]];
    return run('move', async () => {
      await api(`/api/projects/${project.id}/scenes/reorder`, { method: 'POST', body: { order } });
    });
  };

  const beginEdit = (s) => {
    setEditId(s.id);
    setDraft({
      title: s.title || '',
      narration: s.narration || '',
      visualPrompt: s.visualPrompt || '',
      subject: s.subject || 'spark',
      camera: s.camera || '',
      mood: s.mood || '',
      characters: (s.characters || []).join(', '),
    });
  };

  const saveEdit = (s) =>
    run('save:' + s.id, async () => {
      const body = {
        ...draft,
        characters: String(draft.characters || '')
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean)
          .slice(0, 4),
      };
      const r = await api(`/api/projects/${project.id}/scenes/${s.id}`, { method: 'PATCH', body });
      setEditId(null);
      toast(r.scene.status === 'pending' ? 'Scene saved — edits invalidated its old clip, regenerate when ready.' : 'Scene saved.', 'success', 3200);
    });

  const addScene = () =>
    run('add', async () => {
      const body = {
        title: newScene.title || `Scene ${scenes.length + 1}`,
        narration: newScene.narration,
        visualPrompt: newScene.visualPrompt,
        subject: newScene.subject || 'spark',
        characters: newScene.characters.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 4),
      };
      await api(`/api/projects/${project.id}/scenes`, { method: 'POST', body });
      setAdding(false);
      setNewScene({ title: '', narration: '', visualPrompt: '', subject: 'spark', characters: '' });
      toast('Scene added at the end.', 'success', 2200);
    });

  const openBoard = async (refresh = false) => {
    if (boardBusy) return;
    setBoardBusy(true);
    try {
      const r = await api(`/api/projects/${project.id}/storyboard${refresh ? '?refresh=1' : ''}`);
      setBoard(r.storyboard);
    } catch (e) {
      toast('Storyboard failed: ' + (e.message || e), 'error', 7000);
    } finally {
      setBoardBusy(false);
    }
  };

  const pct = prog ? Math.round((prog.pct || 0) * 100) : 0;
  const showBar = queueActive || counts.total > 0;
  const canStart = !queueActive && (counts.pending > 0 || counts.failed > 0);

  return (
    <div>
      {showBar && (
        <div className="queue-bar">
          {queueActive ? (
            <>
              <span className="status-dot pulse" style={{ color: queue.paused ? '#ffd166' : 'var(--gold)' }} />
              <span className="qmsg">{queue.message || (queue.paused ? 'Paused' : 'Generating…')}</span>
              {queue.paused ? (
                <button className="btn btn-primary btn-sm" onClick={resume} disabled={Boolean(busy)}>▶ Resume</button>
              ) : (
                <button className="btn btn-sm" onClick={pause} disabled={Boolean(busy)}>⏸ Pause after current scene</button>
              )}
              <button className="btn btn-sm btn-danger" onClick={stop} disabled={Boolean(busy)}>⏹ Stop</button>
              {prog && (
                <>
                  <div className="progress" style={{ width: 160 }}>
                    <i style={{ width: `${pct}%` }} />
                  </div>
                  <span className="small muted">{prog.phase === 'voice' ? '🎙️ voiceover' : `${pct}%${prog.total ? ` · frame ${prog.frame}/${prog.total}` : ''}`}</span>
                </>
              )}
            </>
          ) : (
            <>
              <span className="badge blue">{counts.completed}/{counts.total} completed</span>
              {counts.pending > 0 && <span className="small muted">{counts.pending} pending</span>}
              {counts.failed > 0 && <span className="small" style={{ color: '#ff9b9b' }}>{counts.failed} failed</span>}
              <button className="btn btn-primary btn-sm" onClick={startQueue} disabled={!canStart || Boolean(busy)}>
                {busy === 'start' ? <span className="spinner" /> : counts.pending === 0 && counts.failed > 0 ? '↻ Retry failed scenes' : '▶ Generate pending scenes'}
              </button>
              {counts.pending === 0 && counts.failed === 0 && counts.total > 0 && <span className="small" style={{ color: '#6ee7b7' }}>✓ All scenes generated — go to Final Render</span>}
              {queue?.message && !queueActive && <span className="small muted">{queue.message}</span>}
            </>
          )}
          <button className="btn btn-sm" onClick={() => openBoard(false)} disabled={boardBusy || !scenes.length} title="Render a live storyboard grid of every scene in the chosen style">
            {boardBusy ? <span className="spinner" /> : '🎞'} Storyboard
          </button>
          <button className="btn btn-sm" style={{ marginLeft: 'auto' }} onClick={() => setAdding((v) => !v)} disabled={queueActive && counts.generating > 0}>
            ＋ Add scene
          </button>
        </div>
      )}

      {!scenes.length && (
        <div className="empty">
          <h3>No scenes yet</h3>
          <p>Generate a script first — the AI will break your idea into sequential scenes with narration and visual prompts.</p>
          <button className="btn btn-primary" onClick={() => patchProject && toast('Open the Script tab and press Generate Script.', 'info', 2500)}>
            Go to the Script tab to write your scenes
          </button>
        </div>
      )}

      {adding && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="panel-title">
            <h3>＋ Add a Scene</h3>
            <button className="btn btn-sm" onClick={() => setAdding(false)}>Cancel</button>
          </div>
          <div className="row">
            <div className="field" style={{ flex: '1 1 220px' }}>
              <label>Title</label>
              <input className="input" value={newScene.title} onChange={(e) => setNewScene((n) => ({ ...n, title: e.target.value }))} placeholder="Scene title" />
            </div>
            <div className="field" style={{ flex: '0 1 140px' }}>
              <label>Subject</label>
              <select className="select" value={newScene.subject} onChange={(e) => setNewScene((n) => ({ ...n, subject: e.target.value }))}>
                {['spark', 'rocket', 'robot', 'planet', 'product', 'clapper', 'book', 'palette', 'leaf', 'city', 'chart', 'gamepad', 'chip', 'atom', 'mic', 'trophy', 'character', 'landscape', 'nature', 'abstract'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="field" style={{ flex: '1 1 200px' }}>
              <label>Characters (comma separated)</label>
              <input className="input" value={newScene.characters} onChange={(e) => setNewScene((n) => ({ ...n, characters: e.target.value }))} placeholder="Amina, Karim" />
            </div>
          </div>
          <div className="field">
            <label>Narration</label>
            <textarea className="textarea" rows={2} value={newScene.narration} onChange={(e) => setNewScene((n) => ({ ...n, narration: e.target.value }))} placeholder="What the narrator says in this scene…" />
          </div>
          <div className="field">
            <label>Visual Prompt</label>
            <input className="input" value={newScene.visualPrompt} onChange={(e) => setNewScene((n) => ({ ...n, visualPrompt: e.target.value }))} placeholder="What the scene shows…" />
          </div>
          <button className="btn btn-primary" onClick={addScene} disabled={Boolean(busy)}>Add Scene</button>
        </div>
      )}

      <div className="grid" style={{ gap: 12 }}>
        {scenes.map((s, i) => {
          const st = STATUS[s.status] || STATUS.pending;
          const isGen = s.status === 'generating';
          const isCurrent = isGen && currentId === s.id;
          const editing = editId === s.id;
          const charNames = new Set((project.characters || []).map((c) => c.name.toLowerCase()));
          return (
            <div key={s.id} className={`scene-card ${s.status}`}>
              {/* media */}
              <div className="scene-media">
                {s.clip?.poster ? (
                  <img src={`/api/projects/${project.id}/scenes/${s.id}/poster?v=${encodeURIComponent(s.clip.renderedAt || '')}`} alt={`Scene ${i + 1} poster`} loading="lazy" />
                ) : (
                  <div style={{ textAlign: 'center', color: 'var(--muted)', padding: 12 }}>
                    <div style={{ fontSize: 30 }}>{isGen ? <span className="spinner" style={{ width: 28, height: 28, borderWidth: 3 }} /> : st[2]}</div>
                    <div className="small" style={{ marginTop: 6 }}>{isGen ? 'Rendering…' : s.status === 'failed' ? 'Failed' : 'Not generated'}</div>
                  </div>
                )}
                <span className="num">SCENE {i + 1}</span>
                {s.duration ? <span className="dur">{fmtDur(s.duration)}</span> : null}
                {s.status === 'completed' && s.clip?.file && (
                  <button
                    className="btn btn-xs"
                    style={{ position: 'absolute', right: 8, top: 8, zIndex: 3, background: 'rgba(3,8,22,0.8)' }}
                    onClick={() => setPreview(s)}
                    title="Play generated clip"
                  >
                    ▶ Play
                  </button>
                )}
                {isGen && (
                  <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 5, background: 'rgba(0,0,0,0.45)', zIndex: 3 }}>
                    <div style={{ height: '100%', width: `${isCurrent && prog ? Math.round(prog.pct * 100) : 5}%`, background: 'var(--gold-grad)', transition: 'width 0.4s' }} />
                  </div>
                )}
              </div>

              {/* body */}
              <div className="scene-body">
                <div className="scene-head">
                  <h4>{s.title || `Scene ${i + 1}`}</h4>
                  <span className={`badge ${st[0] === 'gray' ? 'gray' : st[0]}`}>
                    {isGen && <span className="status-dot pulse" />} {st[1]}
                  </span>
                  {s.clip?.engine ? <span className="badge blue" title="Renderer used">{s.clip.engine}</span> : null}
                  {s.audio?.engine ? <span className="badge gray" title="TTS engine">🎙 {s.audio.engine}</span> : null}
                  {s.clip?.fps ? <span className="badge gray">{s.clip.fps} fps</span> : null}
                  <span className="small muted" style={{ marginLeft: 'auto' }}>starts {fmtDur(s.start || 0)}</span>
                </div>

                {isCurrent && prog && (
                  <div className="scene-gen-bar">
                    <span>{prog.phase === 'voice' ? '🎙️ Generating voiceover…' : `🎬 Rendering frame ${prog.frame}/${prog.total}`}</span>
                    <div className="progress"><i style={{ width: `${pct}%` }} /></div>
                    <span>{pct}%</span>
                  </div>
                )}
                {isGen && !isCurrent && (
                  <div className="scene-gen-bar">
                    <span className="spinner" /> Starting scene {i + 1}… (one scene renders at a time)
                  </div>
                )}
                {s.status === 'failed' && s.error && (
                  <div className="test-result err" style={{ margin: 0, padding: '8px 10px' }}>⚠️ {s.error}</div>
                )}

                {!editing ? (
                  <>
                    {s.narration ? <div style={{ fontSize: 14 }}><span className="muted small">Narration: </span>{s.narration}</div> : <div className="small muted">No narration yet.</div>}
                    {s.visualPrompt ? <div className="small muted"><b>Visual:</b> {s.visualPrompt}</div> : null}
                    <div className="row tight small muted">
                      {s.subject ? <span className="badge gray">subject: {s.subject}</span> : null}
                      {s.camera ? <span className="badge gray">camera: {s.camera}</span> : null}
                      {s.mood ? <span className="badge gray">mood: {s.mood}</span> : null}
                      {(s.characters || []).map((n) => (
                        <span key={n} className={`badge ${charNames.has(String(n).toLowerCase()) ? '' : 'amber'}`} title={charNames.has(String(n).toLowerCase()) ? 'In character library (continuity active)' : 'No matching character sheet — add one in Characters tab'}>
                          {charNames.has(String(n).toLowerCase()) ? '🧑‍🎤' : '⚠'} {n}
                        </span>
                      ))}
                      {s.audio?.duration ? <span className="badge gray">🎙 {fmtDur(s.audio.duration)} audio</span> : null}
                    </div>
                  </>
                ) : (
                  <div className="scene-edit">
                    <div className="row">
                      <div className="field" style={{ flex: '1 1 220px' }}>
                        <label>Title</label>
                        <input className="input" value={draft.title} onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} />
                      </div>
                      <div className="field" style={{ flex: '0 1 130px' }}>
                        <label>Subject</label>
                        <select className="select" value={draft.subject} onChange={(e) => setDraft((d) => ({ ...d, subject: e.target.value }))}>
                          {['spark', 'rocket', 'robot', 'planet', 'product', 'clapper', 'book', 'palette', 'leaf', 'city', 'chart', 'gamepad', 'chip', 'atom', 'mic', 'trophy', 'character', 'landscape', 'nature', 'abstract'].map((x) => (
                            <option key={x} value={x}>{x}</option>
                          ))}
                        </select>
                      </div>
                      <div className="field" style={{ flex: '0 1 130px' }}>
                        <label>Camera</label>
                        <input className="input" value={draft.camera} onChange={(e) => setDraft((d) => ({ ...d, camera: e.target.value }))} />
                      </div>
                      <div className="field" style={{ flex: '0 1 110px' }}>
                        <label>Mood</label>
                        <input className="input" value={draft.mood} onChange={(e) => setDraft((d) => ({ ...d, mood: e.target.value }))} />
                      </div>
                    </div>
                    <div className="field">
                      <label>Narration</label>
                      <textarea className="textarea" rows={3} value={draft.narration} onChange={(e) => setDraft((d) => ({ ...d, narration: e.target.value }))} />
                    </div>
                    <div className="field">
                      <label>Visual Prompt</label>
                      <textarea className="textarea" rows={2} value={draft.visualPrompt} onChange={(e) => setDraft((d) => ({ ...d, visualPrompt: e.target.value }))} />
                    </div>
                    <div className="field">
                      <label>Characters on screen (comma separated names from Characters tab)</label>
                      <input className="input" value={draft.characters} onChange={(e) => setDraft((d) => ({ ...d, characters: e.target.value }))} placeholder="Amina, Karim" />
                    </div>
                    <div className="row tight">
                      <button className="btn btn-primary btn-sm" onClick={() => saveEdit(s)} disabled={Boolean(busy)}>{busy === 'save:' + s.id ? <span className="spinner" /> : '💾'} Save changes</button>
                      <button className="btn btn-sm" onClick={() => setEditId(null)} disabled={Boolean(busy)}>Cancel</button>
                      <span className="small muted">Changing narration or visuals invalidates this scene&apos;s old clip so it regenerates honestly.</span>
                    </div>
                  </div>
                )}

                <div className="scene-actions">
                  {s.status !== 'generating' && !editing && (
                    <>
                      {s.status === 'completed' && <button className="btn btn-xs" onClick={() => beginEdit(s)}>✏️ Edit</button>}
                      {s.status !== 'completed' && <button className="btn btn-xs" onClick={() => beginEdit(s)}>✏️ Edit</button>}
                      <button className="btn btn-xs btn-primary" onClick={() => regenerate(s)} disabled={Boolean(busy) || queueActive}>
                        {s.status === 'completed' ? '↻ Regenerate' : s.status === 'failed' ? '↻ Retry' : '▶ Generate'}
                      </button>
                      {s.narration?.trim() ? (
                        <button className="btn btn-xs" onClick={() => voiceOnly(s)} disabled={Boolean(busy) || queueActive} title="Regenerate the voiceover audio only">🎙 Voice only</button>
                      ) : null}
                      <button className="btn btn-xs" onClick={() => move(i, -1)} disabled={i === 0 || Boolean(busy) || queueActive} title="Move up">↑</button>
                      <button className="btn btn-xs" onClick={() => move(i, 1)} disabled={i === scenes.length - 1 || Boolean(busy) || queueActive} title="Move down">↓</button>
                      <button className="btn btn-xs btn-danger" onClick={() => remove(s)} disabled={Boolean(busy) || queueActive}>× Delete</button>
                      {s.clip?.renderedAt && <span className="small muted" style={{ marginLeft: 'auto' }}>rendered {new Date(s.clip.renderedAt).toLocaleTimeString()} · {(s.clip.renderMs / 1000).toFixed(1)}s</span>}
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {board && (
        <div className="modal-back" onClick={(e) => e.target === e.currentTarget && setBoard(null)}>
          <div className="modal" style={{ width: 'min(1100px, 96vw)', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="panel-title">
              <div>
                <span className="eyebrow">Pre-visualisation</span>
                <h3>🎞 Storyboard — {board.scenes.length} scenes · {board.aspect}</h3>
              </div>
              <button className="icon-btn" onClick={() => setBoard(null)} aria-label="Close">✕</button>
            </div>
            <div className="row tight" style={{ marginBottom: 12 }}>
              <a className="btn btn-sm btn-primary" href={`${board.sheet}&t=${Date.now()}`} target="_blank" rel="noreferrer">🖼 Open contact sheet</a>
              <button className="btn btn-sm" onClick={() => openBoard(true)} disabled={boardBusy}>{boardBusy ? <span className="spinner" /> : '↻'} Re-render storyboard</button>
              <span className="small muted" style={{ marginLeft: 'auto' }}>cached {new Date(board.generatedAt).toLocaleString()}</span>
            </div>
            <div className="grid" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${board.aspect === '9:16' ? 190 : 280}px, 1fr))`, gap: 12 }}>
              {board.scenes.map((s) => (
                <div key={s.id} className="card" style={{ padding: 0, overflow: 'hidden' }}>
                  <img src={s.url} alt={`Storyboard ${s.index + 1}: ${s.title}`} style={{ width: '100%', display: 'block', aspectRatio: board.aspect === '9:16' ? '9 / 16' : board.aspect === '1:1' ? '1 / 1' : '16 / 9', objectFit: 'cover', background: '#0b0f1a' }} />
                  <div style={{ padding: '8px 10px' }}>
                    <b className="small">SCENE {s.index + 1}</b>
                    <div className="small muted">{s.title}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="small muted" style={{ marginTop: 10 }}>
              Every storyboard frame is rendered live by the project&apos;s current visual style — no AI images are generated, and frames are reused for the contact sheet.
            </div>
          </div>
        </div>
      )}

      {preview && (
        <div className="modal-back" onClick={(e) => e.target === e.currentTarget && setPreview(null)}>
          <div className="modal" style={{ width: 'min(880px, 96vw)' }}>
            <div className="panel-title">
              <h3>▶ Scene {preview.index + 1} — {preview.title}</h3>
              <button className="icon-btn" onClick={() => setPreview(null)} aria-label="Close">✕</button>
            </div>
            <video key={preview.id} className="player" controls autoPlay src={`/api/projects/${project.id}/scenes/${preview.id}/clip?v=${encodeURIComponent(preview.clip?.renderedAt || '')}`} />
            <div className="row tight" style={{ marginTop: 12 }}>
              {preview.audio?.file && <audio controls src={`/api/projects/${project.id}/scenes/${preview.id}/audio`} style={{ flex: 1, maxWidth: 360 }} />}
              <a className="btn btn-sm" href={`/api/projects/${project.id}/scenes/${preview.id}/clip`} download={`scene-${preview.index + 1}.mp4`}>⬇ Download clip</a>
              <span className="small muted">{preview.clip?.width}×{preview.clip?.height} · {fmtDur(preview.clip?.duration || preview.duration)} · engine {preview.clip?.engine}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
