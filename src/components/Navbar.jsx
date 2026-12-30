import { useState } from 'react';
import { LogOut, Search, Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/useTheme';
import useMediaQuery from '../hooks/useMediaQuery';
import { useAuth } from '../context/AuthContext';

function PanelIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M15 3v18" />
      <path d="m10 15-3-3 3-3" />
    </svg>
  );
}

export default function Navbar({ sidebarOpen, onToggle, onToggleHoverEnter, onToggleHoverLeave }) {
  const { theme, toggleTheme } = useTheme();
  const { logout } = useAuth();
  const isMobile = useMediaQuery('(max-width: 700px)');
  const [logoutError, setLogoutError] = useState('');

  const handleLogout = async () => {
    setLogoutError('');
    try {
      await logout();
    } catch {
      setLogoutError('Sign out could not reach the server. Your local session was cleared.');
    }
  };

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 300,
        height: 56,
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        gap: isMobile ? 6 : 8,
        padding: isMobile ? '0 8px' : '0 12px',
        backgroundColor: 'hsl(var(--navbar))',
        color: 'hsl(var(--navbar-foreground))',
        borderBottom: '1px solid hsl(var(--border))',
      }}
    >
      {!sidebarOpen && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: isMobile ? 0 : 8, flexShrink: 0 }}>
            <span className="navbar-brand-mark" aria-hidden="true">M</span>
            {!isMobile && <span style={{ fontWeight: 600, fontSize: 15 }}>MediRecord</span>}
          </div>
          <button
            type="button"
            onClick={onToggle}
            onMouseEnter={onToggleHoverEnter}
            onMouseLeave={onToggleHoverLeave}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            style={{ ...iconButtonStyle, marginLeft: isMobile ? 2 : 12 }}
          >
            <PanelIcon />
          </button>
        </>
      )}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, minWidth: 0 }}>
        <div style={{ position: 'relative', width: '100%', maxWidth: 500 }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'hsl(var(--muted-foreground))' }} />
          <input
            type="search"
            placeholder="Search"
            aria-label="Search dashboard"
            style={{
              width: '100%',
              height: 36,
              padding: '8px 12px 8px 40px',
              border: '1px solid hsl(var(--border))',
              borderRadius: 'var(--radius)',
              fontSize: 14,
              backgroundColor: 'hsl(var(--background))',
              color: 'hsl(var(--foreground))',
            }}
          />
        </div>
      </div>
      {logoutError && (
        <span
          role="status"
          style={{
            maxWidth: isMobile ? 120 : 220,
            color: 'hsl(var(--destructive))',
            fontSize: 12,
            textAlign: 'right',
          }}
        >
          {logoutError}
        </span>
      )}
      <button
        type="button"
        onClick={handleLogout}
        aria-label="Sign out"
        title="Sign out"
        style={iconButtonStyle}
      >
        <LogOut size={18} />
      </button>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        style={iconButtonStyle}
      >
        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      </button>
    </header>
  );
}

const iconButtonStyle = {
  width: 36,
  height: 36,
  flexShrink: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  border: '1px solid hsl(var(--border))',
  borderRadius: 'var(--radius)',
  backgroundColor: 'hsl(var(--card))',
  color: 'hsl(var(--foreground))',
  cursor: 'pointer',
};
