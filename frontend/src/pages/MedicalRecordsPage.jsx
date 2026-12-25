import { useEffect, useState, useCallback } from 'react';
import { Plus, Edit2, History, FileHeart } from 'lucide-react';
import { api, getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { Modal } from '../components/ui.jsx';

const EMPTY_FORM = {
  patientId: '',
  appointmentId: '',
  symptoms: '',
  diagnosis: '',
  treatmentPlan: '',
  notes: '',
  bp: '',
  heartRate: '',
  tempF: '',
  spo2: '',
  changeReason: '',
};

export function MedicalRecordsPage() {
  const toast = useToast();

  const [records, setRecords] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [historyTarget, setHistoryTarget] = useState(null);
  const [revisions, setRevisions] = useState([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [recRes, patRes] = await Promise.all([
        api.get('/medical-records', { params: { limit: 50 } }),
        api.get('/patients', { params: { archived: 'all', limit: 100 } }),
      ]);
      setRecords(recRes.data.items);
      setPatients(patRes.data.items);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEdit = (rec) => {
    setEditing(rec);
    setForm({
      patientId: rec.patientId,
      appointmentId: rec.appointmentId || '',
      symptoms: rec.symptoms || '',
      diagnosis: rec.diagnosis || '',
      treatmentPlan: rec.treatmentPlan || '',
      notes: rec.notes || '',
      bp: rec.vitalSigns?.bp || '',
      heartRate: rec.vitalSigns?.heartRate ?? '',
      tempF: rec.vitalSigns?.tempF ?? '',
      spo2: rec.vitalSigns?.spo2 ?? '',
      changeReason: '',
    });
    setFormOpen(true);
  };

  const openHistory = async (rec) => {
    setHistoryTarget(rec);
    try {
      const { data } = await api.get(`/medical-records/${rec.id}/revisions`);
      setRevisions(data.items);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const vitalSigns = {};
      if (form.bp.trim()) vitalSigns.bp = form.bp.trim();
      if (form.heartRate !== '') vitalSigns.heartRate = Number(form.heartRate);
      if (form.tempF !== '') vitalSigns.tempF = Number(form.tempF);
      if (form.spo2 !== '') vitalSigns.spo2 = Number(form.spo2);

      const basePayload = {
        symptoms: form.symptoms.trim() || null,
        diagnosis: form.diagnosis.trim(),
        treatmentPlan: form.treatmentPlan.trim() || null,
        notes: form.notes.trim() || null,
        vitalSigns: Object.keys(vitalSigns).length ? vitalSigns : null,
      };

      if (editing) {
        await api.patch(`/medical-records/${editing.id}`, {
          ...basePayload,
          changeReason: form.changeReason.trim(),
        });
        toast.success('Medical record updated and revision saved.');
      } else {
        await api.post('/medical-records', {
          ...basePayload,
          patientId: form.patientId,
          appointmentId: form.appointmentId || null,
        });
        toast.success('Medical record created.');
      }
      setFormOpen(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Medical Records</h1>
          <p className="mt-1 text-sm text-slate-500">
            Strictly doctor-restricted clinical records with immutable versioned revision history.
          </p>
        </div>
        <button onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" /> New Medical Record
        </button>
      </div>

      {loading ? (
        <div className="card py-12 text-center text-sm text-slate-400">Loading records...</div>
      ) : records.length === 0 ? (
        <div className="card flex flex-col items-center justify-center py-14 text-center">
          <FileHeart className="h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-medium text-slate-700">No medical records authored yet</p>
          <p className="mt-1 text-xs text-slate-500">Create a clinical note for any patient assigned to you.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {records.map((rec) => (
            <div key={rec.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">{rec.patient?.name}</h3>
                    <span className="font-mono text-xs text-brand-700">{rec.patient?.patientCode}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      v{rec.version}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Updated {new Date(rec.updatedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => openHistory(rec)} className="btn-secondary px-3 py-1.5 text-xs">
                    <History className="h-3.5 w-3.5" /> History
                  </button>
                  <button onClick={() => openEdit(rec)} className="btn-primary px-3 py-1.5 text-xs">
                    <Edit2 className="h-3.5 w-3.5" /> Update
                  </button>
                </div>
              </div>

              <div className="mt-4 grid gap-4 text-sm md:grid-cols-2">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Diagnosis</div>
                  <div className="mt-1 font-medium text-slate-900">{rec.diagnosis}</div>
                </div>
                {rec.treatmentPlan && (
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Treatment Plan</div>
                    <div className="mt-1 text-slate-700">{rec.treatmentPlan}</div>
                  </div>
                )}
                {rec.symptoms && (
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Symptoms</div>
                    <div className="mt-1 text-slate-700">{rec.symptoms}</div>
                  </div>
                )}
                {rec.vitalSigns && (
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Vitals</div>
                    <div className="mt-1 flex flex-wrap gap-2 text-xs">
                      {rec.vitalSigns.bp && <span className="rounded bg-blue-50 px-2 py-1 text-blue-800">BP: {rec.vitalSigns.bp}</span>}
                      {rec.vitalSigns.heartRate && <span className="rounded bg-rose-50 px-2 py-1 text-rose-800">HR: {rec.vitalSigns.heartRate} bpm</span>}
                      {rec.vitalSigns.tempF && <span className="rounded bg-amber-50 px-2 py-1 text-amber-800">Temp: {rec.vitalSigns.tempF}°F</span>}
                      {rec.vitalSigns.spo2 && <span className="rounded bg-emerald-50 px-2 py-1 text-emerald-800">SpO2: {rec.vitalSigns.spo2}%</span>}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Update Medical Record (v${editing.version} → v${editing.version + 1})` : 'Create Medical Record'}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editing && (
            <div>
              <label className="label-text">Assigned Patient *</label>
              <select
                required
                value={form.patientId}
                onChange={(e) => setForm({ ...form, patientId: e.target.value })}
                className="input-field"
              >
                <option value="">Select patient...</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({p.patientCode})</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="label-text">Symptoms</label>
            <textarea
              rows={2}
              value={form.symptoms}
              onChange={(e) => setForm({ ...form, symptoms: e.target.value })}
              className="input-field"
            />
          </div>

          <div>
            <label className="label-text">Diagnosis *</label>
            <textarea
              required
              minLength={3}
              rows={2}
              value={form.diagnosis}
              onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
              className="input-field"
            />
          </div>

          <div>
            <label className="label-text">Treatment Plan</label>
            <textarea
              rows={2}
              value={form.treatmentPlan}
              onChange={(e) => setForm({ ...form, treatmentPlan: e.target.value })}
              className="input-field"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="label-text">BP</label>
              <input placeholder="120/80" value={form.bp} onChange={(e) => setForm({ ...form, bp: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Heart Rate</label>
              <input type="number" placeholder="72" value={form.heartRate} onChange={(e) => setForm({ ...form, heartRate: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Temp (°F)</label>
              <input type="number" step="0.1" placeholder="98.6" value={form.tempF} onChange={(e) => setForm({ ...form, tempF: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">SpO2 (%)</label>
              <input type="number" placeholder="99" value={form.spo2} onChange={(e) => setForm({ ...form, spo2: e.target.value })} className="input-field" />
            </div>
          </div>

          <div>
            <label className="label-text">Clinical Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="input-field"
            />
          </div>

          {editing && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
              <label className="label-text text-amber-800">Reason for Update (Audit History) *</label>
              <input
                required
                minLength={3}
                value={form.changeReason}
                onChange={(e) => setForm({ ...form, changeReason: e.target.value })}
                placeholder="e.g., Updated after lab report review"
                className="input-field"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Save New Revision' : 'Create Record'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Revision History Modal */}
      <Modal
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title="Revision Audit History"
        subtitle={historyTarget ? `${historyTarget.patient?.name} (${historyTarget.patient?.patientCode})` : ''}
        size="lg"
      >
        <div className="space-y-4">
          {revisions.map((rev) => (
            <div key={rev.id} className="rounded-xl border border-slate-200 p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <span className="font-bold text-brand-700">Version {rev.version}</span>
                <span className="text-xs text-slate-500">
                  {rev.editedBy?.name || 'System'} &middot; {new Date(rev.createdAt).toLocaleString()}
                </span>
              </div>
              {rev.changeReason && (
                <p className="mt-2 text-xs font-medium text-amber-800">Reason: {rev.changeReason}</p>
              )}
              <p className="mt-2"><strong>Diagnosis:</strong> {rev.diagnosis}</p>
              {rev.treatmentPlan && <p className="mt-1"><strong>Treatment:</strong> {rev.treatmentPlan}</p>}
              {rev.symptoms && <p className="mt-1"><strong>Symptoms:</strong> {rev.symptoms}</p>}
              {rev.notes && <p className="mt-1 text-slate-600"><strong>Notes:</strong> {rev.notes}</p>}
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
