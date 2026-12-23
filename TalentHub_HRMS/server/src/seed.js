import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User, Employee, Department, Attendance, Leave, Payroll } from './models.js';

await mongoose.connect(process.env.MONGO_URI);
await mongoose.connection.dropDatabase(); // wipes this database
const password = await bcrypt.hash('Demo@123', 10);
const it = await Department.create({ name: 'IT', description: 'Software team' });
await Department.create({ name: 'HR', description: 'People operations' });
const people = [['admin', 'Priya Verma', 70000], ['manager', 'Amit Singh', 65000], ['employee', 'Rahul Sharma', 45000]];
const staff = [];
for (const [i, [role, name, salary]] of people.entries()) {
  const email = `${role}@hrms.com`;
  const user = await User.create({ email, password, role });
  staff.push(await Employee.create({ user: user._id, employeeId: 'EMP10' + (i + 1), name, email, salary, department: it._id, designation: role, joiningDate: '2026-01-10', phone: '987654321' + i }));
}
await it.updateOne({ manager: staff[1]._id });
const employee = staff[2]._id;
await Attendance.create({ employee, date: '2026-12-15', checkIn: '2026-12-15T09:30:00+05:30', checkOut: '2026-12-15T18:00:00+05:30', hours: 8.5 });
await Leave.create({ employee, type: 'Casual', from: '2026-12-21', to: '2026-12-22', days: 2, reason: 'Family function' });
await Payroll.create({ employee, month: '2026-11', basic: 45000, allowances: 5000, deductions: 2000 });
console.log('Seeded');
await mongoose.disconnect();
