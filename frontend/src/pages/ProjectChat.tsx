import { FormEvent, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import TopBar from '../components/TopBar';
import {
  apiGet,
  apiPatch,
  apiDelete,
  apiUpload,
  streamChat,
} from '../api/client';
import { friendlyError } from '../api/errors';

interface Project {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  prompts: string[];
  model: string;
}
interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
}
interface FileItem {
  id: string;
  filename: string;
  size: number;
  hasText: boolean;
}

export default function ProjectChat() {
  const { id = '' } = useParams();
  const nav = useNavigate();

  const [project, setProject] = useState<Project | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);

  // editable settings
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [promptsText, setPromptsText] = useState('');
  const [model, setModel] = useState('');

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function scrollToBottom() {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
    });
  }

  async function loadAll() {
    const [pRes, mRes, fRes] = await Promise.all([
      apiGet<{ project: Project }>(`/projects/${id}`),
      apiGet<{ messages: ChatMsg[] }>(`/projects/${id}/messages`),
      apiGet<{ files: FileItem[] }>(`/projects/${id}/files`),
    ]);
    if (pRes.type !== 'SUCCESS') {
      nav('/');
      return;
    }
    const p = pRes.payload.project;
    setProject(p);
    setName(p.name);
    setDescription(p.description);
    setSystemPrompt(p.systemPrompt);
    setPromptsText((p.prompts || []).join('\n'));
    setModel(p.model);
    if (mRes.type === 'SUCCESS')
      setMessages(
        mRes.payload.messages.map((m: any) => ({ role: m.role, content: m.content })),
      );
    if (fRes.type === 'SUCCESS') setFiles(fRes.payload.files);
    scrollToBottom();
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await apiPatch<{ project: Project }>(`/projects/${id}`, {
      name,
      description,
      systemPrompt,
      prompts: promptsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      model,
    });
    if (res.type === 'SUCCESS') {
      setProject(res.payload.project);
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1500);
    } else {
      setError(friendlyError(String(res.payload)));
    }
  }

  async function onSend(e: FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setError(null);
    setInput('');
    setSending(true);

    setMessages((prev) => [
      ...prev,
      { role: 'user', content: text },
      { role: 'assistant', content: '' },
    ]);
    scrollToBottom();

    const result = await streamChat(id, text, (token) => {
      setMessages((prev) => {
        const next = [...prev];
        next[next.length - 1] = {
          role: 'assistant',
          content: next[next.length - 1].content + token,
        };
        return next;
      });
      scrollToBottom();
    });

    setSending(false);
    if (!result.ok) {
      setError(friendlyError(result.error));
      // drop the empty assistant placeholder if nothing streamed
      setMessages((prev) => {
        const next = [...prev];
        if (next.length && next[next.length - 1].content === '') next.pop();
        return next;
      });
    } else {
      // ensure final content matches server's full text
      setMessages((prev) => {
        const next = [...prev];
        next[next.length - 1] = { role: 'assistant', content: result.content };
        return next;
      });
    }
    scrollToBottom();
  }

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    const res = await apiUpload<{ file: FileItem }>(`/projects/${id}/files`, file);
    if (res.type === 'SUCCESS') {
      setFiles((prev) => [res.payload.file, ...prev]);
    } else {
      setError(friendlyError(String(res.payload)));
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function removeFile(fileId: string) {
    const res = await apiDelete(`/projects/${id}/files/${fileId}`);
    if (res.type === 'SUCCESS') setFiles((prev) => prev.filter((f) => f.id !== fileId));
  }

  async function deleteProject() {
    if (!confirm('Delete this project and all its chats?')) return;
    const res = await apiDelete(`/projects/${id}`);
    if (res.type === 'SUCCESS') nav('/');
  }

  if (!project) return <div className="center muted">Loading…</div>;

  return (
    <>
      <TopBar />
      <div className="chat-layout">
        {/* Sidebar: settings + files */}
        <div className="sidebar">
          <form className="card" onSubmit={saveSettings}>
            <h4>Agent settings</h4>
            <div className="field">
              <label className="label">Name</label>
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="label">Description</label>
              <input
                className="input"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="label">System prompt</label>
              <textarea
                className="textarea"
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="label">Prompts (one per line)</label>
              <textarea
                className="textarea"
                value={promptsText}
                onChange={(e) => setPromptsText(e.target.value)}
                placeholder="Always answer concisely.&#10;Cite the uploaded docs."
              />
              <div className="hint">
                Reusable instructions appended to the system prompt.
              </div>
            </div>
            <div className="field">
              <label className="label">Model (optional)</label>
              <input
                className="input"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="defaults to server model"
              />
            </div>
            <div className="row">
              <button className="btn sm" type="submit">
                {savedFlash ? 'Saved ✓' : 'Save'}
              </button>
              <span className="spacer" />
              <button
                type="button"
                className="btn danger sm"
                onClick={deleteProject}
              >
                Delete
              </button>
            </div>
          </form>

          <div className="card">
            <h4>Files</h4>
            <input
              ref={fileInputRef}
              type="file"
              onChange={onUpload}
              accept=".txt,.md,.csv,.json,.log,.pdf,text/*,application/pdf,application/json"
              style={{ fontSize: 13 }}
            />
            <div className="hint">Text or PDF — injected into chat context.</div>
            <div style={{ marginTop: 10 }}>
              {files.length === 0 && (
                <div className="muted" style={{ fontSize: 13 }}>
                  No files uploaded.
                </div>
              )}
              {files.map((f) => (
                <div className="file-row" key={f.id}>
                  <span className="fname" title={f.filename}>
                    {f.filename}
                  </span>
                  <span className="row">
                    {f.hasText ? (
                      <span className="tag">indexed</span>
                    ) : (
                      <span className="muted" style={{ fontSize: 11 }}>
                        no text
                      </span>
                    )}
                    <button
                      className="btn ghost sm"
                      onClick={() => removeFile(f.id)}
                    >
                      ✕
                    </button>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Chat panel */}
        <div className="chat-panel">
          <div className="chat-messages" ref={scrollRef}>
            {messages.length === 0 && (
              <div className="muted" style={{ margin: 'auto', textAlign: 'center' }}>
                Send a message to start chatting with <b>{project.name}</b>.
              </div>
            )}
            {messages.map((m, i) => {
              const typing =
                m.role === 'assistant' &&
                sending &&
                !m.content &&
                i === messages.length - 1;
              return (
                <div key={i} className={`bubble ${m.role}${typing ? ' typing' : ''}`}>
                  {m.content ? (
                    m.content
                  ) : typing ? (
                    <>
                      <span />
                      <span />
                      <span />
                    </>
                  ) : (
                    ''
                  )}
                </div>
              );
            })}
          </div>
          {error && (
            <div className="alert" style={{ margin: '0 14px' }}>
              {error}
            </div>
          )}
          <form className="chat-input" onSubmit={onSend}>
            <textarea
              className="textarea"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  onSend(e as any);
                }
              }}
              placeholder="Type a message… (Enter to send, Shift+Enter for newline)"
            />
            <button className="btn" disabled={sending || !input.trim()}>
              {sending ? '…' : 'Send'}
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
