import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { api } from './api.js';
import { makeT } from './i18n.js';
import './styles.css';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export function ToastHost({ toasts, dismiss }) {
  return (
    <div className="toast-wrap">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.type || ''}`} onClick={() => dismiss(t.id)} role="status">
          <span>{t.type === 'error' ? '⚠️' : t.type === 'success' ? '✅' : '✨'}</span>
          <span>{t.msg}</span>
        </div>
      ))}
    </div>
  );
}

function Provider({ children }) {
  const [settings, setSettings] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [mode, setMode] = useState(() => localStorage.getItem('ale-mode') || 'dark');

  const toast = useCallback((msg, type = 'info', ms = 4200) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, msg: String(msg), type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), ms);
  }, []);
  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const refreshSettings = useCallback(async () => {
    try {
      const s = await api('/api/settings');
      setSettings(s);
      return s;
    } catch (e) {
      toast('Could not load settings: ' + e.message, 'error');
      return null;
    }
  }, [toast]);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  const prefs = settings?.preferences || { theme: 'dark', lang: 'en' };
  // settings.preferences.theme is the visual theme id (default 'dark' → arabian)
  const themeId = ['arabian', 'sapphire', 'emerald', 'rose', 'dusk'].includes(prefs.theme) ? prefs.theme : prefs.appTheme || 'arabian';

  useEffect(() => {
    document.documentElement.dataset.theme = themeId;
    document.documentElement.dataset.mode = mode;
    document.documentElement.lang = prefs.lang || 'en';
    document.documentElement.dir = prefs.lang === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('ale-mode', mode);
  }, [themeId, mode, prefs.lang]);

  const updatePrefs = useCallback(
    async (patch) => {
      try {
        const r = await api('/api/settings/preferences', { method: 'PATCH', body: patch });
        setSettings((s) => (s ? { ...s, preferences: r.preferences } : s));
      } catch (e) {
        toast('Settings update failed: ' + e.message, 'error');
      }
    },
    [toast],
  );

  const value = useMemo(
    () => ({
      settings,
      setSettings,
      refreshSettings,
      prefs,
      updatePrefs,
      themeId,
      mode,
      setMode: (m) => setMode(m === 'dark' ? 'light' : 'dark'),
      lang: prefs.lang || 'en',
      t: makeT(prefs.lang || 'en'),
      toast,
      toasts,
      dismiss,
    }),
    [settings, prefs, themeId, mode, refreshSettings, updatePrefs, toast, toasts, dismiss],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <ToastHost toasts={toasts} dismiss={dismiss} />
    </Ctx.Provider>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Provider>
        <App />
      </Provider>
    </BrowserRouter>
  </React.StrictMode>,
);
