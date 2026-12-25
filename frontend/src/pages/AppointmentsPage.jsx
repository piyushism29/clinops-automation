import { useEffect, useState, useCallback, useMemo } from 'react';
import { Plus, Calendar as CalendarIcon, List, Ban, CheckCircle2 } from 'lucide-react';
import { api, getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Badge, Modal } from '../components/ui.jsx';

const TIME_SLOTS = [
  '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
  '12:00', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00',
];

const todayIso = () => new Date().toISOString().slice(0, 10);

export function AppointmentsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [view, setView] = useState('list');
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [bookOpen, setBookOpen] = useState(false);
  const [form, setForm] = useState({
    patientId: '',
    doctorId: '',
    appointmentDate: todayIso(),
    appointmentTime: '10:00',
    durationMinutes: 30,
    reason: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { limit: 100 };
      if (dateFilter) params.date = dateFilter;
      if (statusFilter) params.status = statusFilter;
      if (doctorFilter && user?.role !== 'DOCTOR') params.doctorId = doctorFilter;

      const [apptRes, docRes] = await Promise.all([
        api.get('/appointments', { params }),
        api.get('/users/doctors'),
      ]);
      setAppointments(apptRes.data.items);
      setDoctors(docRes.data.items);

      if (user?.role === 'RECEPTIONIST') {
        const patRes = await api.get('/patients', { params: { archived: 'false', limit: 100 } });
        setPatients(patRes.data.items);
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [dateFilter, statusFilter, doctorFilter, user?.role, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const groupedByDate = useMemo(() => {
    return appointments.reduce((acc, a) => {
      if (!acc[a.appointmentDate]) acc[a.appointmentDate] = [];
      acc[a.appointmentDate].push(a);
      return acc;
    }, {});
  }, [appointments]);

  const handleBook = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/appointments', {
        ...form,
        durationMinutes: Number(form.durationMinutes),
        notes: form.notes.trim() || null,
      });
      toast.success('Appointment booked successfully.');
      setBookOpen(false);
      setForm({ ...form, reason: '', notes: '' });
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (appt, nextStatus) => {
    try {
      await api.patch(`/appointments/${appt.id}`, { status: nextStatus });
      toast.success(`Status updated to ${nextStatus.replace(/_/g, ' ')}`);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleCancel = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/appointments/${cancelTarget.id}/cancel`, { reason: cancelReason.trim() });
      toast.success('Appointment cancelled.');
      setCancelTarget(null);
      setCancelReason('');
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Appointments</h1>
          <p className="mt-1 text-sm text-slate-500">
            Schedule consultations with automated doctor conflict prevention.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              onClick={() => setView('list')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                view === 'list' ? 'bg-brand-50 text-brand-700' : 'text-slate-600'
              }`}
            >
              <List className="h-3.5 w-3.5" /> List
            </button>
            <button
              onClick={() => setView('calendar')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                view === 'calendar' ? 'bg-brand-50 text-brand-700' : 'text-slate-600'
              }`}
            >
              <CalendarIcon className="h-3.5 w-3.5" /> Calendar
            </button>
          </div>
          {user?.role === 'RECEPTIONIST' && (
            <button onClick={() => setBookOpen(true)} className="btn-primary">
              <Plus className="h-4 w-4" /> Book Appointment
            </button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="card flex flex-wrap items-center gap-3 p-4">
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="input-field w-auto"
        />
        {user?.role !== 'DOCTOR' && (
          <select
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            className="input-field w-auto"
          >
            <option value="">All Doctors</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.user.name} ({d.specialization})
              </option>
            ))}
          </select>
        )}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-field w-auto"
        >
          <option value="">All Statuses</option>
          {['SCHEDULED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW'].map((st) => (
            <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
          ))}
        </select>
        {(dateFilter || doctorFilter || statusFilter) && (
          <button
            onClick={() => {
              setDateFilter('');
              setDoctorFilter('');
              setStatusFilter('');
            }}
            className="text-xs font-medium text-brand-600 hover:underline"
          >
            Clear filters
          </button>
        )}
      </div>

      {loading ? (
        <div className="card py-12 text-center text-sm text-slate-400">Loading schedule...</div>
      ) : view === 'list' ? (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Date &amp; Time</th>
                  <th className="px-5 py-3">Patient</th>
                  <th className="px-5 py-3">Doctor</th>
                  <th className="px-5 py-3">Reason</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appointments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-400">No appointments found.</td>
                  </tr>
                ) : (
                  appointments.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <div className="font-semibold text-slate-900">{a.appointmentDate}</div>
                        <div className="text-xs text-slate-500">
                          {a.appointmentTime} &middot; {a.durationMinutes}m
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900">{a.patient.name}</div>
                        <div className="text-xs font-mono text-slate-400">{a.patient.patientCode}</div>
                      </td>
                      <td className="px-5 py-3">
                        <div className="text-slate-800">{a.doctor.user.name}</div>
                        <div className="text-xs text-slate-500">{a.doctor.specialization}</div>
                      </td>
                      <td className="px-5 py-3 text-slate-600">{a.reason}</td>
                      <td className="px-5 py-3"><Badge value={a.status} /></td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1.5">
                          {(user?.role === 'RECEPTIONIST' || user?.role === 'DOCTOR') &&
                            a.status !== 'CANCELLED' &&
                            a.status !== 'COMPLETED' && (
                              <button
                                onClick={() =>
                                  handleStatusChange(
                                    a,
                                    a.status === 'SCHEDULED'
                                      ? 'CONFIRMED'
                                      : a.status === 'CONFIRMED'
                                        ? 'IN_PROGRESS'
                                        : 'COMPLETED',
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {a.status === 'SCHEDULED'
                                  ? 'Confirm'
                                  : a.status === 'CONFIRMED'
                                    ? 'Start'
                                    : 'Complete'}
                              </button>
                            )}
                          {user?.role === 'RECEPTIONIST' &&
                            a.status !== 'CANCELLED' &&
                            a.status !== 'COMPLETED' && (
                              <button
                                onClick={() => setCancelTarget(a)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                                title="Cancel appointment"
                              >
                                <Ban className="h-4 w-4" />
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Object.keys(groupedByDate).length === 0 ? (
            <div className="card col-span-full py-10 text-center text-sm text-slate-400">
              No appointments to display in calendar view.
            </div>
          ) : (
            Object.entries(groupedByDate)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([date, list]) => (
                <div key={date} className="card overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-200 bg-brand-50/70 px-4 py-3">
                    <span className="text-sm font-bold text-brand-900">{date}</span>
                    <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-brand-700">
                      {list.length} slot{list.length > 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100 p-3">
                    {list.map((a) => (
                      <div key={a.id} className="py-2.5 first:pt-1 last:pb-1">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-slate-900">{a.appointmentTime}</span>
                          <Badge value={a.status} />
                        </div>
                        <div className="mt-1 text-sm font-medium text-slate-800">{a.patient.name}</div>
                        <div className="text-xs text-slate-500">{a.doctor.user.name} &middot; {a.reason}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
          )}
        </div>
      )}

      {/* Book Appointment Modal */}
      <Modal
        open={bookOpen}
        onClose={() => setBookOpen(false)}
        title="Book Appointment"
        subtitle="Conflicts for the same doctor and time slot are automatically rejected."
      >
        <form onSubmit={handleBook} className="space-y-4">
          <div>
            <label className="label-text">Patient *</label>
            <select
              required
              value={form.patientId}
              onChange={(e) => setForm({ ...form, patientId: e.target.value })}
              className="input-field"
            >
              <option value="">Select patient...</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.patientCode})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Doctor *</label>
            <select
              required
              value={form.doctorId}
              onChange={(e) => setForm({ ...form, doctorId: e.target.value })}
              className="input-field"
            >
              <option value="">Select doctor...</option>
              {doctors
                .filter((d) => d.isAvailable)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.user.name} — {d.specialization}
                  </option>
                ))}
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label-text">Date *</label>
              <input
                required
                type="date"
                value={form.appointmentDate}
                onChange={(e) => setForm({ ...form, appointmentDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Time Slot *</label>
              <select
                value={form.appointmentTime}
                onChange={(e) => setForm({ ...form, appointmentTime: e.target.value })}
                className="input-field"
              >
                {TIME_SLOTS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Duration (min)</label>
              <select
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
                className="input-field"
              >
                {[15, 30, 45, 60].map((m) => (
                  <option key={m} value={m}>{m} min</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="label-text">Reason for Visit *</label>
            <input
              required
              minLength={3}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="e.g., Follow-up consultation"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Notes (Optional)</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setBookOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Cancel Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel Appointment"
        subtitle={
          cancelTarget
            ? `Cancel ${cancelTarget.patient.name}'s slot on ${cancelTarget.appointmentDate} at ${cancelTarget.appointmentTime}.`
            : ''
        }
        size="sm"
      >
        <form onSubmit={handleCancel} className="space-y-4">
          <div>
            <label className="label-text">Cancellation Reason *</label>
            <input
              required
              minLength={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="e.g., Patient requested reschedule"
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCancelTarget(null)} className="btn-secondary">Keep Slot</button>
            <button type="submit" className="btn-danger">Cancel Appointment</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
