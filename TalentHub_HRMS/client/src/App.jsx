import { useEffect, useState } from 'react';
import { NavLink, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { FiHome, FiUsers, FiGrid, FiClock, FiCalendar, FiDollarSign, FiLogOut, FiMenu, FiMoon, FiSun, FiUserCheck, FiBriefcase } from 'react-icons/fi';
import api, { errorText } from './api';
import Page from './Page.jsx';

const DEMO = { Admin: 'admin@hrms.com', Manager: 'manager@hrms.com', Employee: 'employee@hrms.com' };

function Login({ onDone }) {
  const [isNew, setNew] = useState(false);
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    try { localStorage.setItem('token', (await api.post(isNew ? '/auth/register' : '/auth/login', f)).data.token); onDone(); }
    catch (err) { setError(errorText(err)); }
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="login">
      <div className="login-art grad">
        <div className="brand"><i className="grad" style={{ background: 'rgba(255,255,255,.2)' }}>T</i> TalentHub</div>
        <h1 className="fw-bold">Manage your people,<br />effortlessly.</h1>
        <ul className="list-unstyled fs-5"><li>✓ Attendance with one click</li><li>✓ Leave requests and approvals</li><li>✓ Payroll and employee records</li></ul>
      </div>
      <div className="login-form">
        <form onSubmit={submit}>
          <h3 className="fw-bold">{isNew ? 'Create account' : 'Welcome back'}</h3>
          <p className="text-secondary">{isNew ? 'Register as an employee' : 'Sign in to continue'}</p>
          {error && <div className="alert alert-danger py-2">{error}</div>}
          {isNew && <input className="form-control mb-3" placeholder="Full name" required value={f.name} onChange={set('name')} />}
          <input className="form-control mb-3" type="email" placeholder="Email ID" required value={f.email} onChange={set('email')} />
          <input className="form-control mb-2" type={show ? 'text' : 'password'} placeholder="Password" minLength="6" required value={f.password} onChange={set('password')} />
          <label className="mb-3 small"><input type="checkbox" checked={show} onChange={() => setShow(!show)} /> Show password</label>
          <button className="btn btn-primary btn-lg w-100">{isNew ? 'Register' : 'Sign in'}</button>
          {!isNew && <div className="demo">{Object.entries(DEMO).map(([k, email]) => <button type="button" key={k} className="btn btn-outline-secondary" onClick={() => setF({ ...f, email, password: 'Demo@123' })}>{k}</button>)}</div>}
          <button type="button" className="btn btn-link w-100" onClick={() => { setNew(!isNew); setError(''); }}>{isNew ? 'I have an account' : 'New here? Register'}</button>
        </form>
      </div>
    </div>
  );
}

const ICON = { Employees: FiUsers, 'Active employees': FiUserCheck, Departments: FiBriefcase, 'Present today': FiClock, 'Pending leaves': FiCalendar, 'Payroll this month (₹)': FiDollarSign };

function Dashboard({ role, name, depts }) {
  const [stats, setStats] = useState({});
  const [msg, setMsg] = useState(null);
  const load = () => api.get('/dashboard').then((r) => setStats(r.data)).catch((e) => setMsg({ t: 'danger', x: errorText(e) }));
  useEffect(() => { load(); }, []);
  const mark = async (kind) => {
    try { await api.post('/attendance/' + kind); setMsg({ t: 'success', x: kind === 'checkin' ? 'Checked in. Have a great day!' : 'Checked out. See you tomorrow!' }); load(); }
    catch (e) { setMsg({ t: 'danger', x: errorText(e) }); }
  };
  const h = new Date().getHours();
  const max = Math.max(1, ...depts.map((d) => d.employees));
  return (
    <>
      <div className="hero grad d-flex flex-wrap gap-3 align-items-center">
        <div className="me-auto">
          <h2 className="fw-bold mb-1">{h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}, {name}</h2>
          <div className="opacity-75">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
        </div>
        <button className="btn btn-light" onClick={() => mark('checkin')}>Check in</button>
        <button className="btn btn-outline-light" onClick={() => mark('checkout')}>Check out</button>
      </div>
      {msg && <div className={`alert alert-${msg.t} mt-3`}>{msg.x}</div>}
      <div className="row g-3 mt-1">
        {Object.entries(stats).map(([k, v], i) => { const I = ICON[k] || FiCalendar; return (
          <div className="col-6 col-xl-3" key={k}><div className="stat"><span className={`ico c${i % 5}`}><I /></span><div><small>{k}</small><h3>{v}</h3></div></div></div>
        ); })}
      </div>
      {role === 'admin' && depts.length > 0 && (
        <div className="panel mt-3"><h5 className="fw-bold">Employees by department</h5>
          {depts.map((d) => <div key={d._id} className="mt-3"><div className="d-flex justify-content-between"><span>{d.name}</span><b>{d.employees}</b></div><div className="bar" style={{ width: (100 * d.employees) / max + '%' }} /></div>)}
        </div>
      )}
    </>
  );
}

