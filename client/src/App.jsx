import React, { useState } from 'react';
import { NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { useApp } from './main.jsx';
import { LANGS } from './i18n.js';
import Home from './pages/Home.jsx';
import Themes from './pages/Themes.jsx';
import StylesPage from './pages/StylesPage.jsx';
import WhiteboardPage from './pages/WhiteboardPage.jsx';
import ChatPage from './pages/ChatPage.jsx';
import StudioPage from './pages/StudioPage.jsx';
import AdminPage from './pages/AdminPage.jsx';

function LampIcon() {
  return (
    <svg className="lamp-ico" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe9a8" />
          <stop offset="1" stopColor="#c98a12" />
        </linearGradient>
      </defs>
      <path fill="url(#lg)" d="M10 46h36l5-6H16c11-1 20-4 27-12 3-3 7-3 8 0 1 5-2 11-8 15 7-1 12 1 12 3z" />
      <ellipse cx="29" cy="49" rx="20" ry="4" fill="url(#lg)" />
      <path d="M27 41c-9 0-15-6-15-12 0-6 3-9 9-10-1-2 0-5 3-5 2 0 4 1 4 4 6 0 11 3 11 9 0 8-5 14-12 14z" fill="url(#lg)" />
      <circle cx="29" cy="47" r="2.6" fill="#4cc9f0" />
    </svg>
  );
}

export default function App() {
  const { t, prefs, updatePrefs, mode, setMode, settings } = useApp();
  const [navOpen, setNavOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const navigate = useNavigate();
  const active = settings?.activeProvider;
  const activeInfo = active && settings?.providers?.[active];

  const links = [
    ['/', t('home'), '🏠'],
    ['/themes', t('themes'), '🎨'],
    ['/styles', t('styles'), '🎬'],
    ['/whiteboard', t('whiteboard'), '✏️'],
    ['/chat', t('chat'), '✨'],
    ['/studio', t('studio'), '🎞️'],
    ['/admin', t('admin'), '⚙️'],
  ];

  return (
    <div className="app">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="header">
        <div className="container header-inner">
          <NavLink to="/" className="brand" onClick={() => setNavOpen(false)}>
            <LampIcon />
            <span>
              ALAVUDIN
              <b>LAMP ERA</b>
            </span>
          </NavLink>
          <nav className={`nav ${navOpen ? 'open' : ''}`} onClick={() => setNavOpen(false)}>
            {links.map(([to, label, ico]) => (
              <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
                <span aria-hidden="true">{ico}</span> {label}
              </NavLink>
            ))}
          </nav>
          <div className="header-tools">
            <select className="lang-select" value={prefs.lang || 'en'} onChange={(e) => updatePrefs({ lang: e.target.value })} aria-label="Language">
              {LANGS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
            <button className="icon-btn" onClick={() => setMode(mode)} title={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} aria-label="Toggle light/dark">
              {mode === 'dark' ? '🌙' : '☀️'}
            </button>
            <div style={{ position: 'relative' }}>
              <button className="profile-btn" onClick={() => setProfileOpen((v) => !v)} title="Profile & active AI provider">
                <span className="avatar">A</span>
                <span className="pname">{activeInfo ? activeInfo.label : 'Profile'}</span>
              </button>
              {profileOpen && (
                <div className="card" style={{ position: 'absolute', right: 0, top: 46, width: 270, padding: 14, zIndex: 70 }} onMouseLeave={() => setProfileOpen(false)}>
                  <div className="eyebrow">AI Provider</div>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>
                    {activeInfo ? activeInfo.label : '—'} {activeInfo?.model ? <span className="muted small">· {activeInfo.model}</span> : null}
                  </div>
                  <div className="small muted" style={{ marginBottom: 10 }}>
                    {activeInfo?.hasKey || activeInfo?.keyOptional ? (activeInfo.hint ? `Key saved ${activeInfo.hint}` : 'Configured') : 'No API key saved'}
                  </div>
                  <button
                    className="btn btn-sm btn-block"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/admin');
                    }}
                  >
                    ⚙️ {t('apiSettings')}
                  </button>
                </div>
              )}
            </div>
            <button className="icon-btn menu-toggle" onClick={() => setNavOpen((v) => !v)} aria-label="Menu">
              ☰
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <Routes>
          <Route path="/" element={<Home />} />
        <Route path="/themes" element={<Themes />} />
        <Route path="/styles" element={<StylesPage />} />
        <Route path="/whiteboard" element={<WhiteboardPage />} />
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/studio" element={<StudioPage />} />
        <Route path="/studio/:projectId" element={<StudioPage />} />
        <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>

      <footer className="footer">
        <div className="container">
          <span>© {new Date().getFullYear()} ALAVUDIN LAMP ERA — AI Video Creation Studio</span>
          <span>
            Local-first · Sequential scene pipeline · FFmpeg + Chromium code renderer · <NavLink to="/admin" className="gold">API Settings</NavLink>
          </span>
        </div>
      </footer>
    </div>
  );
}
