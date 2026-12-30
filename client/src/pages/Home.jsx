import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../main.jsx';
import { api } from '../api.js';
import CreateFlow from '../components/CreateFlow.jsx';

const HERO_DURATIONS = [
  { label: '30s', sec: 30 },
  { label: '1m', sec: 60 },
  { label: '2m', sec: 120 },
  { label: '4m', sec: 240 },
  { label: '5m', sec: 300 },
  { label: '8m', sec: 480 },
  { label: '10m', sec: 600 },
  { label: '13m', sec: 780 },
  { label: '15m', sec: 900 },
  { label: '18m', sec: 1080 },
  { label: '20m', sec: 1200 },
];

const CODE_ENGINES = [
  {
    id: 'hyperframes',
    badge: 'HTML / CSS / SVG',
    title: 'HyperFrames Kinetic Engine',
    desc: 'Frame-accurate motion graphics, kinetic typography, neon grids & promo title cards.',
    tags: ['Free', 'Offline', 'No Watermark'],
    preview: '/api/styles/hyperframes/preview?aspect=16:9',
    to: '/styles?style=hyperframes',
  },
  {
    id: 'opentoonz',
    badge: '12fps On-Twos Cel',
    title: 'OpenToonz Cel Animation',
    desc: 'Classic ink-and-paint cel animation, multi-plane parallax & X-sheet frame timing.',
    tags: ['Free', 'Offline', 'Stylized'],
    preview: '/api/styles/opentoonz/preview?aspect=16:9',
    to: '/styles?style=opentoonz',
  },
  {
    id: 'pencil2d',
    badge: 'Onion-Skin Sketch',
    title: 'Pencil2D Hand-Drawn',
    desc: 'Sketchbook dot-grid paper, boiling outlines & 24% onion-skin frame ghosting.',
    tags: ['Free', 'Offline', '2D Craft'],
    preview: '/api/styles/pencil2d/preview?aspect=16:9',
    to: '/styles?style=pencil2d',
  },
  {
    id: 'three-d',
    badge: 'Three.js WebGL',
    title: '3D Cinematic Engine',
    desc: 'Real-time 3D camera orbits, dynamic lighting, glowing particles & stylized worlds.',
    tags: ['Free', 'Offline', '3D'],
    preview: '/api/styles/three-d/preview?aspect=16:9',
    to: '/styles?style=three-d',
  },
];

