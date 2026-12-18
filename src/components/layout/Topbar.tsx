import { useState } from 'react';
import { buildNotices, type Severity } from '../../services/notifications';
import { displayName } from '../../lib/labels';
import { type Row } from '../../lib/schema';
import { Menu, Search, Bell, Sun, Moon, ChevronDown, LogOut, AlertTriangle } from 'lucide-react';
import { navGroups } from '../../data/mockData';
import { canAccessRoute, type RoleName } from '../../rbac/rbac';

type Props = {
  title: string;
  role: RoleName;
  employeeName: string;
  dark: boolean;
  setDark: (v: boolean) => void;
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  setMobileMenu: (v: boolean) => void;
  records: Record<string, Row[]>;
  partners?: Row[];
  locations?: string[] | null;
  navigate: (path: string) => void;
  logout: () => void;
};

export default function Topbar({
  title,
  role,
  employeeName,
  dark,
  setDark,
  collapsed,
  setCollapsed,
  setMobileMenu,
  records,
  partners = [],
  locations = null,
  navigate,
  logout,
}: Props) {
  const [search, setSearch] = useState('');
  const [showAlerts, setShowAlerts] = useState(false);

  const seenKey = `alq_seen_${employeeName}`;
  const [seen, setSeen] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(seenKey) || '[]');
    } catch {
      return [];
    }
  });
  const markSeen = (ids: string[]) => {
    const next = Array.from(new Set([...seen, ...ids])).slice(-300);
    setSeen(next);
    try {
      localStorage.setItem(seenKey, JSON.stringify(next));
    } catch {
      /* private mode: the list still works for this visit */
    }
  };

  const alerts = buildNotices(records, partners, role, locations);
  const unread = alerts.filter((a) => !seen.includes(a.id));
  const tone: Record<Severity, string> = { danger: 'var(--color-danger)', warning: 'var(--color-warning)', info: 'var(--color-info)' };

  const q = search.trim().toLowerCase();
  const searchHits = q
    ? [
        ...navGroups
          .flatMap((g) => g.items)
          .filter(([label, path]) => canAccessRoute(role, path) && displayName(label).toLowerCase().includes(q))
          .map(([label, path]) => ({ kind: 'Page', label: displayName(label), path })),
        ...(records['Business Partners'] || [])
          .filter((p) => String(p.name || '').toLowerCase().includes(q) && canAccessRoute(role, '/partners'))
          .slice(0, 3)
          .map((p) => ({ kind: 'Party', label: String(p.name), path: '/partners' })),
        ...(records.Products || [])
          .filter((p) => String(p.name || '').toLowerCase().includes(q) && canAccessRoute(role, '/products'))
          .slice(0, 3)
          .map((p) => ({ kind: 'Item', label: String(p.name), path: '/products' })),
        ...(records['Sales Orders'] || [])
          .filter((o) => `${o.order} ${o.retailer}`.toLowerCase().includes(q) && canAccessRoute(role, '/sales'))
          .slice(0, 3)
          .map((o) => ({ kind: 'Order', label: `${o.order} · ${o.retailer}`, path: '/sales' })),
      ].slice(0, 8)
    : [];

  return (
    <header className="topbar">
      <div className="top-left">
        <button type="button" className="icon-btn menu-toggle" onClick={() => setMobileMenu(true)}>
          <Menu />
        </button>
        <button type="button" className="icon-btn collapse-toggle" onClick={() => setCollapsed(!collapsed)}>
          <Menu />
        </button>
        <div className="breadcrumb">
          Workspace <span>/</span> <b>{displayName(title)}</b>
        </div>
      </div>

      <div className="top-actions" style={{ position: 'relative' }}>
        <div className="global-search" style={{ position: 'relative' }}>
          <Search size={16} />
          <input
            placeholder="Search pages, parties, items..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && searchHits[0]) {
                navigate(searchHits[0].path);
                setSearch('');
              }
              if (e.key === 'Escape') setSearch('');
            }}
          />
          {searchHits.length > 0 && (
            <div
              className="panel"
              style={{
                position: 'absolute',
                top: '110%',
                left: 0,
                right: 0,
                zIndex: 50,
                padding: 8,
                display: 'grid',
                gap: 4,
              }}
            >
              {searchHits.map((hit, idx) => (
                <button
                  key={`${hit.path}-${idx}`}
                  type="button"
                  className="text-btn"
                  style={{ textAlign: 'left', padding: '6px 8px', display: 'flex', justifyContent: 'space-between' }}
                  onClick={() => {
                    navigate(hit.path);
                    setSearch('');
                  }}
                >
                  <span>{hit.label}</span>
                  <small style={{ opacity: 0.7 }}>{hit.kind}</small>
                </button>
              ))}
            </div>
          )}
        </div>

        <button type="button" className="icon-btn" onClick={() => setDark(!dark)} title="Toggle theme">
          {dark ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className="icon-btn notification"
            onClick={() => setShowAlerts((v) => !v)}
            title="Notifications"
          >
            <Bell size={18} />
            {unread.length > 0 && (
              <span
                style={{
                  position: 'absolute', top: -4, right: -4, minWidth: 17, height: 17, padding: '0 4px', borderRadius: 9,
                  background: 'var(--color-danger)', color: '#fff', fontSize: 10, fontWeight: 700, display: 'grid', placeItems: 'center',
                }}
              >
                {unread.length > 9 ? '9+' : unread.length}
              </span>
            )}
          </button>

          {showAlerts && (
            <div
              className="panel"
              style={{
                position: 'absolute',
                right: 0,
                top: '115%',
                width: 300,
                zIndex: 50,
                padding: 12,
                display: 'grid',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 13 }}>Notifications{unread.length ? ` (${unread.length} new)` : ''}</strong>
                {unread.length > 0 && (
                  <button type="button" className="text-btn" style={{ fontSize: 12 }} onClick={() => markSeen(alerts.map((a) => a.id))}>
                    Mark all read
                  </button>
                )}
              </div>
              <div style={{ display: 'grid', gap: 4, maxHeight: 360, overflowY: 'auto' }}>
                {alerts.length === 0 ? (
                  <p style={{ margin: 0, fontSize: 12 }}>You're all caught up. No notifications.</p>
                ) : (
                  alerts.map((a) => {
                    const isNew = !seen.includes(a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        className="text-btn"
                        style={{ textAlign: 'left', display: 'flex', gap: 8, alignItems: 'flex-start', padding: 6, opacity: isNew ? 1 : 0.6 }}
                        onClick={() => {
                          markSeen([a.id]);
                          navigate(a.path);
                          setShowAlerts(false);
                        }}
                      >
                        <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2, color: tone[a.severity] }} />
                        <span>
                          <b style={{ display: 'block', fontSize: 12, fontWeight: isNew ? 700 : 500, color: 'var(--color-text-primary)' }}>{a.label}</b>
                          <small style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>{a.detail}</small>
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          className="profile-btn"
          onClick={() => navigate('/profile')}
          title="View profile & permissions"
        >
          <div className="avatar">{employeeName.slice(0, 1)}</div>
          <div className="profile-text">
            <b>{employeeName}</b>
            <small>{role}</small>
          </div>
          <ChevronDown size={15} />
        </button>
        <button type="button" className="icon-btn" onClick={logout} title="Sign out">
          <LogOut size={17} />
        </button>
      </div>
    </header>
  );
}