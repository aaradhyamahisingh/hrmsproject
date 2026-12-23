import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, Employee, Department, Attendance, Leave, Payroll } from './models.js';

const r = Router();
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const QUOTA = { Casual: 12, Sick: 10, Earned: 15 };

async function createAccount({ password, role = 'employee', ...data }) {
  if (!password || password.length < 6) fail(400, 'Password needs at least 6 characters');
  const user = await User.create({ email: data.email, password: await bcrypt.hash(password, 10), role });
  try {
    return await Employee.create({ employeeId: 'EMP' + Date.now().toString().slice(-6), ...data, user: user._id });
  } catch (e) { await user.deleteOne(); throw e; }
}
const session = (user) => ({ token: jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1d' }), role: user.role, email: user.email });

r.post('/auth/register', async (req, res) => {
  const { name, email, password } = req.body; // role is never taken from the public form
  await createAccount({ name, email, password });
  res.status(201).json(session(await User.findOne({ email: email.toLowerCase() })));
});
r.post('/auth/login', async (req, res) => {
  const { email = '', password = '' } = req.body;
  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+password');
  if (!user || !(await bcrypt.compare(String(password), user.password))) fail(401, 'Wrong email or password');
  if (await Employee.exists({ user: user._id, status: 'Inactive' })) fail(403, 'Account is inactive');
  res.json(session(user));
});

// everything below needs a valid token
r.use(async (req, res, next) => {
  try {
    const { id } = jwt.verify(req.headers.authorization?.split(' ')[1], process.env.JWT_SECRET);
    req.user = await User.findById(id);
  } catch { fail(401, 'Please log in again'); }
  if (!req.user) fail(401, 'Please log in again');
  req.me = await Employee.findOne({ user: req.user._id });
  if (req.me?.status === 'Inactive') fail(403, 'Account is inactive');
  next();
});
const allow = (...roles) => (req, res, next) => roles.includes(req.user.role) ? next() : fail(403, 'Not allowed');
const teamIds = async (req) => {
  const depts = await Department.find({ manager: req.me?._id }).distinct('_id');
  return Employee.find({ department: { $in: depts } }).distinct('_id');
};
// which employees' records can this user see?
const scope = async (req, field = 'employee') =>
  req.user.role === 'admin' ? {} :
  { [field]: { $in: req.user.role === 'manager' ? [...await teamIds(req), req.me?._id] : [req.me?._id] } };

r.get('/auth/me', (req, res) => res.json({ role: req.user.role, email: req.user.email, employee: req.me }));

r.get('/employees', async (req, res) => {
  const q = String(req.query.search || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const filter = { ...await scope(req, '_id'), $or: ['name', 'employeeId', 'designation', 'status'].map((k) => ({ [k]: new RegExp(k === 'status' ? '^' + q : q, 'i') })) };
  res.json(await Employee.find(filter).populate('department', 'name'));
});
r.post('/employees', allow('admin'), async (req, res) => res.status(201).json(await createAccount(req.body)));
r.put('/employees/:id', allow('admin'), async (req, res) => {
  const { user, email, password, role, ...data } = req.body; // login fields are not edited here
  const doc = await Employee.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });
  res.json(doc || fail(404, 'Employee not found'));
});
r.delete('/employees/:id', allow('admin'), async (req, res) => {
  const e = await Employee.findById(req.params.id) || fail(404, 'Employee not found');
  if (e.user?.equals(req.user._id)) fail(400, 'You cannot delete yourself');
  await Promise.all([User.deleteOne({ _id: e.user }), e.deleteOne(), Department.updateMany({ manager: e._id }, { $unset: { manager: 1 } }),
    ...[Attendance, Leave, Payroll].map((M) => M.deleteMany({ employee: e._id }))]);
  res.json({ ok: true });
});

r.get('/departments', async (req, res) => {
  const list = await Department.find().populate('manager', 'name').lean();
  res.json(await Promise.all(list.map(async (d) => ({ ...d, employees: await Employee.countDocuments({ department: d._id }) }))));
});
r.post('/departments', allow('admin'), async (req, res) => res.status(201).json(await Department.create(req.body)));
r.put('/departments/:id', allow('admin'), async (req, res) =>
  res.json(await Department.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }) || fail(404, 'Not found')));
