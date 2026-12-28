import React from 'react';
import { useApp } from '../main.jsx';

const THEMES = [
  { id: 'arabian', name: 'Arabian Gold', desc: 'Signature midnight blue with metallic gold — the flagship studio look.', sw: ['#06122c', '#f6c453', '#4cc9f0'] },
  { id: 'sapphire', name: 'Sapphire Magic', desc: 'Icy sapphire glow for a cooler, electric atmosphere.', sw: ['#06122c', '#8fd3ff', '#a5b4fc'] },
  { id: 'emerald', name: 'Emerald Oasis', desc: 'Jewel-green golds with warm amber glow.', sw: ['#06122c', '#6ee7b7', '#fbbf24'] },
  { id: 'rose', name: 'Rose Dusk', desc: 'Sunset rose with violet accent glow.', sw: ['#1a0d26', '#ffb3c7', '#d8b4fe'] },
  { id: 'dusk', name: 'Amber Dusk', desc: 'Warm amber highlights for cozy storytelling.', sw: ['#1c1220', '#ffb86b', '#f472b6'] },
];

export default function Themes() {
  const { themeId, updatePrefs, mode, setMode, toast } = useApp();

  const choose = async (id) => {
    await updatePrefs({ theme: id });
    toast(`Theme set to ${THEMES.find((x) => x.id === id)?.name}`, 'success', 2200);
  };

  return (
    <div className="page">
      <div className="container">
        <div className="page-head">
          <div>
            <span className="eyebrow">Appearance</span>
            <h1>Themes</h1>
            <p className="sub">Change the colour theme and switch between dark midnight and light modes. Saved to your settings.</p>
          </div>
          <div className="row tight">
            <button className={`btn ${mode === 'dark' ? 'btn-primary' : ''}`} onClick={() => mode !== 'dark' && setMode('dark')}>
              🌙 Midnight Dark
            </button>
            <button className={`btn ${mode === 'light' ? 'btn-primary' : ''}`} onClick={() => mode !== 'light' && setMode('light')}>
              ☀️ Paper Light
            </button>
          </div>
        </div>

        <div className="grid three">
          {THEMES.map((th) => (
            <button key={th.id} className={`card theme-card ${themeId === th.id ? 'active' : ''}`} onClick={() => choose(th.id)} style={{ color: 'var(--ink)' }}>
              <div className="theme-preview" style={{ background: `linear-gradient(135deg, ${th.sw[0]} 0%, ${th.sw[0]} 45%, ${th.sw[1]} 100%)` }}>
                <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(120px 80px at 75% 25%, ${th.sw[2]}55, transparent 70%)` }} />
                <div style={{ position: 'absolute', left: 14, bottom: 12, display: 'flex', gap: 6 }}>
                  <span style={{ width: 26, height: 10, borderRadius: 6, background: th.sw[1], display: 'inline-block' }} />
                  <span style={{ width: 46, height: 10, borderRadius: 6, background: th.sw[2], display: 'inline-block' }} />
                </div>
              </div>
              <div className="theme-swatch-name">
                <h3 style={{ margin: 0, fontSize: 17 }}>{th.name}</h3>
                {themeId === th.id ? <span className="badge">Active</span> : null}
              </div>
              <p className="small muted" style={{ margin: '8px 0 0' }}>
                {th.desc}
              </p>
            </button>
          ))}
        </div>

        <div className="card" style={{ marginTop: 22 }}>
          <h3>Preview</h3>
          <p className="muted small">Buttons, gold accents and cards react instantly to the selected theme.</p>
          <div className="row tight">
            <button className="btn btn-primary">✨ Primary Action Button</button>
            <button className="btn">Secondary Button</button>
            <span className="badge">Gold Badge</span>
            <span className="badge blue">Electric Blue</span>
            <span className="badge green">Completed</span>
            <span className="badge red">Failed</span>
          </div>
        </div>
      </div>
    </div>
  );
}