export default function Home() {
  const { t } = useApp();
  const navigate = useNavigate();
  const [duration, setDuration] = useState(60);
  const [styles, setStyles] = useState([]);
  const [allStyles, setAllStyles] = useState([]);
  const [videoTypes, setVideoTypes] = useState([]);
  const [sys, setSys] = useState(null);

  useEffect(() => {
    api('/api/styles')
      .then((r) => {
        const list = r.styles || [];
        setAllStyles(list);
        setStyles(list.slice(0, 6));
        setVideoTypes(r.videoTypes || []);
      })
      .catch(() => {});
    api('/api/system')
      .then(setSys)
      .catch(() => {});
  }, []);

  const create = () => navigate(`/studio?create=1&duration=${duration}`);

  return (
    <>
      <section className="hero" style={{ background: '#040b1c' }}>
        {/* The user-supplied reference artwork is the one and only hero background image. */}
        <div className="hero-bg" style={{ backgroundImage: 'url(/images/hero-reference.jpg)' }} aria-hidden="true" />
        <div className="hero-inner">
          <div className="eyebrow">✨ Arabian Nights AI Video Creation Studio</div>
          <h1 className="hero-title">ALAVUDIN LAMP ERA</h1>
          <p className="hero-tag">{t('tagline')}</p>
          <p className="hero-lead">
            {t('upTo')} <b>20 {t('minutes')}.</b>
          </p>
          <div className="chips" role="group" aria-label="Video duration">
            {HERO_DURATIONS.map((d) => (
              <button key={d.sec} type="button" className={`chip ${duration === d.sec ? 'active' : ''}`} onClick={() => setDuration(d.sec)} title={`Create a ${d.label} video`}>
                ⏱ {d.label}
              </button>
            ))}
          </div>
          <div className="hero-cta">
            <button className="btn btn-primary btn-lg" onClick={create}>
              ✨ {t('createVideo')}
            </button>
            <Link to="/styles" className="btn btn-lg btn-ghost" style={{ color: '#fff', borderColor: 'rgba(246,196,83,0.55)', background: 'rgba(6,18,44,0.55)' }}>
              🎬 Browse Video Styles
            </Link>
          </div>
          <div className="hero-features">
            <div className="hero-feature">
              <span className="ico">🎬</span>
              <span>
                <b>100+ Video Styles</b>
                <span>3D · 2D · cinematics · explainers</span>
              </span>
            </div>
            <div className="hero-feature">
              <span className="ico">🧞</span>
              <span>
                <b>AI Powered Studio</b>
                <span>Scripts, scenes, voices &amp; subtitles</span>
              </span>
            </div>
            <div className="hero-feature">
              <span className="ico">⚡</span>
              <span>
                <b>Fast Rendering</b>
                <span>Native WebGL + FFmpeg pipeline</span>
              </span>
            </div>
            <div className="hero-feature">
              <span className="ico">⬇️</span>
              <span>
                <b>MP4 Download</b>
                <span>16:9 · 9:16 · 1:1 ready to share</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="page">
        <div className="container">
          <div className="section-title">
            <span className="eyebrow">Guided Creation Flow</span>
            <h2>Start Your Video Production</h2>
            <p>Pick a video type, choose a style, and write a prompt or paste a URL — every preview is rendered live with its own theme.</p>
          </div>
          <CreateFlow styles={allStyles} videoTypes={videoTypes} duration={duration} />
        </div>
      </section>

      <section className="section code-studio-section">
        <div className="container">
          <div className="code-studio-banner">
            <div className="code-studio-head">
              <div>
                <span className="eyebrow">⚡ Zero Credits · Zero Watermark · Offline Ready</span>
                <h2 style={{ fontSize: 'clamp(24px, 3.1vw, 38px)', marginBottom: 8 }}>100% Code-Rendered Video Studio</h2>
                <p className="muted" style={{ maxWidth: 680, margin: 0 }}>
                  Create crisp, stylized &amp; cinematic videos directly on your laptop using <b>HyperFrames</b>, <b>Lemo Opus (99 styles)</b>, <b>Three.js WebGL</b>, <b>OpenToonz Cel</b>, <b>Pencil2D Sketch</b>, and our <b>Inkplainer Whiteboard</b> — rendered locally via Chromium + FFmpeg.
                </p>
              </div>
              <div className="code-studio-pills">
                <span className="engine-pill">✓ 100% Free</span>
                <span className="engine-pill">✓ Offline Capable</span>
                <span className="engine-pill">✓ No Watermark</span>
                <span className="engine-pill gold-pill">★ {sys?.styles || 116} Styles</span>
              </div>
            </div>

            <div className="code-studio-grid">
              {CODE_ENGINES.map((eng) => (
                <Link key={eng.id} to={eng.to} className="engine-card">
                  <div className="engine-thumb-wrap">
                    <img loading="lazy" src={eng.preview} alt={eng.title} />
                    <span className="engine-badge">{eng.badge}</span>
                  </div>
                  <div className="engine-body">
                    <h3>{eng.title}</h3>
                    <p>{eng.desc}</p>
                    <div className="engine-tags">
                      {eng.tags.map((tg) => (
                        <span key={tg} className="badge blue">{tg}</span>
                      ))}
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            <div className="code-studio-foot">
              <div className="small muted">
                <b style={{ color: 'var(--ink)' }}>Honest Note:</b> Code engines excel at stylized, 2D/3D, motion graphics &amp; explainer videos even on integrated graphics (e.g. Intel N95). Photorealistic live-action footage requires an optional cloud AI image/video API.
              </div>
              <div className="row tight">
                <Link to="/whiteboard" className="btn btn-sm">✏️ Inkplainer Whiteboard</Link>
                <Link to="/styles" className="btn btn-primary btn-sm">Explore All {sys?.styles || 116} Styles →</Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="page" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-title">
            <span className="eyebrow">The Lamp Era</span>
            <h2>Alavudin's Magic Lamp</h2>
            <p>Your artwork sets the mood for the whole studio — midnight Arabian blue, glowing gold and the magic lamp that starts every story.</p>
          </div>
          <div className="stage-wrap">
            <div className="stage reference-stage" style={{ minHeight: 500 }}>
              <img className="reference-art" src="/images/hero-reference.jpg" alt="Alavudin Lamp Era — supplied reference artwork" />
              <div className="reference-shade" aria-hidden="true" />
              <span className="badge stage-tag">🖼️ Your artwork</span>
            </div>
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h3 className="gold">The Magic Pipeline</h3>
              <ol className="small" style={{ paddingLeft: 18, margin: 0, color: 'var(--muted)', display: 'grid', gap: 8, lineHeight: 1.5 }}>
                <li>
                  <b style={{ color: 'var(--ink)' }}>Tell your idea</b> — pick a style, aspect ratio and duration up to 20 minutes.
                </li>
                <li>
                  <b style={{ color: 'var(--ink)' }}>AI writes the script</b> — scenes, narration prompts and a continuous character sheet.
                </li>
                <li>
                  <b style={{ color: 'var(--ink)' }}>Scenes render one by one</b> — pause, resume, retry; completed scenes are auto-saved.
                </li>
                <li>
                  <b style={{ color: 'var(--ink)' }}>Final cut</b> — voiceover, music, subtitles and transitions muxed into one MP4.
                </li>
              </ol>
              <div className="divider" />
              <div className="row tight">
                <button className="btn btn-primary grow" onClick={create}>
                  Start Creating Free
                </button>
                <Link to="/studio" className="btn grow">
                  Open Studio
                </Link>
              </div>
              {sys && (
                <div className="small muted">
                  Engine ready: FFmpeg {sys.tools?.ffmpeg?.available ? '✓' : '✗'} · Chrome {sys.tools?.chrome?.available ? '✓' : '✗'} · edge-tts{' '}
                  {sys.tools?.edgeTts?.available ? '✓' : 'fallback'} · {sys.styles} styles implemented
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="page" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-title">
            <span className="eyebrow">Featured Key Art</span>
            <h2>Posters &amp; Thumbnails</h2>
            <p>Locally created whiteboard, cinematic poster and character key art for the studio.</p>
          </div>
          <div className="grid three">
            {[
              ['/images/whiteboard-thumbnail-ai.jpg', 'Inkplainer Whiteboard Thumbnail'],
              ['/images/doomsday-2-poster.jpg', 'Doomsday 2 — Cinematic Poster'],
              ['/images/king-of-earth-poster-ai.jpg', 'King of Earth — Key Art'],
            ].map(([src, label]) => (
              <div key={src} className="card flat" style={{ padding: 10 }}>
                <img className="featured-art" src={src} alt={label} loading="lazy" style={{ width: '100%', display: 'block', borderRadius: 8 }} />
                <div className="small muted" style={{ marginTop: 8 }}>{label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section" style={{ background: 'rgba(3,8,22,0.35)', borderTop: '1px solid var(--border-soft)', borderBottom: '1px solid var(--border-soft)' }}>
        <div className="container">
          <div className="section-title">
            <span className="eyebrow">How it works</span>
            <h2>Four Steps from Idea to MP4</h2>
          </div>
          <div className="steps">
            <div className="step">
              <h4>Choose a Style</h4>
              <p>Every style in the gallery is rendered for real — WebGL or Canvas2D, no placeholders.</p>
            </div>
            <div className="step">
              <h4>Generate the Script</h4>
              <p>Your AI provider writes narration, visual prompts and character continuity sheets.</p>
            </div>
            <div className="step">
              <h4>Render Scenes Sequentially</h4>
              <p>One scene at a time with live progress, pause, resume and retry. Completed work is saved automatically.</p>
            </div>
            <div className="step">
              <h4>Download Your Video</h4>
              <p>Voiceover, subtitles, music and transitions are assembled into a downloadable MP4.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="page-head">
            <div>
              <span className="eyebrow">Video styles</span>
              <h2 style={{ fontSize: 'clamp(24px,3vw,36px)' }}>Real, Rendered Styles</h2>
              <p className="sub muted">Only implemented styles are shown. Each card image below is an actual frame rendered by the built-in engine.</p>
            </div>
            <Link to="/styles" className="btn btn-primary">
              View All {sys?.styles || ''} Styles →
            </Link>
          </div>
          <div className="grid three">
            {styles.map((s) => (
              <Link key={s.id} to={`/styles?style=${s.id}`} className="card style-card">
                <img className="style-thumb" loading="lazy" src={`/api/styles/${s.id}/preview`} alt={`${s.name} preview`} />
                <div className="style-body">
                  <h3>{s.name}</h3>
                  <div className="desc">{s.description}</div>
                  <div className="panel-title" style={{ margin: 0 }}>
                    <span className="badge blue">{s.engine === 'webgl' ? 'WebGL 3D' : 'Canvas 2D'}</span>
                    <span className="swatches">
                      <i style={{ background: s.palette?.accent }} />
                      <i style={{ background: s.palette?.glow }} />
                      <i style={{ background: s.palette?.sky?.[1] || s.palette?.paper || '#0a1f4a' }} />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="card" style={{ textAlign: 'center', padding: '38px 22px', background: 'linear-gradient(135deg, rgba(10,31,74,0.85), rgba(6,18,44,0.9))' }}>
            <span className="eyebrow">Ready when you are</span>
            <h2 style={{ fontSize: 'clamp(24px,3vw,36px)' }}>Your Imagination. Our Magic.</h2>
            <p className="muted" style={{ maxWidth: 560, margin: '0 auto 18px' }}>
              Add your AI provider key in Admin → API Settings, then turn any idea into a complete narrated video.
            </p>
            <div className="row tight" style={{ justifyContent: 'center' }}>
              <button className="btn btn-primary btn-lg" onClick={create}>
                ✨ {t('createVideo')}
              </button>
              <Link to="/admin" className="btn btn-lg">
                ⚙️ API Settings
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
