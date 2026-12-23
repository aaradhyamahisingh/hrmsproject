import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name });
const need = (type, extra = {}) => ({ type, required: true, ...extra });
const make = (name, fields) => model(name, new Schema(fields, { timestamps: true }));

export const User = make('User', {
  email: need(String, { unique: true, lowercase: true, trim: true }),
  password: need(String, { select: false }),
  role: { type: String, enum: ['admin', 'manager', 'employee'], default: 'employee' }
});
export const Department = make('Department', {
  name: need(String, { unique: true, trim: true }), description: String, manager: ref('Employee')
});
export const Employee = make('Employee', {
  user: ref('User'), employeeId: need(String, { unique: true }), name: need(String),
  email: need(String, { unique: true, lowercase: true }),
  phone: { type: String, match: [/^\d{10}$/, 'Phone must be 10 digits'] },
  department: ref('Department'), designation: String, joiningDate: Date,
  salary: { type: Number, min: 0, default: 0 },
  status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' }
});
const attendance = new Schema({
  employee: need(Schema.Types.ObjectId, { ref: 'Employee' }), date: need(String),
  checkIn: Date, checkOut: Date, hours: Number, status: { type: String, default: 'Present' }
}, { timestamps: true });
attendance.index({ employee: 1, date: 1 }, { unique: true });
export const Attendance = model('Attendance', attendance);
export const Leave = make('Leave', {
  employee: need(Schema.Types.ObjectId, { ref: 'Employee' }),
  type: need(String, { enum: ['Casual', 'Sick', 'Earned'] }),
  from: need(Date), to: need(Date), days: Number, reason: need(String),
  status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' }
});
const payroll = new Schema({
  employee: need(Schema.Types.ObjectId, { ref: 'Employee' }),
  month: need(String, { match: [/^\d{4}-\d{2}$/, 'Month must be YYYY-MM'] }),
  basic: need(Number, { min: 0 }), allowances: { type: Number, default: 0, min: 0 },
  deductions: { type: Number, default: 0, min: 0 }, net: { type: Number, min: [0, 'Deductions exceed earnings'] }
}, { timestamps: true });
payroll.pre('validate', function () { this.net = this.basic + this.allowances - this.deductions; });
payroll.index({ employee: 1, month: 1 }, { unique: true });
export const Payroll = model('Payroll', payroll);
