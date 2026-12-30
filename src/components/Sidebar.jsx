import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Building2, LayoutDashboard, UserPlus, UsersRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHospital } from '../context/useHospital';

function PanelIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M15 3v18" />
      <path d="m10 15-3-3 3-3" />
    </svg>
  );
}

export default function Sidebar({ onToggle, onNavigate, width = 240 }) {
  const [searchQuery, setSearchQuery] = useState('');
  const location = useLocation();
  const { user } = useAuth();
  const { activeMemberships, selectedMembership } = useHospital();
  const isPlatformAdmin = user?.is_superuser;
  const isHospitalSelectionPage = location.pathname === '/select-hospital';
  const roles = selectedMembership?.roles || [];
  const navigation = isHospitalSelectionPage
    ? [{ label: 'Switch hospital', path: '/select-hospital', icon: Building2 }]
    : isPlatformAdmin
    ? [
      { label: 'Overview', path: '/platform-admin', icon: LayoutDashboard },
      { label: 'Hospitals', path: '/platform-admin/hospitals', icon: Building2 },
      { label: 'Account profiles', path: '/platform-admin/users', icon: UsersRound },
    ]
    : [
      { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
      ...(selectedMembership && roles.some((role) => ['hospital_admin', 'doctor', 'receptionist'].includes(role))
        ? [{ label: 'Patients', path: '/patients', icon: UsersRound }]
        : []),
      ...(selectedMembership && roles.some((role) => ['hospital_admin', 'doctor', 'receptionist'].includes(role))
        ? [{ label: 'Visits', path: '/visits', icon: LayoutDashboard }]
        : []),
      ...(selectedMembership && roles.some((role) => ['hospital_admin', 'receptionist'].includes(role))
        ? [{ label: 'Register patient', path: '/patients/new', icon: UserPlus }]
        : []),
      ...(selectedMembership && roles.includes('hospital_admin')
        ? [
          { label: 'User management', path: '/staff', icon: UsersRound },
          { label: 'Create user', path: '/staff/create', icon: UserPlus },
          { label: 'Register hospital', path: '/hospital-registration', icon: Building2 },
        ]
        : []),
      ...(!selectedMembership
        ? [{ label: 'Register hospital', path: '/hospital-registration', icon: Building2 }]
        : []),
      ...(activeMemberships.length > 1
        ? [{ label: 'Switch hospital', path: '/select-hospital', icon: Building2 }]
        : []),
    ];
  const filteredNavigation = navigation.filter((item) => (
    item.label.toLowerCase().includes(searchQuery.trim().toLowerCase())
  ));

  return (
    <aside
      style={{
        width,
        minWidth: width,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        backgroundColor: 'hsl(var(--sidebar-background))',
        color: 'hsl(var(--sidebar-foreground))',
        borderRight: '1px solid hsl(var(--sidebar-border))',
      }}
    >
      <div style={{ height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 8px 0 16px', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontWeight: 650, fontSize: 15 }}>MediRecord</span>
        </div>
        <button
          type="button"
          onClick={onToggle}
          aria-label="Collapse sidebar"
          title="Collapse sidebar"
          style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 6, display: 'flex', color: 'hsl(var(--sidebar-foreground))' }}
        >
          <PanelIcon />
        </button>
      </div>

      {!isHospitalSelectionPage && <div style={{ padding: '10px 10px 0', flexShrink: 0 }}>
        <div style={{ position: 'relative' }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'hsl(var(--muted-foreground))', pointerEvents: 'none' }}>
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search"
            aria-label="Filter navigation"
            style={{
              width: '100%',
              height: 36,
              padding: '8px 10px 8px 34px',
              borderRadius: 'var(--radius)',
              border: '1px solid hsl(var(--sidebar-border))',
              backgroundColor: 'hsl(var(--background))',
              color: 'hsl(var(--foreground))',
              fontSize: 13,
            }}
          />
        </div>
      </div>}

      <nav aria-label="Main navigation" style={{ flex: 1, padding: '24px 6px 10px' }}>
        {!isHospitalSelectionPage && selectedMembership && (
          <div className="sidebar-hospital-context">
            <strong>{selectedMembership.hospital_name}</strong>
            <span>{roles.map((role) => role.replace('_', ' ')).join(' · ')}</span>
          </div>
        )}
        {filteredNavigation.map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.path;
          return (
          <div key={item.path} style={{ position: 'relative', marginBottom: 2 }}>
            {active && (
              <div style={{ position: 'absolute', left: 0, top: '50%', transform: 'translateY(-50%)', width: 2, height: 20, backgroundColor: 'hsl(var(--primary))', borderRadius: 'var(--radius)' }} />
            )}
            <Link
              to={item.path}
              onClick={onNavigate}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '8px 10px',
                border: 'none',
                borderRadius: 'var(--radius)',
                backgroundColor: 'transparent',
                color: active ? 'hsl(var(--primary))' : 'hsl(var(--sidebar-foreground))',
                fontWeight: active ? 600 : 400,
                fontSize: 13,
                textAlign: 'left',
                cursor: 'pointer',
                textDecoration: 'none',
              }}
            >
              <Icon size={16} />
              <span>{item.label}</span>
            </Link>
          </div>
          );
        })}
      </nav>
      <div style={{ height: 1, backgroundColor: 'hsl(var(--sidebar-border))', margin: '0 8px' }} />
    </aside>
  );
}
