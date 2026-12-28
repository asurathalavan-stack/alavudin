import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../main.jsx';

export default function VoiceTab({ project, patchProject, onRefresh }) {
  const { toast } = useApp();
  const [voices, setVoices] = useState([]);
  const [voice, setVoice] = useState(project.voice?.voice || 'en-US-AriaNeural');
  const [rate, setRate] = useState(Number(project.voice?.rate) || 0);
  const [pitch, setPitch] = useState(Number(project.voice?.pitch) || 0);
  const [subtitles, setSubtitles] = useState(project.subtitles !== false);
  const [music, setMusic] = useState({ source: 'preset', preset: 'arabian', mediaId: null, volume: 0.16, ...(project.music || {}) });
  const [sfx, setSfx] = useState(Boolean(project.sfx));
  const [presets, setPresets] = useState([{ id: 'arabian', name: 'Arabian Nights Pad', description: 'Warm D-minor drone with shimmer - matches the flagship midnight palette.' }]);
  const [readability, setReadability] = useState(null);
  const [checking, setChecking] = useState(false);
  const [media, setMedia] = useState([]);
  const [previewText, setPreviewText] = useState((project.scenes || []).find((s) => s.narration)?.narration?.slice(0, 280) || 'A bright idea comes to life, one scene at a time.');
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewMeta, setPreviewMeta] = useState(null);
  const [busy, setBusy] = useState('');
  const [dirty, setDirty] = useState(false);
  const audioRef = useRef(null);

  const loadReadability = async () => {
    if (!(project.scenes || []).length) {
      setReadability(null);
      return;
    }
    setChecking(true);
    try {
      const r = await api(`/api/projects/${project.id}/readability`);
      setReadability(r.readability || null);
    } catch {
      setReadability(null);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    api('/api/tts/voices')
      .then((r) => setVoices(r.voices || []))
      .catch(() => {});
    api('/api/system')
      .then((r) => {
        if (Array.isArray(r.musicPresets) && r.musicPresets.length) setPresets(r.musicPresets);
      })
      .catch(() => {});
    return () => audioRef.current?.pause();
  }, []);

  useEffect(() => {
    setVoice(project.voice?.voice || 'en-US-AriaNeural');
    setRate(Number(project.voice?.rate) || 0);
    setPitch(Number(project.voice?.pitch) || 0);
    setSubtitles(project.subtitles !== false);
    setMusic({ source: 'preset', preset: 'arabian', mediaId: null, volume: 0.16, ...(project.music || {}) });
    setSfx(Boolean(project.sfx));
    setDirty(false);
    loadReadability();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id, (project.scenes || []).length]);

  const loadMedia = async () => {
    try {
      const r = await api('/api/media');
      setMedia((r.media || []).filter((m) => m.kind === 'music' || m.kind === 'sfx'));
    } catch {}
  };
  useEffect(() => {
    loadMedia();
  }, []);

  const voiceOptions = useMemo(() => {
    const list = voices.length ? voices : [{ id: 'en-US-AriaNeural', label: 'Aria — English (US)', lang: 'en-US' }];
    return list;
  }, [voices]);

  const change = (patch, mPatch) => {
    setDirty(true);
    if (patch) {
      if ('voice' in patch) setVoice(patch.voice);
      if ('rate' in patch) setRate(patch.rate);
      if ('pitch' in patch) setPitch(patch.pitch);
      if ('subtitles' in patch) setSubtitles(patch.subtitles);
      if ('sfx' in patch) setSfx(patch.sfx);
    }
    if (mPatch) setMusic((m) => ({ ...m, ...mPatch }));
  };

  const save = async () => {
    setBusy('save');
    try {
      await patchProject({
        voice: { voice, rate: Number(rate) || 0, pitch: Number(pitch) || 0 },
        subtitles,
        sfx,
        music: { ...music, volume: Number(music.volume) || 0 },
      });
      setDirty(false);
      toast('Voice, subtitle, SFX and music settings saved.', 'success');
      loadReadability();
    } catch (e) {
      toast('Save failed: ' + e.message, 'error');
    } finally {
      setBusy('');
    }
  };

  const preview = async () => {
    if (!previewText.trim()) return toast('Preview text is empty.', 'error');
    setBusy('preview');
    setPreviewUrl(null);
    try {
      const r = await api('/api/tts/preview', { method: 'POST', body: { text: previewText, voice, rate: Number(rate) || 0, pitch: Number(pitch) || 0 } });
      setPreviewUrl(r.url);
      setPreviewMeta({ engine: r.engine, duration: r.duration });
      setTimeout(() => audioRef.current?.play().catch(() => {}), 120);
    } catch (e) {
      toast('Voice preview failed: ' + e.message, 'error', 6000);
    } finally {
      setBusy('');
    }
  };

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 64 * 1024 * 1024) return toast('Audio file too large (max 64 MB).', 'error');
    setBusy('upload');
    try {
      const r = await api(`/api/media/upload?name=${encodeURIComponent(file.name)}&kind=music`, {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'application/octet-stream' },
        body: file,
      });
      await loadMedia();
      setMusic((m) => ({ ...m, source: 'media', mediaId: r.id }));
      setDirty(true);
      toast(`Uploaded “${r.name}” and selected it as the music bed.`, 'success');
    } catch (err) {
      toast('Upload failed: ' + err.message, 'error');
    } finally {
      setBusy('');
    }
  };

  const deleteMedia = async (id) => {
    if (!window.confirm('Delete this uploaded audio from the library?')) return;
    try {
      await api(`/api/media/${id}`, { method: 'DELETE' });
      if (music.mediaId === id) change(null, { mediaId: null, source: 'preset' });
      loadMedia();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const selectedMedia = media.find((m) => m.id === music.mediaId);
  const langs = [...new Set(voiceOptions.map((v) => v.lang || v.id.split('-').slice(0, 2).join('-')))];

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="card">
        <div className="panel-title">
          <div>
            <span className="eyebrow">Voiceover</span>
            <h3>🎙️ Narrator Voice</h3>
          </div>
          <button className="btn btn-primary" onClick={save} disabled={busy === 'save' || !dirty}>
            {busy === 'save' ? <span className="spinner" /> : '💾'} Save audio settings{dirty ? ' *' : ''}
          </button>
        </div>
        <div className="row">
          <div className="field" style={{ flex: '2 1 320px' }}>
            <label>Voice ({voiceOptions.length} available)</label>
            <select className="select" value={voice} onChange={(e) => change({ voice: e.target.value })}>
              {voiceOptions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label || v.id}
                </option>
              ))}
            </select>
            <span className="hint">Voices come from your system + Microsoft Edge neural voices via edge-tts. Tamil, Hindi, Arabic, English and dozens more are included.</span>
          </div>
          <div className="field" style={{ flex: '1 1 240px' }}>
            <label>Speaking rate: {rate > 0 ? '+' : ''}{rate}%</label>
            <input type="range" min={-50} max={80} step={5} value={rate} onChange={(e) => change({ rate: Number(e.target.value) })} style={{ width: '100%', accentColor: 'var(--gold)' }} />
            <div className="row tight small muted">
              <span>Slower</span>
              <span style={{ marginLeft: 'auto' }}>Normal</span>
              <span style={{ marginLeft: 'auto' }}>Faster</span>
            </div>
          </div>
          <div className="field" style={{ flex: '1 1 220px' }}>
            <label>Pitch: {pitch > 0 ? '+' : ''}{pitch} Hz</label>
            <input type="range" min={-40} max={40} step={5} value={pitch} onChange={(e) => change({ pitch: Number(e.target.value) })} style={{ width: '100%', accentColor: 'var(--gold)' }} />
            <div className="row tight small muted">
              <span>Deeper</span>
              <span style={{ marginLeft: 'auto' }}>Natural</span>
              <span style={{ marginLeft: 'auto' }}>Brighter</span>
            </div>
            <span className="hint">Edge neural voices support pitch shifting (Hz). Regenerate scene voiceovers after changing voice, rate or pitch.</span>
          </div>
        </div>

        <div className="field">
          <label>Preview text</label>
          <textarea className="textarea" rows={2} value={previewText} onChange={(e) => setPreviewText(e.target.value)} maxLength={600} />
          <div className="row tight" style={{ marginTop: 4 }}>
            <button className="btn btn-primary btn-sm" onClick={preview} disabled={busy === 'preview'}>
              {busy === 'preview' ? <span className="spinner" /> : '🔊'} Preview voice
            </button>
            {previewMeta && <span className="small muted">engine: {previewMeta.engine} · {Number(previewMeta.duration || 0).toFixed(1)}s</span>}
          </div>
          {previewUrl && <audio ref={audioRef} controls src={previewUrl} style={{ marginTop: 10, width: '100%', maxWidth: 460 }} />}
        </div>
        <div className="small muted">
          When a scene renders, its narration is synthesized first and the scene duration is fitted to the voiceover, so speech and visuals stay in sync. Per-scene audio can be regenerated from the Scenes tab.
        </div>
      </div>

      <div className="card">
        <div className="panel-title">
          <h3>💬 Subtitles</h3>
          <span className={`badge ${subtitles ? 'green' : 'gray'}`}>{subtitles ? 'On' : 'Off'}</span>
        </div>
        <label className="row" style={{ alignItems: 'center', gap: 10, cursor: 'pointer', flexWrap: 'nowrap' }}>
          <input type="checkbox" checked={subtitles} onChange={(e) => change({ subtitles: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--gold)', flex: '0 0 auto' }} />
          <span>
            Burn word-timed subtitles into the final MP4
            <span className="small muted" style={{ display: 'block' }}>The .srt timing comes straight from the synthesized voiceover (word boundaries from edge-tts). Styled with the Segoe UI outline captions, bottom-centred, sized per aspect ratio.</span>
          </span>
        </label>
        <div className="row tight" style={{ marginTop: 10, alignItems: 'center' }}>
          <a className="btn btn-sm" href={`/api/projects/${project.id}/subtitles.srt`} download>⬇ Download SRT</a>
          <button className="btn btn-sm" onClick={loadReadability} disabled={checking}>{checking ? <span className="spinner" /> : '🔎'} Re-check readability</button>
          {readability ? (
            <span className={`badge ${readability.summary.errors ? 'red' : readability.summary.warnings ? 'amber' : 'green'}`}>
              {readability.summary.errors} errors · {readability.summary.warnings} warnings · avg {readability.summary.avgCharsPerSec} chars/s
            </span>
          ) : (
            <span className="small muted">Generate scenes to run the subtitle readability check.</span>
          )}
        </div>
        {readability && readability.scenes.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <div className="small muted" style={{ marginBottom: 6 }}>Readability target: {readability.summary.target}</div>
            {readability.scenes.map((row) => (
              <div key={row.id} className="char-card" style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '8px 10px', marginBottom: 6, borderColor: row.status === 'error' ? '#ef4444' : row.status === 'warn' ? '#f59e0b' : undefined }}>
                <span className={`badge ${row.status === 'error' ? 'red' : row.status === 'warn' ? 'amber' : 'green'}`}>{row.index + 1}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b className="small">{row.title}</b>
                  <span className="small muted"> · {row.words} words · {row.duration}s · {row.charsPerSec} chars/s · {row.wordsPerSec} words/s · {row.cues} cues</span>
                  {row.issues.length ? (
                    <ul className="small" style={{ margin: '4px 0 0 18px', padding: 0 }}>
                      {row.issues.map((it, k) => (
                        <li key={k} style={{ color: it.level === 'error' ? '#ff9b9b' : '#ffd166' }}>{it.text}</li>
                      ))}
                    </ul>
                  ) : (
                    <div className="small" style={{ color: '#6ee7b7' }}>Readable — captions fit comfortably.</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <div className="panel-title">
          <div>
            <span className="eyebrow">Soundtrack</span>
            <h3>🎵 Background Music</h3>
          </div>
          <span className="badge gray">mixed under narration at {Math.round((Number(music.volume) || 0) * 100)}%</span>
        </div>
        <div className="row">
          <div className="field" style={{ flex: '0 1 220px' }}>
            <label>Music source</label>
            <select className="select" value={music.source} onChange={(e) => change(null, { source: e.target.value })}>
              <option value="none">No music</option>
              <option value="preset">Procedural preset (synthesized by FFmpeg)</option>
              <option value="media">Uploaded audio file</option>
            </select>
          </div>
          {music.source === 'preset' && (
            <div className="field" style={{ flex: '1 1 260px' }}>
              <label>Preset</label>
              <select className="select" value={music.preset || 'arabian'} onChange={(e) => change(null, { preset: e.target.value })}>
                {presets.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <span className="hint">{presets.find((p) => p.id === (music.preset || 'arabian'))?.description}</span>
            </div>
          )}
          {music.source === 'media' && (
            <div className="field" style={{ flex: '1 1 280px' }}>
              <label>Uploaded track</label>
              <select className="select" value={music.mediaId || ''} onChange={(e) => change(null, { mediaId: e.target.value || null })}>
                <option value="">— choose an uploaded file —</option>
                {media.map((m) => (
                  <option key={m.id} value={m.id}>{m.name} ({(m.size / 1024 / 1024).toFixed(1)} MB)</option>
                ))}
              </select>
            </div>
          )}
          <div className="field" style={{ flex: '1 1 200px' }}>
            <label>Music volume: {Math.round((Number(music.volume) || 0) * 100)}%</label>
            <input type="range" min={0} max={1} step={0.02} value={Number(music.volume) || 0} onChange={(e) => change(null, { volume: Number(e.target.value) })} style={{ width: '100%', accentColor: 'var(--gold)' }} />
            <span className="hint">Keep it low (10–25%) under speech; final mix is mastered to −14 LUFS / −1.2 dBTP with a limiter.</span>
          </div>
        </div>

        <label className="row" style={{ alignItems: 'center', gap: 10, cursor: 'pointer', flexWrap: 'nowrap', marginTop: 4 }}>
          <input type="checkbox" checked={sfx} onChange={(e) => change({ sfx: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--gold)', flex: '0 0 auto' }} />
          <span>
            ✨ Procedural scene-transition SFX
            <span className="small muted" style={{ display: 'block' }}>A synthesized shimmer chime is placed at every scene boundary (skipping scene 1) and mixed under the narration. No sampled audio files are used.</span>
          </span>
        </label>

        <div className="row tight" style={{ alignItems: 'center' }}>
          <label className="btn btn-sm" style={{ cursor: busy === 'upload' ? 'wait' : 'pointer' }}>
            {busy === 'upload' ? <span className="spinner" /> : '📤'} Upload music / audio
            <input type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac" onChange={upload} disabled={busy === 'upload'} style={{ display: 'none' }} />
          </label>
          <span className="small muted">MP3, WAV, OGG, M4A… up to 64 MB. Stored locally in your media library.</span>
        </div>

        {selectedMedia && (
          <div style={{ marginTop: 12 }}>
            <audio key={selectedMedia.id} controls src={`/api/media/${selectedMedia.id}/file`} style={{ width: '100%', maxWidth: 460 }} />
          </div>
        )}

        {media.length > 0 && (
          <>
            <div className="divider" />
            <div className="eyebrow">Media library ({media.length})</div>
            <div className="grid two" style={{ gap: 8 }}>
              {media.map((m) => (
                <div key={m.id} className={`char-card ${music.mediaId === m.id ? '' : ''}`} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 10, borderColor: music.mediaId === m.id ? 'var(--gold)' : undefined }}>
                  <span>🎵</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b className="small" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.name}</b>
                    <span className="small muted">{(m.size / 1024 / 1024).toFixed(2)} MB · {m.kind}</span>
                  </div>
                  <button className="btn btn-xs" onClick={() => { change(null, { source: 'media', mediaId: m.id }); }} title="Use this track">Use</button>
                  <button className="btn btn-xs btn-danger" onClick={() => deleteMedia(m.id)} title="Delete file">×</button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