export default function App() {
  const [user, setUser] = useState(undefined);
  const [depts, setDepts] = useState([]);
  const [emps, setEmps] = useState([]);
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(localStorage.getItem('dark') === '1');
  const { pathname } = useLocation();
  useEffect(() => { document.documentElement.setAttribute('data-bs-theme', dark ? 'dark' : 'light'); localStorage.setItem('dark', dark ? '1' : '0'); }, [dark]);
  useEffect(() => setOpen(false), [pathname]);
  const load = async () => {
    try {
      setUser((await api.get('/auth/me')).data);
      setDepts((await api.get('/departments')).data);
      setEmps((await api.get('/employees')).data);
    } catch { setUser(null); }
  };
  useEffect(() => { load(); }, []);
  if (user === undefined) return <div className="empty"><div className="spinner-border text-primary" /></div>;
  if (!user) return <Login onDone={load} />;

  const admin = user.role === 'admin';
  const name = user.employee?.name || user.email;
  const links = [['/', 'Dashboard', FiHome], ['/employees', user.role === 'employee' ? 'My profile' : 'Employees', FiUsers], admin && ['/departments', 'Departments', FiGrid],
    ['/attendance', 'Attendance', FiClock], ['/leaves', 'Leaves', FiCalendar], ['/payroll', 'Payroll', FiDollarSign]].filter(Boolean);
  const title = links.find((l) => l[0] === pathname)?.[1] || 'Dashboard';
  const empFields = [
    { name: 'name', label: 'Name' }, { name: 'email', label: 'Email', type: 'email', newOnly: true },
    { name: 'password', label: 'Password', type: 'password', newOnly: true },
    { name: 'role', label: 'Role', options: ['employee', 'manager', 'admin'], newOnly: true },
    { name: 'employeeId', label: 'Employee ID' }, { name: 'phone', label: 'Phone', optional: true },
    { name: 'department', label: 'Department', options: depts }, { name: 'designation', label: 'Designation' },
    { name: 'joiningDate', label: 'Joining date', type: 'date' }, { name: 'salary', label: 'Basic salary', type: 'number' },
    { name: 'status', label: 'Status', options: ['Active', 'Inactive'] }
  ];
  const decide = (row, run) => user.role !== 'employee' && row.status === 'Pending' && row.employee?._id !== user.employee?._id &&
    ['Approved', 'Rejected'].map((s) => <button key={s} className={`btn btn-sm me-1 ${s === 'Approved' ? 'btn-success' : 'btn-outline-danger'}`} onClick={() => run(api.put(`/leaves/${row._id}/status`, { status: s }), s)}>{s === 'Approved' ? 'Approve' : 'Reject'}</button>);

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand"><i className="grad">T</i> TalentHub</div>
        {links.map(([to, text, Icon]) => <NavLink key={to} to={to} end><Icon /> {text}</NavLink>)}
        <div className="usercard"><i className="av">{name[0].toUpperCase()}</i><div className="me-auto text-truncate"><b className="text-white">{name}</b><small>{user.role}</small></div>
          <button className="icon-btn" title="Log out" onClick={() => { localStorage.removeItem('token'); setUser(null); }}><FiLogOut /></button></div>
      </aside>
      <div className="content">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setOpen(!open)}><FiMenu /></button>
          <h5 className="me-auto">{title}</h5>
          <button className="icon-btn" title="Toggle theme" onClick={() => setDark(!dark)}>{dark ? <FiSun /> : <FiMoon />}</button>
        </header>
        <main>
          <Routes>
            <Route path="/" element={<Dashboard role={user.role} name={name} depts={depts} />} />
            <Route path="/employees" element={<Page key="e" title="Employees" subtitle="Records, roles and status" url="/employees" search="Search name, ID or status" canAdd={admin} canEdit={admin} fields={empFields} columns={['employeeId', 'name', 'email', 'department', 'designation', 'status']} />} />
            {admin && <Route path="/departments" element={<Page key="d" title="Departments" subtitle="Teams and their managers" url="/departments" canAdd canEdit columns={['name', 'description', 'manager', 'employees']} fields={[{ name: 'name', label: 'Name' }, { name: 'description', label: 'Description', optional: true }, { name: 'manager', label: 'Manager', options: emps, optional: true }]} />} />}
            <Route path="/attendance" element={<Page key="a" title="Attendance" subtitle="Daily check-in and check-out" url="/attendance" search="Month (2026-12) or date" columns={['employee', 'date', 'checkIn', 'checkOut', 'hours', 'status']} />} />
            <Route path="/leaves" element={<Page key="l" title="Leaves" subtitle="Apply, approve and track" url="/leaves" canAdd actions={decide} columns={['employee', 'type', 'from', 'to', 'days', 'reason', 'status']} fields={[{ name: 'type', label: 'Leave type', options: ['Casual', 'Sick', 'Earned'] }, { name: 'from', label: 'From', type: 'date' }, { name: 'to', label: 'To', type: 'date' }, { name: 'reason', label: 'Reason' }]} />} />
            <Route path="/payroll" element={<Page key="p" title="Payroll" subtitle="Monthly salary records" url="/payroll" canAdd={admin} columns={['employee', 'month', 'basic', 'allowances', 'deductions', 'net']} fields={[{ name: 'employee', label: 'Employee', options: emps }, { name: 'month', label: 'Month', type: 'month' }, { name: 'allowances', label: 'Allowances', type: 'number' }, { name: 'deductions', label: 'Deductions', type: 'number' }]} />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
