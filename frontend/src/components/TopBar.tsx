import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { applyTheme, getInitialTheme, Theme } from '../theme';

export default function TopBar() {
  const { user, logout } = useAuth();
  const [theme, setTheme] = useState<Theme>(getInitialTheme());

  function toggleTheme() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyTheme(next);
  }

  return (
    <div className="topbar">
      <Link to="/" className="brand">
        <span className="dot" /> Chatbot Platform
      </Link>
      <div className="user">
        <button
          className="theme-toggle"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to light' : 'Switch to dark'}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? '☀️' : '🌙'}
        </button>
        <span className="muted">{user?.name || user?.email}</span>
        <button className="btn ghost sm" onClick={logout}>
          Log out
        </button>
      </div>
    </div>
  );
}
