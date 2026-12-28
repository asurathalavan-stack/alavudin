import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../main.jsx';

const EMPTY = { name: '', role: 'supporting', appearance: '', face: '', outfit: '', outfitColor: '#7c3aed', skinTone: '#d9a066', hairColor: '#1f1300', voice: '', personality: '', heightFactor: 1 };

export default function CharactersTab({ project, onPatched }) {
  const { toast } = useApp();
  const [chars, setChars] = useState(project.characters || []);
  const [lib, setLib] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showLib, setShowLib] = useState(false);

  useEffect(() => {
    setChars(project.characters || []);
    setDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  const loadLib = async () => {
    try {
      const r = await api('/api/characters');
      setLib(r.characters || []);
      setShowLib(true);
    } catch (e) {
      toast('Could not load character library: ' + e.message, 'error');
    }
  };

  const upd = (i, key, val) => {
    setChars((c) => c.map((x, idx) => (idx === i ? { ...x, [key]: val } : x)));
    setDirty(true);
  };
  const add = () => {
    setChars((c) => [...c, { ...EMPTY }]);
    setDirty(true);
  };
  const remove = (i) => {
    setChars((c) => c.filter((_, idx) => idx !== i));
    setDirty(true);
  };
  const importChar = (c) => {
    if (chars.some((x) => x.name.toLowerCase() === c.name.toLowerCase())) return toast(`“${c.name}” is already in this project.`, 'info', 2200);
    setChars((x) => [...x, { ...EMPTY, ...c, id: undefined }]);
    setDirty(true);
    toast(`Imported ${c.name}. Press Save Characters to apply.`, 'success', 2600);
  };

  const save = async () => {
    const clean = chars.map((c) => ({ ...c, name: String(c.name || '').trim() || 'Unnamed' }));
    if (new Set(clean.map((c) => c.name.toLowerCase())).size !== clean.length) return toast('Character names must be unique inside a project.', 'error');
    setBusy(true);
    try {
      const p = await api(`/api/projects/${project.id}`, { method: 'PATCH', body: { characters: clean } });
      setChars(p.characters || []);
      setDirty(false);
      onPatched?.(p);
      toast(`${p.characters.length} character(s) saved — continuity sheet applies to future scene renders and scripts.`, 'success', 3600);
    } catch (e) {
      toast('Save failed: ' + e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveToLib = async () => {
    if (!chars.length) return toast('No characters to save.', 'info');
    setBusy(true);
    try {
      let n = 0;
      const updated = [...chars];
      for (let idx = 0; idx < updated.length; idx++) {
        const c = updated[idx];
        const body = { ...c, name: String(c.name || '').trim() || 'Unnamed' };
        if ((c.id || '').startsWith('lib')) {
          await api(`/api/characters/${c.id}`, { method: 'PATCH', body });
        } else {
          const created = await api('/api/characters', { method: 'POST', body });
          if (created?.id) updated[idx] = { ...c, id: created.id };
        }
        n++;
      }
      setChars(updated);
      toast(`${n} character(s) saved to the reusable Character Library.`, 'success');
      if (showLib) loadLib();
    } catch (e) {
      toast('Library save failed: ' + e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="queue-bar" style={{ background: 'var(--surface-3)' }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <b>🧑‍🎤 Character Continuity Library</b>
          <div className="small muted">Recurring characters keep the same outfit colours, skin, hair and proportions in every scene where they appear. Character names used in a scene are matched here automatically.</div>
        </div>
        <button className="btn btn-sm" onClick={add} disabled={busy}>＋ Add character</button>
        <button className="btn btn-sm" onClick={loadLib} disabled={busy}>📚 Import from library</button>
        <button className="btn btn-sm" onClick={saveToLib} disabled={busy || !chars.length}>💾 Save to library</button>
        <button className="btn btn-primary btn-sm" onClick={save} disabled={busy || !dirty}>{busy ? <span className="spinner" /> : '💾'} Save characters{dirty ? ' *' : ''}</button>
      </div>

      {showLib && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="panel-title">
            <h3>📚 Reusable Character Library</h3>
            <button className="btn btn-sm" onClick={() => setShowLib(false)}>Close</button>
          </div>
          {!lib.length ? (
            <div className="small muted">Library is empty. Generate a script or press “Save to library” to store characters here.</div>
          ) : (
            <div className="grid three" style={{ gap: 10 }}>
              {lib.map((c) => (
                <div key={c.id} className="char-card" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <span className="char-swatch" style={{ background: c.outfitColor, color: '#fff', textShadow: '0 1px 3px rgba(0,0,0,0.6)' }}>{String(c.name || '?').slice(0, 1).toUpperCase()}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b>{c.name}</b> <span className="badge gray">{c.role}</span>
                    <div className="small muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.outfit || c.appearance || '—'}</div>
                  </div>
                  <button className="btn btn-xs btn-primary" onClick={() => importChar(c)}>Import</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {!chars.length && (
        <div className="empty">
          <h3>No recurring characters yet</h3>
          <p>Generate a script and AI will cast the characters, or add / import one here to keep a consistent look across scenes.</p>
          <button className="btn btn-primary" onClick={add}>＋ Add your first character</button>
        </div>
      )}

      <div className="grid" style={{ gap: 14 }}>
        {chars.map((c, i) => (
          <div key={c.id || i} className="card">
            <div className="panel-title">
              <div className="row tight" style={{ alignItems: 'center' }}>
                <span className="char-swatch" style={{ background: c.outfitColor, color: '#fff', textShadow: '0 1px 3px rgba(0,0,0,0.6)' }} title="Outfit colour swatch">
                  {String(c.name || '?').slice(0, 1).toUpperCase()}
                </span>
                <span className="badge">{c.role}</span>
                <b>{c.name || 'Unnamed character'}</b>
              </div>
              <button className="btn btn-xs btn-danger" onClick={() => remove(i)} disabled={busy}>Remove</button>
            </div>
            <div className="row">
              <div className="field" style={{ flex: '1 1 200px' }}>
                <label>Name</label>
                <input className="input" value={c.name} onChange={(e) => upd(i, 'name', e.target.value)} placeholder="e.g. Amina" />
              </div>
              <div className="field" style={{ flex: '0 1 170px' }}>
                <label>Role</label>
                <select className="select" value={c.role} onChange={(e) => upd(i, 'role', e.target.value)}>
                  <option value="protagonist">protagonist</option>
                  <option value="antagonist">antagonist</option>
                  <option value="supporting">supporting</option>
                </select>
              </div>
              <div className="field" style={{ flex: '0 1 130px' }}>
                <label>Height factor</label>
                <input className="input" type="number" step="0.01" min="0.8" max="1.25" value={c.heightFactor} onChange={(e) => upd(i, 'heightFactor', Math.min(1.25, Math.max(0.8, Number(e.target.value) || 1)))} />
              </div>
            </div>
            <div className="row">
              <div className="field" style={{ flex: '1 1 260px' }}>
                <label>Appearance / body &amp; proportions</label>
                <textarea className="textarea" rows={2} value={c.appearance || ''} onChange={(e) => upd(i, 'appearance', e.target.value)} placeholder="e.g. tall slender young woman, confident posture" />
              </div>
              <div className="field" style={{ flex: '1 1 200px' }}>
                <label>Face</label>
                <input className="input" value={c.face || ''} onChange={(e) => upd(i, 'face', e.target.value)} placeholder="oval face, bright brown eyes" />
              </div>
              <div className="field" style={{ flex: '1 1 200px' }}>
                <label>Outfit</label>
                <input className="input" value={c.outfit || ''} onChange={(e) => upd(i, 'outfit', e.target.value)} placeholder="violet shawl, gold sash" />
              </div>
            </div>
            <div className="row">
              <div className="field" style={{ flex: '0 1 130px' }}>
                <label>Outfit colour</label>
                <div className="row tight">
                  <input type="color" className="color-input" value={c.outfitColor || '#7c3aed'} onChange={(e) => upd(i, 'outfitColor', e.target.value)} />
                  <span className="small mono muted">{c.outfitColor}</span>
                </div>
              </div>
              <div className="field" style={{ flex: '0 1 130px' }}>
                <label>Skin tone</label>
                <div className="row tight">
                  <input type="color" className="color-input" value={c.skinTone || '#d9a066'} onChange={(e) => upd(i, 'skinTone', e.target.value)} />
                  <span className="small mono muted">{c.skinTone}</span>
                </div>
              </div>
              <div className="field" style={{ flex: '0 1 130px' }}>
                <label>Hair colour</label>
                <div className="row tight">
                  <input type="color" className="color-input" value={c.hairColor || '#1f1300'} onChange={(e) => upd(i, 'hairColor', e.target.value)} />
                  <span className="small mono muted">{c.hairColor}</span>
                </div>
              </div>
              <div className="field" style={{ flex: '1 1 180px' }}>
                <label>Voice tone (for the AI writer)</label>
                <input className="input" value={c.voice || ''} onChange={(e) => upd(i, 'voice', e.target.value)} placeholder="warm, brave, youthful" />
              </div>
              <div className="field" style={{ flex: '1 1 200px' }}>
                <label>Personality</label>
                <input className="input" value={c.personality || ''} onChange={(e) => upd(i, 'personality', e.target.value)} placeholder="curious, kind, stubborn" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
