import { useEffect, useState } from 'react';
import { FiSearch, FiPlus, FiEdit2, FiTrash2, FiInbox } from 'react-icons/fi';
import api, { errorText } from './api';

const TONE = { Approved: 'success', Active: 'success', Present: 'success', Pending: 'warning', Rejected: 'danger', Inactive: 'secondary' };
const HEAD = { employeeId: 'Employee ID', checkIn: 'Check in', checkOut: 'Check out' };
const MONEY = ['basic', 'allowances', 'deductions', 'net'];
const who = (n) => <span className="d-flex align-items-center gap-2"><i className="av">{String(n)[0]}</i><b>{n}</b></span>;

// one reusable table + popup form, used by every module
export default function Page({ title, subtitle, url, columns, fields, canAdd, canEdit, search, actions }) {
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState('');
  const [form, setForm] = useState(null);
  const [del, setDel] = useState(null);
  const [err, setErr] = useState('');
  const [toast, setToast] = useState(null);
  const say = (type, text) => { setToast({ type, text }); setTimeout(() => setToast(null), 3000); };
  const load = () => api.get(url, { params: { search: q } }).then((r) => setRows(r.data)).catch((e) => { setRows([]); say('danger', errorText(e)); });
  useEffect(() => { load(); }, [q]);
  const run = async (promise, ok = 'Done') => {
    try { await promise; say('success', ok); setDel(null); load(); } catch (e) { say('danger', errorText(e)); setDel(null); }
  };
  const save = async (e) => {
    e.preventDefault(); setErr('');
    try { await (form._id ? api.put(`${url}/${form._id}`, form) : api.post(url, form)); say('success', 'Saved'); setForm(null); load(); }
    catch (x) { setErr(errorText(x)); }
  };
  const open = (row) => { setErr(''); setForm(row ? { ...row, department: row.department?._id, manager: row.manager?._id, joiningDate: row.joiningDate?.slice(0, 10) } : {}); };
  const cell = (v, c) => TONE[v] ? <span className={`pill ${TONE[v]}`}>{v}</span>
    : ['name', 'employee'].includes(c) && (v?.name || typeof v === 'string') ? who(v.name || v)
    : MONEY.includes(c) ? '₹' + Number(v).toLocaleString('en-IN')
    : ['from', 'to'].includes(c) ? new Date(v).toLocaleDateString('en-IN')
    : v?.name ?? (typeof v === 'string' && v.includes('T') ? new Date(v).toLocaleString('en-IN') : v ?? '-');

  return (
    <>
      {toast && <div className={`toast-box ${toast.type}`}>{toast.text}</div>}
      <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
        <div className="me-auto"><h3 className="mb-0 fw-bold">{title}</h3><span className="text-secondary">{subtitle}</span></div>
        {search && <div className="input-group w-auto"><span className="input-group-text"><FiSearch /></span><input className="form-control" placeholder={search} value={q} onChange={(e) => setQ(e.target.value)} /></div>}
        {canAdd && <button className="btn btn-primary" onClick={() => open()}><FiPlus /> Add new</button>}
      </div>
      {!rows ? <div className="empty"><div className="spinner-border text-primary" /></div> : (
        <div className="tablebox">
          <table className="table table-hover">
            <thead><tr>{columns.map((c) => <th key={c}>{HEAD[c] || c}</th>)}<th></th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row._id}>
                  {columns.map((c) => <td key={c}>{cell(row[c], c)}</td>)}
                  <td className="text-end text-nowrap">
                    {canEdit && <>
                      <button className="btn btn-sm btn-outline-primary me-1" onClick={() => open(row)}><FiEdit2 /></button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => setDel(row)}><FiTrash2 /></button>
                    </>}
                    {actions?.(row, run)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <div className="empty"><FiInbox size={40} /><p className="mt-2 mb-0">No records yet</p></div>}
        </div>
      )}
      {form && (
        <div className="overlay"><form className="dialog row g-3 mx-0" onSubmit={save}>
          <h5 className="col-12 fw-bold">{form._id ? 'Edit' : 'Add'} {title.toLowerCase()}</h5>
          {err && <div className="alert alert-danger py-2 col-12">{err}</div>}
          {fields.filter((f) => !(form._id && f.newOnly)).map(({ name, label, type = 'text', options, optional }) => (
            <label key={name} className="col-md-6">{label}
              {options ? (
                <select className="form-select" required={!optional} value={form[name] || ''} onChange={(e) => setForm({ ...form, [name]: e.target.value || null })}>
                  <option value="">Select</option>
                  {options.map((o) => <option key={o._id || o} value={o._id || o}>{o.name || o}</option>)}
                </select>
              ) : <input className="form-control" type={type} required={!optional} value={form[name] ?? ''} onChange={(e) => setForm({ ...form, [name]: e.target.value })} />}
            </label>
          ))}
          <div className="col-12 text-end"><button type="button" className="btn btn-light me-2" onClick={() => setForm(null)}>Cancel</button><button className="btn btn-primary">Save</button></div>
        </form></div>
      )}
      {del && (
        <div className="overlay"><div className="dialog" style={{ maxWidth: 400 }}>
          <h5 className="fw-bold">Delete this record?</h5><p className="text-secondary">This cannot be undone.</p>
          <div className="text-end"><button className="btn btn-light me-2" onClick={() => setDel(null)}>Cancel</button><button className="btn btn-danger" onClick={() => run(api.delete(`${url}/${del._id}`), 'Deleted')}>Delete</button></div>
        </div></div>
      )}
    </>
  );
}
