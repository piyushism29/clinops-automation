import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { api, getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';

export function SettingsPage() {
  const toast = useToast();
  const [clinicName, setClinicName] = useState('ClinOps Medical Centre');
  const [retentionYears, setRetentionYears] = useState(7);
  const [maxDaily, setMaxDaily] = useState(16);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get('/settings')
      .then(({ data }) => {
        if (data.settings?.clinic_name) setClinicName(data.settings.clinic_name);
        if (data.settings?.patient_retention_years) setRetentionYears(data.settings.patient_retention_years);
        if (data.settings?.max_daily_appointments_per_doctor) {
          setMaxDaily(data.settings.max_daily_appointments_per_doctor);
        }
      })
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [toast]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await Promise.all([
        api.put('/settings/clinic_name', { value: clinicName.trim() }),
        api.put('/settings/patient_retention_years', { value: Number(retentionYears) }),
        api.put('/settings/max_daily_appointments_per_doctor', { value: Number(maxDaily) }),
      ]);
      toast.success('System settings saved.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="py-12 text-center text-sm text-slate-400">Loading settings...</div>;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">System Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Configure operational policies for retention and scheduling.
        </p>
      </div>

      <form onSubmit={handleSave} className="card space-y-5 p-6">
        <div>
          <label className="label-text">Clinic Name</label>
          <input required value={clinicName} onChange={(e) => setClinicName(e.target.value)} className="input-field" />
        </div>
        <div>
          <label className="label-text">Patient Record Retention Period (Years)</label>
          <input
            required
            type="number"
            min={1}
            max={25}
            value={retentionYears}
            onChange={(e) => setRetentionYears(e.target.value)}
            className="input-field"
          />
          <p className="mt-1 text-xs text-slate-500">Applied automatically when archiving a patient profile.</p>
        </div>
        <div>
          <label className="label-text">Default Max Daily Appointments per Doctor</label>
          <input
            required
            type="number"
            min={1}
            max={60}
            value={maxDaily}
            onChange={(e) => setMaxDaily(e.target.value)}
            className="input-field"
          />
        </div>
        <div className="pt-2">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
