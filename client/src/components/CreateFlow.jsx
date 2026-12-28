import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../main.jsx';

const EXAMPLES = {
  whiteboard: 'Explain how solar panels turn sunlight into electricity in 5 simple hand-drawn steps.',
  ugc: 'A creator shares 3 quick morning habits that doubled daily focus using a phone camera vibe.',
  'product-promo': 'Launch teaser for a sleek wireless speaker that adapts its sound to the room.',
  'music-clip': 'High-energy kinetic lyric visual celebrating late-night city lights and creative momentum.',
  cinematic: 'A lone lighthouse keeper hears a distant signal across a stormy midnight ocean.',
  cartoon: 'A curious robot discovers a tiny garden growing on the roof of a bustling city.',
  'app-promo': 'Show how a smart analytics dashboard helps small shops spot their best-selling items.',
  'comic-book': 'Two young inventors build a flying kite-glider to rescue a town festival.',
  'micro-drama': 'A quiet tea shop where every cup reminds a traveler of one forgotten promise.',
};

export default function CreateFlow({ styles = [], videoTypes = [], duration = 60 }) {
  const { toast } = useApp();
  const navigate = useNavigate();
  const [selectedType, setSelectedType] = useState(null);
  const [selectedStyleId, setSelectedStyleId] = useState('');
  const [mode, setMode] = useState('prompt'); // 'prompt' | 'url'
  const [text, setText] = useState('');
  const [mediaFile, setMediaFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const stripRef = useRef(null);
  const styleImgInputRef = useRef(null);
  const imgInputRef = useRef(null);
  const audInputRef = useRef(null);

  const scrollStrip = (dir) => {
    const el = stripRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 420, behavior: 'smooth' });
  };

  const typeObj = useMemo(() => videoTypes.find((v) => v.id === selectedType) || null, [videoTypes, selectedType]);
  const subStyles = useMemo(() => {
    if (!selectedType) return [];
    return styles.filter((s) => s.videoType === selectedType);
  }, [styles, selectedType]);

  useEffect(() => {
    if (selectedType && subStyles.length && !subStyles.some((s) => s.id === selectedStyleId)) {
      setSelectedStyleId(subStyles[0].id);
    }
  }, [selectedType, subStyles, selectedStyleId]);

  const handleUploadChip = async (file, kind) => {
    if (!file) return;
    try {
      const r = await api(`/api/media/upload?name=${encodeURIComponent(file.name)}&kind=${kind}`, {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'application/octet-stream' },
        body: file,
      });
      setMediaFile({ id: r.id, name: r.name, kind });
      toast(`Attached ${r.name}`, 'success');
    } catch (e) {
      toast('Upload failed: ' + e.message, 'error');
    }
  };

  const handleStart = async () => {
    const idea = text.trim();
    if (!idea && !selectedType) {
      toast('Pick a video type or write a prompt first.', 'info');
      return;
    }
    const chosenStyle = selectedStyleId || subStyles[0]?.id || (selectedType === 'whiteboard' ? 'whiteboard' : 'three-d');
    if (selectedType === 'whiteboard' && !idea) {
      navigate('/whiteboard');
      return;
    }
    setBusy(true);
    try {
      const p = await api('/api/projects', {
        method: 'POST',
        body: {
          title: '',
          idea: mode === 'url' ? `Create a video based on this URL/source: ${idea}` : idea,
          style: chosenStyle,
          aspect: '16:9',
          durationTarget: duration,
        },
      });
      if (mediaFile && mediaFile.kind === 'music') {
        await api(`/api/projects/${p.id}`, {
          method: 'PATCH',
          body: { music: { source: 'media', mediaId: mediaFile.id, volume: 0.16 } },
        });
      }
      navigate(`/studio/${p.id}?tab=script&fresh=1`);
      toast('Project ready — generate your script when you are set!', 'success');
    } catch (e) {
      toast('Could not start project: ' + e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="create-flow">
      <div className="flow-header">
        <div>
          <span className="eyebrow">{selectedType ? `${typeObj?.icon || '🎬'} ${typeObj?.label}` : 'Start your video production'}</span>
          <h2 style={{ fontSize: 'clamp(22px, 2.6vw, 32px)', margin: 0 }}>
            {selectedType ? 'Choose a style (optional)' : 'Pick a Video Type'}
          </h2>
        </div>
        {selectedType ? (
          <div className="row tight">
            {selectedType === 'whiteboard' && (
              <button type="button" className="btn btn-sm" onClick={() => navigate('/whiteboard')}>
                ✏️ Open Whiteboard Animator
              </button>
            )}
            <button type="button" className="btn btn-sm" onClick={() => { setSelectedType(null); setSelectedStyleId(''); }}>
              ← Change type
            </button>
          </div>
        ) : (
          <span className="small muted">9 video types · 100% free local engine · no credits or paywalls</span>
        )}
      </div>

      {/* Carousel: Video Types OR ALL Sub-Styles (with Left/Right Arrows) */}
      <div className="flow-carousel">
        <button type="button" className="flow-arrow left" onClick={() => scrollStrip(-1)} aria-label="Scroll left">
          ‹
        </button>
        {!selectedType ? (
          <div className="flow-strip" ref={stripRef} role="list">
            {videoTypes.map((vt) => {
              const firstStyleId = vt.styles?.[0]?.id || 'three-d';
              return (
                <button
                  key={vt.id}
                  type="button"
                  className="flow-card"
                  onClick={() => {
                    setSelectedType(vt.id);
                    setTimeout(() => { if (stripRef.current) stripRef.current.scrollLeft = 0; }, 0);
                  }}
                  title={vt.description}
                >
                  <img loading="lazy" src={`/api/styles/${firstStyleId}/preview?aspect=9:16`} alt={vt.label} />
                  <div className="flow-card-shade">
                    <div className="flow-card-title">{vt.label}</div>
                    <div className="flow-card-sub">{vt.count} template{vt.count === 1 ? '' : 's'}</div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flow-strip" ref={stripRef} role="list">
            <input ref={styleImgInputRef} type="file" accept="image/*" hidden onChange={(e) => { handleUploadChip(e.target.files?.[0], 'image'); e.target.value = ''; }} />
            <button
              type="button"
              className="flow-card flow-card-upload"
              onClick={() => styleImgInputRef.current?.click()}
              title="Upload a style reference image"
            >
              <div className="flow-upload-inner">
                <span className="flow-upload-ico">↑</span>
                <b>Upload your style</b>
                <span className="small muted">Any image</span>
              </div>
            </button>
            {subStyles.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`flow-card ${selectedStyleId === s.id ? 'active' : ''}`}
                onClick={() => setSelectedStyleId(s.id)}
                title={s.description}
              >
                <img loading="lazy" src={`/api/styles/${s.id}/preview?aspect=9:16`} alt={s.name} />
                <div className="flow-card-shade">
                  <div className="flow-card-title">{s.name}</div>
                  <div className="flow-card-sub">
                    {s.engine === 'webgl' ? 'WebGL 3D' : s.engine === 'hyperframes' ? `HyperFrames · ${s.inspiredBy || s.variant}` : `Canvas 2D · ${s.subject}`}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
        <button type="button" className="flow-arrow right" onClick={() => scrollStrip(1)} aria-label="Scroll right">
          ›
        </button>
      </div>
      {selectedType && (
        <div className="small muted" style={{ textAlign: 'center', marginTop: -8 }}>
          Showing all <b>{subStyles.length}</b> templates in {typeObj?.label || selectedType} · scroll or use ‹ › arrows
        </div>
      )}

      {/* Prompt-to-video / URL-to-video composer */}
      <div className="flow-composer">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
          <div className="flow-mode-tabs" role="tablist">
            <button type="button" className={`flow-mode-tab ${mode === 'prompt' ? 'active' : ''}`} onClick={() => setMode('prompt')}>
              Prompt to video
            </button>
            <button type="button" className={`flow-mode-tab ${mode === 'url' ? 'active' : ''}`} onClick={() => setMode('url')}>
              URL to video
            </button>
          </div>
          <button
            type="button"
            className="btn btn-xs btn-ghost"
            onClick={() => setText(EXAMPLES[selectedType || 'whiteboard'] || EXAMPLES.whiteboard)}
          >
            ↵ Use example
          </button>
        </div>

        <textarea
          className="flow-textarea"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            mode === 'url'
              ? 'Paste an article, product page, or topic link to turn into a narrated video…'
              : 'Describe the video you want to create (topic, mood, key points)…'
          }
        />

        <div className="flow-footer">
          <div className="row tight">
            <input ref={imgInputRef} type="file" accept="image/*" hidden onChange={(e) => { handleUploadChip(e.target.files?.[0], 'image'); e.target.value = ''; }} />
            <input ref={audInputRef} type="file" accept="audio/*" hidden onChange={(e) => { handleUploadChip(e.target.files?.[0], 'music'); e.target.value = ''; }} />
            <button type="button" className="btn btn-sm" onClick={() => imgInputRef.current?.click()}>
              🖼️ Add image
            </button>
            <button type="button" className="btn btn-sm" onClick={() => audInputRef.current?.click()}>
              🎵 Add audio
            </button>
            {mediaFile && <span className="badge green">Attached: {mediaFile.name}</span>}
          </div>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={handleStart}>
            {busy ? <span className="spinner" /> : '↑'} Start Video
          </button>
        </div>
      </div>
    </div>
  );
}