r.delete('/departments/:id', allow('admin'), async (req, res) => {
  if (await Employee.exists({ department: req.params.id })) fail(400, 'Move its employees first');
  await Department.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

r.get('/attendance', async (req, res) => {
  const filter = await scope(req);
  if (req.query.search) filter.date = { $regex: '^' + String(req.query.search).replace(/[^\d-]/g, '') };
  res.json(await Attendance.find(filter).populate('employee', 'name').sort('-date'));
});
r.post('/attendance/checkin', async (req, res) => {
  if (!req.me) fail(400, 'No employee profile');
  if (await Attendance.exists({ employee: req.me._id, date: today() })) fail(400, 'Already checked in today');
  res.json(await Attendance.create({ employee: req.me._id, date: today(), checkIn: new Date() }));
});
r.post('/attendance/checkout', async (req, res) => {
  const a = await Attendance.findOne({ employee: req.me?._id, date: today() }) || fail(400, 'Check in first');
  if (a.checkOut) fail(400, 'Already checked out');
  a.checkOut = new Date();
  a.hours = +((a.checkOut - a.checkIn) / 36e5).toFixed(2);
  res.json(await a.save());
});

r.get('/leaves', async (req, res) => res.json(await Leave.find(await scope(req)).populate('employee', 'name').sort('-createdAt')));
r.post('/leaves', async (req, res) => {
  const { type, from, to, reason } = req.body;
  const days = (new Date(to) - new Date(from)) / 864e5 + 1;
  if (!req.me || !QUOTA[type] || !(days >= 1)) fail(400, 'Check the leave type and dates');
  const used = await Leave.find({ employee: req.me._id, type, status: 'Approved' });
  if (used.reduce((s, l) => s + l.days, days) > QUOTA[type]) fail(400, 'Not enough leave balance');
  res.status(201).json(await Leave.create({ employee: req.me._id, type, from, to, reason, days }));
});
r.put('/leaves/:id/status', allow('admin', 'manager'), async (req, res) => {
  const { status } = req.body;
  if (!['Approved', 'Rejected'].includes(status)) fail(400, 'Invalid status');
  const l = await Leave.findOne({ _id: req.params.id, status: 'Pending' }) || fail(404, 'No pending request');
  if (l.employee.equals(req.me?._id)) fail(403, 'You cannot decide your own leave');
  if (req.user.role === 'manager' && !(await teamIds(req)).some((id) => id.equals(l.employee))) fail(403, 'Not your team');
  l.status = status;
  res.json(await l.save());
});

// managers see only their own payslips
const paySlips = (req) => req.user.role === 'admin' ? {} : { employee: req.me?._id };
r.get('/payroll', async (req, res) => res.json(await Payroll.find(paySlips(req)).populate('employee', 'name').sort('-month')));
r.get('/payroll/:id', async (req, res) => res.json(await Payroll.findOne({ ...paySlips(req), _id: req.params.id }).populate('employee') || fail(404, 'Not found')));
r.post('/payroll', allow('admin'), async (req, res) => {
  const { employee, month, allowances, deductions } = req.body;
  const e = await Employee.findById(employee) || fail(404, 'Employee not found');
  res.status(201).json(await Payroll.create({ employee, month, basic: e.salary, allowances, deductions }));
});

r.get('/dashboard', async (req, res) => {
  const own = await scope(req);
  const stats = {
    'Present today': await Attendance.countDocuments({ ...own, date: today() }),
    'Pending leaves': await Leave.countDocuments({ ...own, status: 'Pending' })
  };
  if (req.user.role !== 'employee') stats['Employees'] = await Employee.countDocuments(await scope(req, '_id'));
  if (req.user.role === 'admin') {
    stats['Active employees'] = await Employee.countDocuments({ status: 'Active' });
    stats['Departments'] = await Department.countDocuments();
    const pay = await Payroll.aggregate([{ $match: { month: today().slice(0, 7) } }, { $group: { _id: null, sum: { $sum: '$net' } } }]);
    stats['Payroll this month (₹)'] = pay[0]?.sum || 0;
  }
  const used = await Leave.find({ employee: req.me?._id, status: 'Approved' });
  for (const [t, q] of Object.entries(QUOTA)) stats[t + ' leave left'] = q - used.filter((l) => l.type === t).reduce((s, l) => s + l.days, 0);
  res.json(stats);
});
export default r;
