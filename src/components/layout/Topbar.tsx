import { displayName } from '../../lib/labels';
import { Menu, Search, Bell, Sun, Moon, ChevronDown, LogOut } from 'lucide-react';

type Props = {
  title: string;
  role: string;
  employeeName: string;
  dark: boolean;
  setDark: (v: boolean) => void;
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  setMobileMenu: (v: boolean) => void;
  notify: (msg: string) => void;
  navigate: (path: string) => void;
  logout: () => void;
};

export default function Topbar({ title, role, employeeName, dark, setDark, collapsed, setCollapsed, setMobileMenu, notify, navigate, logout }: Props) {
  return (
  <header className="topbar">
    <div className="top-left">
      <button
        type="button"
        className="icon-btn menu-toggle"
        onClick={() => setMobileMenu(true)}
      >
        <Menu />
      </button>
      <button
        type="button"
        className="icon-btn collapse-toggle"
        onClick={() => setCollapsed(!collapsed)}
      >
        <Menu />
      </button>
      <div className="breadcrumb">
        Workspace <span>/</span> <b>{displayName(title)}</b>
      </div>
    </div>

    <div className="top-actions">
      <div className="global-search">
        <Search size={16} />
        <input
          placeholder="Search anything..."
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              notify('Global search is ready for API integration');
            }
          }}
        />
      </div>

      <button
        type="button"
        className="icon-btn"
        onClick={() => setDark(!dark)}
        title="Toggle theme"
      >
        {dark ? <Sun size={18} /> : <Moon size={18} />}
      </button>
      <button
        type="button"
        className="icon-btn notification"
        onClick={() => notify('You are all caught up')}
      >
        <Bell size={18} />
        <i />
      </button>
      <button
        type="button"
        className="profile-btn"
        onClick={() => navigate('/profile')}
        title="View employee profile & role permissions"
      >
        <div className="avatar">{employeeName.slice(0, 1)}</div>
        <div className="profile-text">
          <b>{employeeName}</b>
          <small>{role}</small>
        </div>
        <ChevronDown size={15} />
      </button>
      <button
        type="button"
        className="icon-btn"
        onClick={logout}
        title="Sign out"
      >
        <LogOut size={17} />
      </button>
    </div>
  </header>
  );
}