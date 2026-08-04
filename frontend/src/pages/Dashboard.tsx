import { FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import TopBar from '../components/TopBar';
import { apiGet, apiPost } from '../api/client';
import { friendlyError } from '../api/errors';

interface Project {
  id: string;
  name: string;
  description: string;
  updatedAt?: string;
}

export default function Dashboard() {
  const nav = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    const res = await apiGet<{ projects: Project[] }>('/projects');
    if (res.type === 'SUCCESS') setProjects(res.payload.projects);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function create(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await apiPost<{ project: Project }>('/projects', {
      name,
      description,
      systemPrompt: systemPrompt || undefined,
    });
    setBusy(false);
    if (res.type === 'SUCCESS') {
      setShowModal(false);
      setName('');
      setDescription('');
      setSystemPrompt('');
      nav(`/projects/${res.payload.project.id}`);
    } else {
      setError(friendlyError(String(res.payload)));
    }
  }

  return (
    <>
      <TopBar />
      <div className="container">
        <div className="page-head">
          <h2>Your projects</h2>
          <button className="btn" onClick={() => setShowModal(true)}>
            + New project
          </button>
        </div>

        {loading ? (
          <div className="empty">Loading…</div>
        ) : projects.length === 0 ? (
          <div className="empty">
            <p>No projects yet.</p>
            <button className="btn" onClick={() => setShowModal(true)}>
              Create your first agent
            </button>
          </div>
        ) : (
          <div className="grid">
            {projects.map((p) => (
              <div
                key={p.id}
                className="card click"
                onClick={() => nav(`/projects/${p.id}`)}
              >
                <h3>{p.name}</h3>
                <div className="desc">{p.description || 'No description'}</div>
                <div className="meta">Open chat →</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <form
            className="modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={create}
          >
            <h3>Create a project / agent</h3>
            {error && <div className="alert">{error}</div>}
            <div className="field">
              <label className="label">Name</label>
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Support Bot"
                required
              />
            </div>
            <div className="field">
              <label className="label">Description</label>
              <input
                className="input"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What does this agent do?"
              />
            </div>
            <div className="field">
              <label className="label">System prompt (optional)</label>
              <textarea
                className="textarea"
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                placeholder="You are a friendly support agent…"
              />
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn ghost"
                onClick={() => setShowModal(false)}
              >
                Cancel
              </button>
              <button className="btn" disabled={busy}>
                {busy ? 'Creating…' : 'Create'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
