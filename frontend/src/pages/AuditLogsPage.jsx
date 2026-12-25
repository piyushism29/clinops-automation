import { useEffect, useState, useCallback } from 'react';
import { ShieldCheck } from 'lucide-react';
import { api, getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { Badge } from '../components/ui.jsx';

export function AuditLogsPage() {
  const toast = useToast();
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [resourceFilter, setResourceFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const params = { page, limit: 25 };
        if (resourceFilter) params.resourceType = resourceFilter;
        if (actionFilter.trim()) params.action = actionFilter.trim();
        const { data } = await api.get('/audit-logs', { params });
        setLogs(data.items);
        setPagination(data.pagination);
      } catch (err) {
        toast.error(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [resourceFilter, actionFilter, toast],
  );

  useEffect(() => {
    const t = setTimeout(() => loadLogs(1), 200);
    return () => clearTimeout(t);
  }, [loadLogs]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <ShieldCheck className="h-6 w-6 text-brand-600" /> Audit Logs
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Immutable security &amp; activity trail. Clinical diagnoses and passwords are never recorded here.
        </p>
      </div>

      <div className="card flex flex-wrap gap-3 p-4">
        <input
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          placeholder="Filter action (e.g. LOGIN, CREATED)..."
          className="input-field max-w-xs"
        />
        <select
          value={resourceFilter}
          onChange={(e) => setResourceFilter(e.target.value)}
          className="input-field w-auto"
        >
          <option value="">All Resources</option>
          {['Auth', 'User', 'Patient', 'Appointment', 'MedicalRecord', 'SystemSetting'].map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-5 py-3">Actor</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Resource</th>
                <th className="px-5 py-3">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={5} className="px-5 py-10 text-center text-slate-400">Loading audit logs...</td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan={5} className="px-5 py-10 text-center text-slate-400">No events match your filter.</td></tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id}>
                    <td className="whitespace-nowrap px-5 py-3 text-xs text-slate-500">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-3">
                      <div className="text-sm font-medium text-slate-800">{log.user?.name || 'System / Anon'}</div>
                      {log.user?.role && <Badge value={log.user.role} />}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-brand-700">{log.action}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">{log.resourceType}</td>
                    <td className="px-5 py-3 font-mono text-[11px] text-slate-500">
                      {log.metadata ? JSON.stringify(log.metadata) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs text-slate-500">
          <span>Page {pagination.page} of {pagination.totalPages} ({pagination.total} events)</span>
          <div className="flex gap-2">
            <button disabled={pagination.page <= 1} onClick={() => loadLogs(pagination.page - 1)} className="btn-secondary px-3 py-1 text-xs">Prev</button>
            <button disabled={pagination.page >= pagination.totalPages} onClick={() => loadLogs(pagination.page + 1)} className="btn-secondary px-3 py-1 text-xs">Next</button>
          </div>
        </div>
      </div>
    </div>
  );
}
