import { useEffect, useState, useCallback } from 'react';
import { Plus, Search, Eye, Edit2, Archive, RotateCcw } from 'lucide-react';
import { api, getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Badge, Modal } from '../components/ui.jsx';

const EMPTY_FORM = {
  name: '',
  dateOfBirth: '',
  gender: 'FEMALE',
  phone: '',
  email: '',
  address: '',
  bloodGroup: '',
  emergencyContact: '',
};

export function PatientsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [patients, setPatients] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [archivedFilter, setArchivedFilter] = useState('false');
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [selected, setSelected] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [archiveReason, setArchiveReason] = useState('');

  const fetchPatients = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const params = { page, limit: 15, archived: archivedFilter };
        if (search.trim()) params.search = search.trim();
        if (genderFilter) params.gender = genderFilter;
        const { data } = await api.get('/patients', { params });
        setPatients(data.items);
        setPagination(data.pagination);
      } catch (err) {
        toast.error(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [search, genderFilter, archivedFilter, toast],
  );

  useEffect(() => {
    const t = setTimeout(() => fetchPatients(1), 200);
    return () => clearTimeout(t);
  }, [fetchPatients]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEdit = (patient) => {
    setEditing(patient);
    setForm({
      name: patient.name || '',
      dateOfBirth: patient.dateOfBirth || '',
      gender: patient.gender || 'FEMALE',
      phone: patient.phone || '',
      email: patient.email || '',
      address: patient.address || '',
      bloodGroup: patient.bloodGroup || '',
      emergencyContact: patient.emergencyContact || '',
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        email: form.email.trim() || null,
        bloodGroup: form.bloodGroup || null,
        emergencyContact: form.emergencyContact.trim() || null,
      };
      if (editing) {
        await api.patch(`/patients/${editing.id}`, payload);
        toast.success('Patient profile updated.');
      } else {
        const { data } = await api.post('/patients', payload);
        toast.success(`Registered patient ${data.patient.patientCode}`);
      }
      setFormOpen(false);
      fetchPatients(pagination.page);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/patients/${archiveTarget.id}/archive`, { reason: archiveReason.trim() });
      toast.success('Patient archived according to retention policy.');
      setArchiveTarget(null);
      setArchiveReason('');
      fetchPatients(pagination.page);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleRestore = async (patient) => {
    try {
      await api.post(`/patients/${patient.id}/restore`);
      toast.success(`Restored ${patient.name}`);
      fetchPatients(pagination.page);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Patients</h1>
          <p className="mt-1 text-sm text-slate-500">
            {user?.role === 'DOCTOR'
              ? 'Patients assigned to your consultations (least-privilege access).'
              : 'Register, search, update, and manage patient profiles.'}
          </p>
        </div>
        {user?.role === 'RECEPTIONIST' && (
          <button onClick={openCreate} className="btn-primary">
            <Plus className="h-4 w-4" /> Register Patient
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, patient code, phone..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={genderFilter}
          onChange={(e) => setGenderFilter(e.target.value)}
          className="input-field w-auto"
        >
          <option value="">All Genders</option>
          <option value="MALE">Male</option>
          <option value="FEMALE">Female</option>
          <option value="OTHER">Other</option>
          <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
        </select>
        <select
          value={archivedFilter}
          onChange={(e) => setArchivedFilter(e.target.value)}
          className="input-field w-auto"
        >
          <option value="false">Active Only</option>
          <option value="true">Archived Only</option>
          <option value="all">All Records</option>
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Patient ID</th>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">DOB / Gender</th>
                <th className="px-5 py-3">Phone</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-400">Loading patients...</td>
                </tr>
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-400">No matching patients found.</td>
                </tr>
              ) : (
                patients.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-brand-700">{p.patientCode}</td>
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{p.name}</div>
                      {p.bloodGroup && <div className="text-xs text-slate-500">Blood: {p.bloodGroup}</div>}
                    </td>
                    <td className="px-5 py-3 text-slate-600">
                      <div>{p.dateOfBirth}</div>
                      <div className="text-xs text-slate-400">{p.gender.replace(/_/g, ' ')}</div>
                    </td>
                    <td className="px-5 py-3 text-slate-600">{p.phone}</td>
                    <td className="px-5 py-3">
                      <Badge value={p.isArchived ? 'INACTIVE' : 'ACTIVE'} label={p.isArchived ? 'Archived' : 'Active'} />
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => setSelected(p)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                          title="View profile"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {user?.role === 'RECEPTIONIST' && !p.isArchived && (
                          <button
                            onClick={() => openEdit(p)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                            title="Edit profile"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                        )}
                        {user?.role === 'ADMIN' && !p.isArchived && (
                          <button
                            onClick={() => setArchiveTarget(p)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                            title="Archive patient"
                          >
                            <Archive className="h-4 w-4" />
                          </button>
                        )}
                        {user?.role === 'ADMIN' && p.isArchived && (
                          <button
                            onClick={() => handleRestore(p)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
                            title="Restore patient"
                          >
                            <RotateCcw className="h-4 w-4" />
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

        <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs text-slate-500">
          <span>Showing {patients.length} of {pagination.total} patients</span>
          <div className="flex gap-2">
            <button
              disabled={pagination.page <= 1}
              onClick={() => fetchPatients(pagination.page - 1)}
              className="btn-secondary px-3 py-1 text-xs"
            >
              Prev
            </button>
            <button
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => fetchPatients(pagination.page + 1)}
              className="btn-secondary px-3 py-1 text-xs"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Patient — ${editing.patientCode}` : 'Register New Patient'}
        subtitle="Enter patient demographics and contact details."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label-text">Full Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Date of Birth *</label>
              <input
                required
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Gender *</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="input-field"
              >
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="OTHER">Other</option>
                <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
              </select>
            </div>
            <div>
              <label className="label-text">Phone Number *</label>
              <input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Blood Group</label>
              <select
                value={form.bloodGroup}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                className="input-field"
              >
                <option value="">Not specified</option>
                {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Emergency Contact</label>
              <input
                value={form.emergencyContact}
                onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
                className="input-field"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label-text">Address *</label>
              <textarea
                required
                rows={2}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Register Patient'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Profile Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name || 'Patient Profile'}
        subtitle={selected ? `Patient ID: ${selected.patientCode}` : ''}
      >
        {selected && (
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            {[
              ['Date of Birth', selected.dateOfBirth],
              ['Gender', selected.gender.replace(/_/g, ' ')],
              ['Phone', selected.phone],
              ['Email', selected.email || '—'],
              ['Blood Group', selected.bloodGroup || '—'],
              ['Emergency Contact', selected.emergencyContact || '—'],
              ['Address', selected.address],
              ['Retention Until', selected.retentionUntil || 'Active (not archived)'],
            ].map(([label, val]) => (
              <div key={label} className={label === 'Address' ? 'sm:col-span-2' : ''}>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
                <dd className="mt-1 font-medium text-slate-900">{val}</dd>
              </div>
            ))}
            {selected.isArchived && selected.archiveReason && (
              <div className="sm:col-span-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
                <div className="text-xs font-semibold uppercase">Archive Reason</div>
                <div className="mt-1">{selected.archiveReason}</div>
              </div>
            )}
          </dl>
        )}
      </Modal>

      {/* Archive Modal (Admin) */}
      <Modal
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        title="Archive Patient Record"
        subtitle={archiveTarget ? `Archive ${archiveTarget.name} (${archiveTarget.patientCode}) under retention policy.` : ''}
        size="sm"
      >
        <form onSubmit={handleArchive} className="space-y-4">
          <div>
            <label className="label-text">Archive Reason *</label>
            <input
              required
              minLength={3}
              value={archiveReason}
              onChange={(e) => setArchiveReason(e.target.value)}
              placeholder="e.g., Patient transferred / inactive retention"
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setArchiveTarget(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-danger">Archive Record</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
