import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../main.jsx';

const PROVIDER_ICONS = { gemini: '💎', openrouter: '🔀', cohere: '🌊', nvidia: '🟩', custom: '🛠️' };

export default function AdminPage() {
  const { settings, refreshSettings, toast, t } = useApp();
  const [tab, setTab] = useState(null);
  const [sys, setSys] = useState(null);
  const [keyInput, setKeyInput] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [busy, setBusy] = useState('');
  const [testResult, setTestResult] = useState(null);
  const [models, setModels] = useState(null);
  const [filter, setFilter] = useState('');
  const [design, setDesign] = useState(null);
  const [sec, setSec] = useState(null);
  const [ints, setInts] = useState(null);

  useEffect(() => {
    refreshSettings();
    api('/api/system')
      .then(setSys)
      .catch(() => {});
    api('/api/design').then(setDesign).catch(() => {});
    api('/api/security/status').then(setSec).catch(() => {});
    api('/api/integrations').then(setInts).catch(() => {});
  }, [refreshSettings]);

  const providers = settings?.providers || {};
  const current = tab || settings?.activeProvider || 'gemini';
  const p = providers[current];
  const isActive = settings?.activeProvider === current;

  useEffect(() => {
    setKeyInput('');
    setTestResult(null);
    setModels(null);
    setFilter('');
    setBaseUrl(providers[current]?.baseUrl || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);

  const act = async (label, fn) => {
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      toast(e.message || String(e), 'error', 6000);
    } finally {
      setBusy('');
    }
  };

  const saveKey = () =>
    act('save', async () => {
      if (!keyInput.trim()) return toast('Paste an API key first.', 'error');
      const r = await api(`/api/settings/key/${current}`, { method: 'POST', body: { apiKey: keyInput.trim() } });
      setKeyInput('');
      await refreshSettings();
      toast(`API key saved securely for ${p.label} (${r.hint}). It is encrypted and never shown again.`, 'success');
    });

  const removeKey = () => {
    if (!window.confirm(`Remove the saved API key for ${p.label}? AI features using this provider will stop until a new key is added.`)) return;
    return act('remove', async () => {
      await api(`/api/settings/key/${current}`, { method: 'DELETE' });
      await refreshSettings();
      setTestResult(null);
      toast(`API key removed for ${p.label}.`, 'success');
    });
  };

  const test = () =>
    act('test', async () => {
      setTestResult(null);
      const body = {};
      if (keyInput.trim()) body.apiKey = keyInput.trim();
      if (p.customBaseUrl && baseUrl.trim()) body.baseUrl = baseUrl.trim();
      const r = await api(`/api/settings/provider/${current}/test`, { method: 'POST', body });
      setTestResult({ ok: true, ...r });
      if (Array.isArray(r.models) && r.models.length) setModels(r.models);
      await refreshSettings();
      toast(`Connection OK — ${r.model} replied in ${r.latencyMs} ms`, 'success');
    });

  const fetchModels = () =>
    act('models', async () => {
      const body = {};
      if (keyInput.trim()) body.apiKey = keyInput.trim();
      if (p.customBaseUrl && baseUrl.trim()) body.baseUrl = baseUrl.trim();
      const r = await api(`/api/settings/provider/${current}/models`, { method: 'POST', body });
      setModels(r.models || []);
      await refreshSettings();
      toast(`Found ${(r.models || []).length} models for ${p.label}. Pick one below.`, 'success');
    });

  const selectModel = (modelId) =>
    act('model', async () => {
      await api(`/api/settings/provider/${current}`, { method: 'PATCH', body: { model: modelId } });
      await refreshSettings();
      toast(`Model set to ${modelId}`, 'success');
    });

  const saveBaseUrl = () =>
    act('base', async () => {
      await api(`/api/settings/provider/${current}`, { method: 'PATCH', body: { baseUrl: baseUrl.trim() } });
      await refreshSettings();
      toast('Base URL saved.', 'success');
    });

  const changeProvider = () =>
    act('active', async () => {
      await api('/api/settings/active', { method: 'PUT', body: { provider: current } });
      await refreshSettings();
      toast(`${p.label} is now the active AI provider.`, 'success');
    });

  if (!p) return <div className="page"><div className="container"><div className="empty"><span className="spinner" /> Loading settings…</div></div></div>;

  const list = (models || p.models || []).filter((m) => !filter.trim() || (m.id + ' ' + (m.label || '')).toLowerCase().includes(filter.toLowerCase()));
  const chatModels = list.filter((m) => m.kind !== 'image');
  const imageModels = list.filter((m) => m.kind === 'image');
  const keyReady = p.hasKey || keyInput.trim().length >= 8;

  return (
    <div className="page">
      <div className="container">
        <div className="page-head">
          <div>
            <span className="eyebrow">Control Room</span>
            <h1>{t('apiSettings')} &amp; {t('admin')}</h1>
            <p className="sub">
              Add an API key, save it encrypted at rest, test the connection, choose a model and switch providers. Keys are stored server-side in an AES-256-GCM vault — this page only ever
              receives a masked hint.
            </p>
          </div>
          <button className="btn" onClick={refreshSettings}>
            ↻ Refresh
          </button>
        </div>

        <div className="provider-tabs">
          {settings.order.map((id) => {
            const row = providers[id];
            return (
              <button key={id} className={`provider-tab ${current === id ? 'active' : ''}`} onClick={() => setTab(id)}>
                <span>{PROVIDER_ICONS[id] || '🔌'}</span> {row.label}
                {settings.activeProvider === id ? <span className="badge">Active</span> : null}
                {row.hasKey ? <span className="badge green" title="Key saved">🔑</span> : null}
              </button>
            );
          })}
        </div>

        <div className="grid two" style={{ alignItems: 'start' }}>
          <div className="card">
            <div className="panel-title">
              <h3>
                {PROVIDER_ICONS[current]} {p.label}
              </h3>
              {isActive ? <span className="badge">★ Active Provider</span> : <button className="btn btn-sm" onClick={changeProvider} disabled={busy === 'active'}>{busy === 'active' ? <span className="spinner" /> : '★'} Make Active</button>}
            </div>
            <div className="small muted" style={{ marginBottom: 12 }}>
              {p.capabilities?.chat ? 'Chat ✓' : 'Chat ✗'} · {p.capabilities?.image ? 'Image ✓' : 'Image ✗'} ·{' '}
              {p.requiresKey ? 'API key required' : p.keyOptional ? 'API key optional' : 'No key'}
              {p.keyUrl ? (
                <>
                  {' · '}
                  <a className="gold" href={p.keyUrl} target="_blank" rel="noreferrer">
                    Get a key ↗
                  </a>
                </>
              ) : null}
            </div>

            <div className={`key-status`} style={p.hasKey ? { borderStyle: 'solid' } : undefined}>
              <span className={`status-dot ${p.hasKey ? '' : 'pulse'}`} style={{ color: p.hasKey ? '#6ee7b7' : 'var(--gold)' }} />
              {p.hasKey ? (
                <span>
                  🔐 <b>API key saved:</b> <span className="mono">{p.hint}</span>
                </span>
              ) : (
                <span>{p.requiresKey ? 'No API key saved yet.' : 'No API key saved (optional for this provider).'}</span>
              )}
            </div>

            {p.customBaseUrl && (
              <div className="field">
                <label>Base URL (OpenAI-compatible)</label>
                <div className="row tight">
                  <input className="input grow" style={{ flex: 1 }} placeholder="https://api.example.com/v1" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
                  <button className="btn btn-sm" onClick={saveBaseUrl} disabled={busy === 'base'}>
                    Save URL
                  </button>
                </div>
                <span className="hint">Point to any server that implements /chat/completions (and optionally /models).</span>
              </div>
            )}

            <div className="field">
              <label>Add API Key</label>
              <div className="row tight">
                <input
                  className="input grow"
                  style={{ flex: 1 }}
                  type="password"
                  autoComplete="off"
                  placeholder={p.hasKey ? `Replace saved key (${p.hint})` : 'Paste your API key'}
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !busy && saveKey()}
                />
                <button className="btn btn-primary" onClick={saveKey} disabled={busy === 'save' || keyInput.trim().length < 8}>
                  {busy === 'save' ? <span className="spinner" /> : '🔐'} {t('saveKey')}
                </button>
              </div>
              <span className="hint">Sent once over localhost, encrypted and saved in the server vault. It is never returned to the browser again.</span>
            </div>

            <div className="row tight">
              <button className="btn" onClick={test} disabled={busy === 'test' || (!keyReady && p.requiresKey) || (current === 'custom' && !baseUrl.trim() && !p.baseUrl)}>
                {busy === 'test' ? <span className="spinner" /> : '🧪'} {t('testConnection')}
              </button>
              <button className="btn" onClick={fetchModels} disabled={busy === 'models' || (!keyReady && p.requiresKey) || (current === 'custom' && !baseUrl.trim() && !p.baseUrl)}>
                {busy === 'models' ? <span className="spinner" /> : '📥'} {t('fetchModels')}
              </button>
              <button className="btn btn-danger" onClick={removeKey} disabled={!p.hasKey || busy === 'remove'}>
                {busy === 'remove' ? <span className="spinner" /> : '×'} {t('removeKey')}
              </button>
            </div>

            {testResult && (
              <div className={`test-result ${testResult.ok ? 'ok' : 'err'}`}>
                {testResult.ok ? (
                  <>
                    <b style={{ color: '#6ee7b7' }}>✅ Connected.</b> Model <span className="mono">{testResult.model}</span> replied in <b>{testResult.latencyMs} ms</b>: <span className="mono">“{testResult.reply}”</span>
                    {testResult.modelsError ? <div className="small muted">Model listing failed ({testResult.modelsError}) but chat works.</div> : null}
                  </>
                ) : (
                  <>❌ {testResult.error}</>
                )}
              </div>
            )}
          </div>

          <div className="card">
            <div className="panel-title">
              <h3>Select Model</h3>
              <span className="badge blue">{p.model || 'none selected'}</span>
            </div>
            <div className="row tight" style={{ marginBottom: 10 }}>
              <input className="input grow" style={{ flex: 1 }} placeholder="Filter models…" value={filter} onChange={(e) => setFilter(e.target.value)} />
            </div>
            {!list.length ? (
              <div className="empty" style={{ padding: 22 }}>
                {p.modelsFetchedAt ? 'No models cached — press Fetch Models.' : 'No model list yet. Save your key and press Fetch Models, or Test Connection.'}
              </div>
            ) : (
              <>
                {chatModels.length > 0 && (
                  <>
                    <div className="eyebrow">Chat / Script models ({chatModels.length})</div>
                    <div className="model-list" style={{ marginBottom: 12 }}>
                      {chatModels.map((m) => (
                        <button key={m.id} className={`model-opt ${p.model === m.id ? 'active' : ''}`} onClick={() => selectModel(m.id)}>
                          <span>{p.model === m.id ? '● ' : '○ '}{m.label || m.id}</span>
                          <span className="small muted mono">{m.id}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {imageModels.length > 0 && (
                  <>
                    <div className="eyebrow">Image models ({imageModels.length})</div>
                    <div className="model-list">
                      {imageModels.map((m) => (
                        <button key={m.id} className={`model-opt ${p.model === m.id ? 'active' : ''}`} onClick={() => selectModel(m.id)}>
                          <span>{p.model === m.id ? '● ' : '○ '}{m.label || m.id}</span>
                          <span className="small muted mono">{m.id}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {!list.length && <div className="small muted">No models match “{filter}”.</div>}
              </>
            )}
            <div className="divider" />
            <div className="small muted">
              The active provider handles AI Chat, script generation and prompt enhancements. Scene visuals are rendered by the built-in deterministic WebGL / Canvas engine — no external image service is called.
            </div>
          </div>
        </div>

        {sys && (
          <div className="card" style={{ marginTop: 18 }}>
            <div className="panel-title">
              <h3>System &amp; Local Tools</h3>
              <span className="badge gray">v{sys.version}</span>
            </div>
            <div className="grid three">
              {Object.entries(sys.tools || {}).map(([name, info]) => (
                <div key={name} className="card flat" style={{ background: 'var(--surface-3)', padding: 12 }}>
                  <div className="panel-title" style={{ marginBottom: 4 }}>
                    <b style={{ textTransform: 'capitalize' }}>{name}</b>
                    {info.available ? <span className="badge green">Ready</span> : <span className="badge amber">Fallback / Missing</span>}
                  </div>
                  <div className="small muted mono" style={{ wordBreak: 'break-all' }}>
                    {info.version || info.path || info.note || (info.available ? 'detected' : 'not found')}
                  </div>
                </div>
              ))}
            </div>
            <div className="small muted" style={{ marginTop: 10 }}>
              Data folder: <span className="mono">{sys.dataDir}</span> · Server binds to 127.0.0.1 only. Ollama is intentionally not used anywhere in this application.
            </div>
          </div>
        )}

        {(design || sec || ints) && (
          <div className="card" style={{ marginTop: 18 }}>
            <div className="panel-title">
              <h3>🎨 Design &amp; Skills</h3>
              <span className="badge blue">{ints?.count || (ints?.integrations?.length ?? 0)} integrated skill repos</span>
            </div>

            <div className="grid three">
              {(ints?.integrations || []).map((it) => (
                <div key={it.id} className="card flat" style={{ background: 'var(--surface-3)', padding: 12 }}>
                  <div className="panel-title" style={{ marginBottom: 6 }}>
                    <b style={{ fontSize: 14 }}>{it.name}</b>
                    <span className={`badge ${it.active ? 'green' : 'gray'}`}>{it.active ? 'active' : 'off'}</span>
                  </div>
                  <div className="small muted" style={{ marginBottom: 6 }}>{it.kind}</div>
                  <ul className="small" style={{ margin: 0, paddingLeft: 16, lineHeight: 1.5 }}>
                    {it.used.map((u, i) => (
                      <li key={i}>{u}</li>
                    ))}
                  </ul>
                  <div className="small muted" style={{ marginTop: 6 }}>Not used: {it.excluded.join('; ')}</div>
                </div>
              ))}
            </div>

            {design && (
              <>
                <div className="divider" />
                <div className="grid two">
                  <div>
                    <span className="eyebrow">Design tokens (DESIGN.md · /api/design)</span>
                    <div className="small muted" style={{ marginBottom: 8 }}>{design.tokens?.atmosphere}</div>
                    <div className="row tight" style={{ gap: 6 }}>
                      {Object.entries(design.tokens?.colors || {})
                        .filter(([k, v]) => !k.startsWith('light') && !String(v).includes('gradient'))
                        .map(([k, v]) => (
                          <span key={k} title={`${k}: ${v}`} className="small" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: 'var(--surface-3)', borderRadius: 999, padding: '3px 9px 3px 4px' }}>
                            <i style={{ width: 14, height: 14, borderRadius: 999, background: v, border: '1px solid var(--border-soft)', display: 'inline-block' }} />
                            {k}
                          </span>
                        ))}
                    </div>
                    <div className="small muted" style={{ marginTop: 8 }}>
                      Type: serif display + humanist sans + mono keys · radius {design.tokens?.shape?.radius} · motion {design.tokens?.motion?.fast}/{design.tokens?.motion?.standard} · micro-motion {String(design.tokens?.motion?.micro || '').slice(0, 60)}…
                    </div>
                  </div>
                  <div>
                    <span className="eyebrow">Guardrails (stitch-skills taste-design)</span>
                    <ul className="small" style={{ margin: 0, paddingLeft: 16, lineHeight: 1.6 }}>
                      {(design.guardrails || []).map((g) => (
                        <li key={g.id}>{g.rule}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </>
            )}

            {sec && (
              <>
                <div className="divider" />
                <span className="eyebrow">Security audit (Claude-BugHunter bug classes)</span>
                <dl className="kv" style={{ fontSize: 13 }}>
                  {sec.audit.map((a) => (
                    <React.Fragment key={a.id}>
                      <dt>{a.class}</dt>
                      <dd>{a.control}</dd>
                    </React.Fragment>
                  ))}
                </dl>
                <div className="small muted">
                  Rate limits: {sec.limits?.apiPerMinute}/min API · {sec.limits?.aiPerMinute}/min AI · JSON ≤ {Math.round((sec.limits?.jsonBytes || 0) / 1024)} KB · uploads ≤ {Math.round((sec.limits?.uploadBytes || 0) / 1024 / 1024)} MB
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
