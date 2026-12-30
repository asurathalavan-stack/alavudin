import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../main.jsx';

const EMPTY_CLONE = {
  baseStyle: 'arabian-night',
  name: '',
  description: '',
  accent: '#f6c453',
  glow: '#3ba7ff',
  sky0: '#0b132b',
  sky1: '#1c2541',
  sky2: '#3a506b',
  ink: '#ffffff',
  paper: '#fbfaf6',
};

export default function StylesPage() {
  const { toast } = useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [styles, setStyles] = useState([]);
  const [total, setTotal] = useState(0);
  const [cat, setCat] = useState('All');
  const [engineFilter, setEngineFilter] = useState('all');
  const [aspect, setAspect] = useState('16:9');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(null);
  const [clone, setClone] = useState(null); // style being cloned ("Make it yours")
  const [form, setForm] = useState(EMPTY_CLONE);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const r = await api('/api/styles');
    setStyles(r.styles || []);
    setTotal(r.total || 0);
  };

  useEffect(() => {
    load().catch((e) => toast('Could not load styles: ' + e.message, 'error'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cats = useMemo(() => {
    const hasCustom = styles.some((s) => s.custom);
    const hasLemo = styles.some((s) => s.lemo);
    const set = new Set(styles.map((s) => s.category));
    const list = ['All'];
    if (hasCustom) list.push('My Styles');
    if (hasLemo) list.push('Lemo Library');
    list.push('Built-in');
    styles
      .filter((s) => !s.custom)
      .map((s) => s.category)
      .forEach((c) => {
        if (!list.includes(c)) list.push(c);
      });
    set.forEach((c) => {
      if (!list.includes(c)) list.push(c);
    });
    return list;
  }, [styles]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return styles.filter((s) => {
      if (engineFilter !== 'all' && s.engine !== engineFilter) return false;
      if (cat === 'My Styles' && !s.custom) return false;
      if (cat === 'Lemo Library' && !s.lemo) return false;
      if (cat === 'Built-in' && (s.lemo || s.custom)) return false;
      if (cat !== 'All' && cat !== 'My Styles' && cat !== 'Lemo Library' && cat !== 'Built-in' && s.category !== cat) return false;
      if (!needle) return true;
      const hay = [s.name, s.description, s.category, s.engine, s.mode, s.variant, s.cn, (s.uses || []).join(' '), s.sampleFilm || ''].join(' ').toLowerCase();
      return hay.includes(needle);
    });
  }, [styles, cat, engineFilter, q]);

  const focus = params.get('style');
  const counts = useMemo(
    () => ({
      builtin: styles.filter((s) => !s.lemo && !s.custom).length,
      lemo: styles.filter((s) => s.lemo).length,
      custom: styles.filter((s) => s.custom).length,
    }),
    [styles],
  );

  const useStyle = async (s) => {
    setBusy(s.id);
    try {
      const p = await api('/api/projects', { method: 'POST', body: { title: '', style: s.id, aspect, durationTarget: 60 } });
      navigate(`/studio/${p.id}?tab=script&fresh=1`);
      toast(`New project started with ${s.name} — describe your idea to begin.`, 'success');
    } catch (e) {
      toast('Could not create project: ' + e.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const openClone = (s) => {
    const p = s.palette || {};
    setClone(s);
    setForm({
      ...EMPTY_CLONE,
      baseStyle: s.id,
      name: `${s.name} — My Remix`,
      description: `A custom remix of ${s.name} with your own palette.`,
      accent: p.accent || EMPTY_CLONE.accent,
      glow: p.glow || EMPTY_CLONE.glow,
      sky0: p.sky?.[0] || EMPTY_CLONE.sky0,
      sky1: p.sky?.[1] || EMPTY_CLONE.sky1,
      sky2: p.sky?.[2] || EMPTY_CLONE.sky2,
      ink: p.ink || EMPTY_CLONE.ink,
      paper: p.paper || EMPTY_CLONE.paper,
    });
  };

  const saveClone = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast('Give your style a name.', 'error');
    setSaving(true);
    try {
      const r = await api('/api/styles/custom', {
        method: 'POST',
        body: {
          baseStyle: form.baseStyle,
          name: form.name.trim(),
          description: form.description.trim(),
          palette: {
            accent: form.accent,
            glow: form.glow,
            sky: [form.sky0, form.sky1, form.sky2],
            ink: form.ink,
            paper: form.paper,
          },
        },
      });
      await load();
      setClone(null);
      toast(`Custom style “${r.style.name}” saved to My Styles.`, 'success');
    } catch (err) {
      toast('Could not save style: ' + err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const removeCustom = async (s) => {
    if (!window.confirm(`Delete custom style “${s.name}”? Projects already using it will fall back to Arabian Night.`)) return;
    try {
      await api(`/api/styles/custom/${s.id}`, { method: 'DELETE' });
      await load();
      toast('Custom style deleted.', 'success');
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const setField = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="page">
      <div className="container">
        <div className="page-head">
          <div>
            <span className="eyebrow">Video Style Library</span>
            <h1>Video Styles</h1>
            <p className="sub">
              <b>{total}</b> styles you can render today — {counts.builtin} built-in + {counts.lemo} imported from your local lemo library
              {counts.custom ? ` + ${counts.custom} custom` : ''}. Every preview image is rendered live by the style&apos;s own WebGL / Canvas engine, and any style can be remixed into your
              own palette with <b>Make it yours</b>.
            </p>
          </div>
          <div className="row tight">
            <label className="small muted">Aspect</label>
            <select className="select" style={{ width: 110 }} value={aspect} onChange={(e) => setAspect(e.target.value)}>
              <option value="16:9">16:9</option>
              <option value="9:16">9:16</option>
              <option value="1:1">1:1</option>
            </select>
          </div>
        </div>

        <div className="styles-hero-bar">
          <div className="styles-hero-meta">
            <span className="engine-pill">✓ 100% Free</span>
            <span className="engine-pill">✓ Offline Code Render</span>
            <span className="engine-pill">✓ Zero Watermark</span>
          </div>
          <div className="row tight" role="group" aria-label="Filter by render engine">
            {[
              ['all', 'All Engines'],
              ['hyperframes', '⚡ HyperFrames'],
              ['webgl', '🧊 Three.js 3D'],
              ['canvas', '🎨 Canvas / Lemo'],
            ].map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`btn btn-xs ${engineFilter === val ? 'btn-primary' : ''}`}
                onClick={() => setEngineFilter(val)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="filters">
          {cats.map((c) => (
            <button
              key={c}
              className={`chip ${cat === c ? 'active' : ''}`}
              onClick={() => setCat(c)}
              style={{ color: cat === c ? '#1d1503' : 'var(--ink)', background: cat === c ? undefined : 'var(--surface-3)' }}
            >
              {c}
            </button>
          ))}
          <input className="input" style={{ width: 240, marginLeft: 'auto' }} placeholder="Search 115 styles, uses, films…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="small muted" style={{ marginBottom: 12 }}>
          Showing {visible.length} of {total} styles{cat !== 'All' ? ` · ${cat}` : ''}
          {q.trim() ? ` · “${q.trim()}”` : ''}
        </div>

        {!styles.length ? (
          <div className="empty">
            <span className="spinner" /> Loading styles…
          </div>
        ) : (
          <div className="grid three">
            {visible.map((s) => (
              <div key={s.id} className="card style-card" style={focus === s.id ? { borderColor: 'var(--gold)', boxShadow: '0 0 0 2px var(--gold-soft)' } : undefined}>
                <div style={{ position: 'relative' }}>
                  <img className="style-thumb" loading="lazy" src={`/api/styles/${s.id}/preview?aspect=${aspect}`} alt={`${s.name} live preview`} />
                  {s.custom ? <span className="badge green" style={{ position: 'absolute', left: 8, top: 8 }}>My Style</span> : null}
                  {s.lemo ? <span className="badge" style={{ position: 'absolute', left: 8, top: 8 }}>Lemo #{s.num}</span> : null}
                </div>
                <div className="style-body">
                  <div className="panel-title" style={{ margin: 0 }}>
                    <h3>
                      {s.name}
                      {s.cn ? <span className="small muted" style={{ fontWeight: 400, marginLeft: 6 }}>{s.cn}</span> : null}
                    </h3>
                    <span className="row tight" style={{ gap: 4 }}>
                      {s.code ? <span className="badge blue">{s.code}</span> : null}
                      <span className={`badge ${s.lemo ? 'blue' : s.custom ? 'green' : 'gray'}`}>{s.category}</span>
                    </span>
                  </div>
                  <div className="desc">{s.description}</div>
                  {s.uses?.length ? (
                    <div className="small muted">
                      <b>Best for:</b> {s.uses.join(' · ')}
                    </div>
                  ) : null}
                  {s.sampleFilm ? (
                    <div className="small muted">
                      <b>Sample film:</b> {s.sampleFilm}
                    </div>
                  ) : null}
                  <div className="row tight" style={{ justifyContent: 'space-between' }}>
                    <span className="badge blue">
                      {s.tool ? 'Inkplainer Whiteboard Studio' : s.engine === 'webgl' ? 'WebGL 3D engine' : s.engine === 'hyperframes' ? `HyperFrames · ${s.inspiredBy || s.variant}` : `Canvas 2D · ${s.mode || 'default'}`}
                    </span>
                    <span className="swatches" title="Palette">
                      <i style={{ background: s.palette?.accent }} />
                      <i style={{ background: s.palette?.glow }} />
                      <i style={{ background: s.palette?.sky?.[0] || s.palette?.paper || '#0a1f4a' }} />
                      <i style={{ background: s.palette?.sky?.[2] || s.palette?.ink || '#12306b' }} />
                    </span>
                  </div>
                  <div className="row tight" style={{ marginTop: 4 }}>
                    <button className="btn btn-primary btn-sm grow" disabled={busy === s.id} onClick={() => useStyle(s)}>
                      {busy === s.id ? <span className="spinner" /> : '✨'} Use this style
                    </button>
                    {s.tool ? (
                      <button className="btn btn-sm" onClick={() => navigate(s.tool)} title="Open the Inkplainer whiteboard tool">
                        ✏️ Open tool
                      </button>
                    ) : null}
                    <button className="btn btn-sm" onClick={() => openClone(s)} title="Clone this style with your own name and palette">
                      🎨 Make it yours
                    </button>
                    {s.custom ? (
                      <button className="btn btn-sm btn-danger" onClick={() => removeCustom(s)} title="Delete custom style">
                        ×
                      </button>
                    ) : null}
                  </div>
                  <div className="small muted">
                    Aspects: {(s.aspects || []).join(' · ')}
                    {s.inspiredBy ? ` · ${s.inspiredBy}` : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        {styles.length > 0 && !visible.length && (
          <div className="empty">
            <h3>No styles match</h3>
            <p>Try another category or clear the search.</p>
          </div>
        )}
      </div>

      {clone && (
        <div className="modal-back" onClick={(e) => e.target === e.currentTarget && setClone(null)}>
          <form className="modal" onSubmit={saveClone} style={{ width: 'min(680px, 96vw)' }}>
            <div className="panel-title">
              <h2>🎨 Make {clone.name} your own</h2>
              <button type="button" className="icon-btn" onClick={() => setClone(null)} aria-label="Close">✕</button>
            </div>
            <div className="row">
              <div className="field" style={{ flex: '1 1 260px' }}>
                <label>Your style name *</label>
                <input className="input" value={form.name} onChange={setField('name')} maxLength={60} placeholder="e.g. Midnight Gold" />
              </div>
              <div className="field" style={{ flex: '1 1 200px' }}>
                <label>Engine cloned from</label>
                <select className="select" value={form.baseStyle} onChange={setField('baseStyle')}>
                  {styles.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.category})</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field">
              <label>Description</label>
              <input className="input" value={form.description} onChange={setField('description')} maxLength={260} />
            </div>
            <div className="eyebrow" style={{ marginBottom: 6 }}>Palette</div>
            <div className="row">
              {[
                ['accent', 'Accent'],
                ['glow', 'Glow'],
                ['sky0', 'Sky dark'],
                ['sky1', 'Sky mid'],
                ['sky2', 'Sky light'],
                ['ink', 'Ink'],
                ['paper', 'Paper'],
              ].map(([k, label]) => (
                <div className="field" key={k} style={{ flex: '1 1 86px' }}>
                  <label className="small">{label}</label>
                  <input type="color" value={form[k]} onChange={setField(k)} style={{ width: '100%', height: 36, padding: 2, background: 'var(--surface-3)', border: '1px solid var(--border)', borderRadius: 8 }} />
                  <span className="small muted">{form[k]}</span>
                </div>
              ))}
            </div>
            <div className="row tight" style={{ marginTop: 12, justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={() => setClone(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? <span className="spinner" /> : '💾'} Save custom style
              </button>
            </div>
            <div className="small muted" style={{ marginTop: 8 }}>
              Your style reuses the {clone.engine === 'webgl' ? 'WebGL' : 'Canvas 2D'} renderer of the base style and stores only your palette in the local library — previews are still rendered live in code.
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
