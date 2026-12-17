import { type Row, scopeRowsForRole } from '../../lib/schema';
import Status from '../../components/Status';
import { useState } from 'react';
import { LayoutDashboard, Truck, Users, Settings, Bell, ArrowUpRight, CheckCircle2, CalendarDays } from 'lucide-react';
import { type RoleName } from '../../rbac/rbac';

export default function MobilePage({
  records,
  role,
  notify,
}: {
  records: Record<string, Row[]>;
  role: RoleName;
  notify: (s: string) => void;
}) {
  const [tab, setTab] = useState('Today');
  const deliveries = scopeRowsForRole(records['Delivery Scheduling'] || [], role);

  return (
    <div className="mobile-demo-wrap">
      <div className="page-heading">
        <div>
          <div className="eyebrow">FIELD OPERATIONS / ANDROID CONCEPT</div>
          <h1>Mobile operations</h1>
          <p>Mobile-first delivery and field staff experience preview.</p>
        </div>
      </div>

      <div className="phone">
        <div className="phone-top">
          <span>9:41</span>
          <span>●●● ▰</span>
        </div>
        <div className="phone-brand">
          <div className="brand-mark">AQ</div>
          <div>
            <b>Al-Qaswaa</b>
            <small>Field operations</small>
          </div>
          <Bell size={19} />
        </div>
        <div className="phone-greeting">
          <small>GOOD MORNING</small>
          <h2>Today's deliveries</h2>
          <p>Your assignments are ready.</p>
        </div>
        <div className="phone-stats">
          <div>
            <b>{deliveries.length}</b>
            <small>Assigned</small>
          </div>
          <div>
            <b>1</b>
            <small>Completed</small>
          </div>
          <div>
            <b>{Math.max(0, deliveries.length - 1)}</b>
            <small>Pending</small>
          </div>
        </div>
        <div className="phone-tabs">
          {['Today', 'Upcoming', 'Completed'].map((t) => (
            <button
              type="button"
              key={t}
              className={tab === t ? 'active' : ''}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        {deliveries.map((d, i) => (
          <div className="delivery-card" key={d.id ?? i}>
            <div className="delivery-top">
              <b>{d.delivery}</b>
              <Status value={tab === 'Completed' ? 'Delivered' : d.status} />
            </div>
            <h4>{d.retailer}</h4>
            <p>
              <CalendarDays size={14} />
              {d.date} · {d.window}
            </p>
            <div className="delivery-bottom">
              <span>Driver assignment · {d.driver || 'Rashid Khan'}</span>
              <button
                type="button"
                onClick={() => notify('Delivery details opened in mobile preview')}
              >
                Details <ArrowUpRight size={13} />
              </button>
            </div>
          </div>
        ))}
        <button
          type="button"
          className="confirm-delivery"
          onClick={() => notify('Delivery confirmation saved in demo preview')}
        >
          <CheckCircle2 size={17} /> Confirm delivery
        </button>
        <div className="phone-nav">
          <span className="selected">
            <LayoutDashboard />
            Home
          </span>
          <span>
            <Truck />
            Deliveries
          </span>
          <span>
            <Users />
            Retailers
          </span>
          <span>
            <Settings />
            More
          </span>
        </div>
      </div>
    </div>
  );
}

