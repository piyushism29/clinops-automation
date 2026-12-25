import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  CalendarDays,
  FileHeart,
  Stethoscope,
  Archive,
  UserCog,
  Clock,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { api, getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Badge, StatCard } from '../components/ui.jsx';

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/dashboard')
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-500">Loading dashboard metrics...</div>;
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  const s = data?.summary || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome back, {user?.name?.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {user?.role === 'ADMIN'
              ? 'System overview, staff metrics, and security audit trail.'
              : user?.role === 'DOCTOR'
                ? 'Your assigned consultations and clinical record summary for today.'
                : 'Front-desk patient registration and appointment queue overview.'}
          </p>
        </div>
        <div className="flex gap-2">
          {user?.role === 'RECEPTIONIST' && (
            <>
              <Link to="/patients" className="btn-secondary">
                Register Patient
              </Link>
              <Link to="/appointments" className="btn-primary">
                Book Appointment
              </Link>
            </>
          )}
          {user?.role === 'DOCTOR' && (
            <Link to="/medical-records" className="btn-primary">
              Manage Medical Records
            </Link>
          )}
          {user?.role === 'ADMIN' && (
            <Link to="/audit-logs" className="btn-primary">
              View Audit Logs
            </Link>
          )}
        </div>
      </div>

      {user?.role === 'ADMIN' && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Active Patients" value={s.activePatients} icon={Users} tone="blue" />
            <StatCard title="Available Doctors" value={s.activeDoctors} icon={Stethoscope} tone="emerald" />
            <StatCard title="Today Appointments" value={s.todayAppointments} icon={CalendarDays} tone="amber" />
            <StatCard title="Total Accounts" value={s.totalUsers} subtitle={`${s.archivedPatients} archived patients`} icon={UserCog} tone="violet" />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="card p-5 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                  <ShieldCheck className="h-4 w-4 text-brand-600" />
                  Recent Security &amp; Audit Events
                </h2>
                <Link to="/audit-logs" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700">
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {(data?.recentAuditLogs || []).length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-400">No audit events recorded yet.</p>
                ) : (
                  data.recentAuditLogs.map((log) => (
                    <div key={log.id} className="flex items-center justify-between py-2.5 text-sm">
                      <div>
                        <span className="font-medium text-slate-800">{log.action}</span>
                        <span className="ml-2 text-xs text-slate-500">
                          {log.resourceType} &middot; {log.user?.name || 'System'}
                        </span>
                      </div>
                      <span className="text-xs text-slate-400">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="card p-5">
              <h2 className="mb-4 flex items-center gap-2 text-base font-semibold text-slate-900">
                <Archive className="h-4 w-4 text-brand-600" />
                Appointment Status Mix
              </h2>
              <div className="space-y-3">
                {(data?.appointmentsByStatus || []).length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-400">No appointments yet.</p>
                ) : (
                  data.appointmentsByStatus.map((item) => (
                    <div key={item.status} className="flex items-center justify-between">
                      <Badge value={item.status} />
                      <span className="text-sm font-semibold text-slate-800">{item.count}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {user?.role === 'DOCTOR' && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Today's Appointments" value={s.todayAppointments} icon={CalendarDays} tone="blue" />
            <StatCard title="Upcoming Scheduled" value={s.upcomingAppointments} icon={Clock} tone="amber" />
            <StatCard title="Assigned Patients" value={s.myPatients} icon={Users} tone="emerald" />
            <StatCard title="Medical Records" value={s.myRecords} icon={FileHeart} tone="violet" />
          </div>

          <div className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Today&apos;s Consultation Schedule</h2>
              <Link to="/appointments" className="text-xs font-semibold text-brand-600 hover:text-brand-700">
                Full schedule →
              </Link>
            </div>
            {(data?.todaySchedule || []).length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No consultations scheduled for today.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2.5 pr-4">Time</th>
                      <th className="py-2.5 pr-4">Patient</th>
                      <th className="py-2.5 pr-4">Reason</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5">Record</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.todaySchedule.map((a) => (
                      <tr key={a.id}>
                        <td className="py-3 pr-4 font-semibold text-slate-800">{a.appointmentTime}</td>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-slate-900">{a.patient.name}</div>
                          <div className="text-xs text-slate-500">{a.patient.patientCode}</div>
                        </td>
                        <td className="py-3 pr-4 text-slate-600">{a.reason}</td>
                        <td className="py-3 pr-4"><Badge value={a.status} /></td>
                        <td className="py-3">
                          {a.hasMedicalRecord ? (
                            <span className="text-xs font-medium text-emerald-700">Completed</span>
                          ) : (
                            <Link to="/medical-records" className="text-xs font-medium text-brand-600 hover:underline">
                              Add record
                            </Link>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {user?.role === 'RECEPTIONIST' && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Active Patients" value={s.activePatients} icon={Users} tone="blue" />
            <StatCard title="Today's Appointments" value={s.todayAppointments} icon={CalendarDays} tone="amber" />
            <StatCard title="Upcoming Scheduled" value={s.upcomingScheduled} icon={Clock} tone="emerald" />
            <StatCard title="Available Doctors" value={s.availableDoctors} icon={Stethoscope} tone="violet" />
          </div>

          <div className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Today&apos;s Clinic Queue</h2>
              <Link to="/appointments" className="text-xs font-semibold text-brand-600 hover:text-brand-700">
                Manage appointments →
              </Link>
            </div>
            {(data?.todaySchedule || []).length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No appointments booked for today.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2.5 pr-4">Time</th>
                      <th className="py-2.5 pr-4">Patient</th>
                      <th className="py-2.5 pr-4">Doctor</th>
                      <th className="py-2.5 pr-4">Reason</th>
                      <th className="py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.todaySchedule.map((a) => (
                      <tr key={a.id}>
                        <td className="py-3 pr-4 font-semibold text-slate-800">{a.appointmentTime}</td>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-slate-900">{a.patient.name}</div>
                          <div className="text-xs text-slate-500">{a.patient.patientCode}</div>
                        </td>
                        <td className="py-3 pr-4 text-slate-700">
                          <div>{a.doctor.user.name}</div>
                          <div className="text-xs text-slate-500">{a.doctor.specialization}</div>
                        </td>
                        <td className="py-3 pr-4 text-slate-600">{a.reason}</td>
                        <td className="py-3"><Badge value={a.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
