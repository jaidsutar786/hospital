import { Link } from 'react-router-dom';
import { UserPlus, UsersRound } from 'lucide-react';

export default function StaffOverview() {
  return (
    <section className="dashboard-panel" aria-labelledby="staff-overview-title">
      <div className="dashboard-panel-heading">
        <div>
          <h2 id="staff-overview-title">Quick actions</h2>
          <p>Common hospital tasks</p>
        </div>
      </div>
      <div className="dashboard-quick-links">
        <Link to="/staff"><UsersRound aria-hidden="true" size={15} />Manage staff</Link>
        <Link to="/staff/create"><UserPlus aria-hidden="true" size={15} />Invite staff</Link>
        <Link to="/patients"><UsersRound aria-hidden="true" size={15} />Patients</Link>
        <Link to="/patients/new"><UserPlus aria-hidden="true" size={15} />Register patient</Link>
      </div>
    </section>
  );
}
