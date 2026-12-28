import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api, streamChat } from '../api.js';
import { useApp } from '../main.jsx';

export default function ChatPage() {
  const { t, settings, toast, refreshSettings } = useApp();
  const [chats, setChats] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState('');
  const [error, setError] = useState('');
  const abortRef = useRef(null);
  const msgsRef = useRef(null);

  const active = settings?.activeProvider;
  const info = active ? settings?.providers?.[active] : null;

  const loadChats = useCallback(async () => {
    try {
      const r = await api('/api/chats');
      setChats(r.chats || []);
    } catch (e) {
      toast('Could not load chats: ' + e.message, 'error');
    }
  }, [toast]);

  useEffect(() => {
    loadChats();
    api('/api/projects')
      .then((r) => setProjects(r.projects || []))
      .catch(() => {});
    return () => abortRef.current?.abort();
  }, [loadChats]);

  useEffect(() => {
    if (msgsRef.current) msgsRef.current.scrollTop = msgsRef.current.scrollHeight;
  }, [messages]);

  const openChat = async (id) => {
    if (busy) return;
    try {
      const c = await api(`/api/chats/${id}`);
      setActiveId(c.id);
      setMessages(c.messages || []);
      setError('');
      if (c.projectId) setProjectId(c.projectId);
    } catch (e) {
      toast('Could not open chat: ' + e.message, 'error');
    }
  };

  const newChat = () => {
    if (busy) return;
    setActiveId(null);
    setMessages([]);
    setError('');
  };

  const removeChat = async (id) => {
    try {
      await api(`/api/chats/${id}`, { method: 'DELETE' });
      if (id === activeId) newChat();
      loadChats();
    } catch (e) {
      toast('Delete failed: ' + e.message, 'error');
    }
  };

  const send = async (textOverride) => {
    const text = String(textOverride ?? input).trim();
    if (!text || busy) return;
    setInput('');
    setError('');
    const next = [...messages, { role: 'user', content: text }];
    setMessages([...next, { role: 'assistant', content: '' }]);
    setBusy(true);
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      await streamChat({
        messages: next.map(({ role, content }) => ({ role, content })),
        projectId: projectId || undefined,
        chatId: activeId || undefined,
        signal: ac.signal,
        onDelta: (piece) => {
          setMessages((m) => {
            const copy = m.slice();
            const last = copy[copy.length - 1];
            if (last && last.role === 'assistant') copy[copy.length - 1] = { ...last, content: last.content + piece };
            return copy;
          });
        },
        onDone: (j) => {
          if (j.chatId) setActiveId(j.chatId);
          loadChats();
        },
        onError: (msg) => {
          setError(msg);
          // drop the empty assistant bubble if nothing arrived
          setMessages((m) => {
            const last = m[m.length - 1];
            if (last && last.role === 'assistant' && !last.content) return m.slice(0, -1);
            return m;
          });
        },
      });
    } catch (e) {
      setError(e.message || String(e));
      setMessages((m) => {
        const last = m[m.length - 1];
        if (last && last.role === 'assistant' && !last.content) return m.slice(0, -1);
        return m;
      });
    } finally {
      setBusy(false);
      abortRef.current = null;
      refreshSettings();
    }
  };

  const stop = () => abortRef.current?.abort();

  const quick = [
    'Brainstorm 5 viral video ideas about a small robot learning a new skill.',
    'Write a 60-second narration about a city skyline waking up at dawn.',
    'Suggest 3 scene hooks that keep viewers watching.',
    'Turn this into a shot list: a product launch teaser for a new smart speaker.',
  ];

  return (
    <div className="page" style={{ paddingBottom: 24 }}>
      <div className="container">
        <div className="page-head" style={{ marginBottom: 14 }}>
          <div>
            <span className="eyebrow">Creative Director</span>
            <h1>{t('chat')}</h1>
            <p className="sub">
              Chat with your selected AI provider{info ? ` (${info.label}${info.model ? ' · ' + info.model : ''})` : ''}. Scripts and ideas you craft here can be pasted straight into a Studio project.
              {info && !info.hasKey && !info.keyOptional ? ' Add an API key in Admin → API Settings to start.' : ''}
            </p>
          </div>
          <div className="row tight">
            <select className="select" style={{ width: 220 }} value={projectId} onChange={(e) => setProjectId(e.target.value)} title="Give the AI a project's context">
              <option value="">No project context</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  🎬 {p.title}
                </option>
              ))}
            </select>
            <button className="btn btn-primary" onClick={newChat} disabled={busy}>
              ＋ New Chat
            </button>
          </div>
        </div>

        <div className="chat-layout">
          <aside className="chat-side card" style={{ padding: 12 }}>
            <div className="eyebrow" style={{ margin: '2px 4px 4px' }}>
              History
            </div>
            <div className="chat-list">
              {!chats.length && <div className="small muted" style={{ padding: 8 }}>No saved chats yet.</div>}
              {chats.map((c) => (
                <div key={c.id} className={`chat-item ${activeId === c.id ? 'active' : ''}`} style={{ display: 'flex', gap: 6, alignItems: 'center' }} onClick={() => openChat(c.id)}>
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.title || 'Chat'}</span>
                  <button
                    className="btn btn-xs btn-danger"
                    title="Delete chat"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeChat(c.id);
                    }}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </aside>

          <section className="card chat-main">
            <div className="chat-msgs" ref={msgsRef}>
              {!messages.length && (
                <div className="empty" style={{ margin: 'auto 0' }}>
                  <h3>✨ Ask the Creative Director</h3>
                  <p>Ideas, full narrations, scene breakdowns, titles, thumbnails — the assistant knows your Studio projects when you pick one above.</p>
                </div>
              )}
              {messages.map((m, i) => (
                <div key={i} className={`msg ${m.role}`}>
                  {m.content || (busy && i === messages.length - 1 ? <span className="spinner" /> : '')}
                </div>
              ))}
              {error && (
                <div className="msg system" style={{ borderColor: 'rgba(255,107,107,0.6)', color: '#ffb3b3' }}>
                  ⚠️ {error}
                </div>
              )}
            </div>
            <div className="quick-actions">
              {quick.map((q) => (
                <button key={q} className="btn btn-xs" disabled={busy} onClick={() => send(q)}>
                  {q.length > 48 ? q.slice(0, 46) + '…' : q}
                </button>
              ))}
            </div>
            <form
              className="chat-input"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <textarea
                className="textarea"
                placeholder={info && !info.hasKey && !info.keyOptional ? 'Add an API key in Admin → API Settings…' : 'Ask for an idea, script or scene plan… (Enter to send, Shift+Enter for newline)'}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                disabled={busy}
              />
              {busy ? (
                <button type="button" className="btn btn-danger" onClick={stop}>
                  ⏹ Stop
                </button>
              ) : (
                <button type="submit" className="btn btn-primary" disabled={!input.trim()}>
                  Send ✨
                </button>
              )}
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
