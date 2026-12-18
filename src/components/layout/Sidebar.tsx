import { displayName } from '../../lib/labels';
import type { Dispatch, SetStateAction } from 'react';
import { ChevronDown, ShieldCheck, X } from 'lucide-react';
import { iconFor } from '../../lib/schema';

type Group = { title: string; items: Array<[string, string]> };

type Props = {
  menu: Group[];
  pathname: string;
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  mobileMenu: boolean;
  setMobileMenu: (v: boolean) => void;
  expandedNavGroup: string | null;
  setExpandedNavGroup: Dispatch<SetStateAction<string | null>>;
  navigate: (path: string) => void;
  policy: { dataScope: string; department: string };
};

export default function Sidebar({ menu, pathname, collapsed, setCollapsed, mobileMenu, setMobileMenu, expandedNavGroup, setExpandedNavGroup, navigate, policy }: Props) {
  return (
  <aside
    className={`sidebar ${collapsed ? 'collapsed' : ''} ${
      mobileMenu ? 'mobile-open' : ''
    }`}
  >
    <div className="brand">
      <div className="brand-mark">AQ</div>
      {!collapsed && (
        <div>
          <b>AL-QASWAA</b>
          <small>MARKETING ERP</small>
        </div>
      )}
      <button
        type="button"
        className="icon-btn sidebar-close"
        onClick={() => setMobileMenu(false)}
      >
        <X size={18} />
      </button>
    </div>
    <div className="side-scroll">
      {menu.map((group) => {
        const isExpanded = expandedNavGroup === group.title;
        const hasActivePage = group.items.some(([, path]) => pathname === path);

        return (
          <section className={`nav-group ${isExpanded ? 'expanded' : ''}`} key={group.title}>
            <button
              type="button"
              className={`nav-caption nav-group-toggle ${hasActivePage ? 'has-active-page' : ''}`}
              title={group.title}
              aria-expanded={isExpanded}
              onClick={() => {
                if (collapsed) setCollapsed(false);
                setExpandedNavGroup((current) => current === group.title ? null : group.title);
              }}
            >
              <span>{!collapsed ? group.title : group.title.slice(0, 1)}</span>
              {!collapsed && (
                <ChevronDown
                  size={15}
                  className={`nav-group-chevron ${isExpanded ? 'rotated' : ''}`}
                />
              )}
            </button>

            {isExpanded && !collapsed && (
              <div className="nav-submenu">
                {group.items.map(([label, path]) => (
                  <button
                    type="button"
                    key={path}
                    className={`nav-link ${pathname === path ? 'active' : ''}`}
                    title={displayName(label)}
                    onClick={() => {
                      navigate(path);
                      setMobileMenu(false);
                    }}
                  >
                    {iconFor(label)}
                    <span>{displayName(label)}</span>
                  </button>
                ))}
              </div>
            )}

            {collapsed && group.items.map(([label, path]) => (
              <button
                type="button"
                key={path}
                className={`nav-link ${pathname === path ? 'active' : ''}`}
                title={displayName(label)}
                onClick={() => {
                  setCollapsed(false);
                  setExpandedNavGroup(group.title);
                  navigate(path);
                  setMobileMenu(false);
                }}
              >
                {iconFor(label)}
              </button>
            ))}
          </section>
        );
      })}
    </div>
    {!collapsed && (
      <div className="sidebar-foot">
        <div className="secure">
          <ShieldCheck size={17} />
          <span>
            <b>RBAC active · {policy.dataScope}</b>
            <small>{policy.department}</small>
          </span>
        </div>
      </div>
    )}
  </aside>
  );
}