import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export default function TopBar() {
  const { user, logout } = useAuth();
  return (
    <div className="topbar">
      <Link to="/" className="brand">
        <span className="dot" /> Chatbot Platform
      </Link>
      <div className="user">
        <span className="muted">{user?.name || user?.email}</span>
        <button className="btn ghost sm" onClick={logout}>
          Log out
        </button>
      </div>
    </div>
  );
}
