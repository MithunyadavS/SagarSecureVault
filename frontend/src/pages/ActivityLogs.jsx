import { useEffect, useState } from 'react';
import { ScrollText } from 'lucide-react';
import api from '../services/api';

const getActionBadgeClass = (action = '') => {
  const normalized = action.toUpperCase();
  if (normalized.includes('REVOKED') || normalized.includes('DELETED') || normalized.includes('FAILED')) {
    return 'bg-rose-500/10 text-rose-300 border-rose-500/25';
  }
  if (normalized.includes('DOWNLOAD') || normalized.includes('ACCESSED')) {
    return 'bg-sky-500/10 text-sky-300 border-sky-500/25';
  }
  if (normalized.includes('CREATED') || normalized.includes('UPLOADED')) {
    return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25';
  }
  return 'bg-slate-800 text-slate-300 border-slate-700';
};

export default function ActivityLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/audit-logs')
      .then((res) => setLogs(res.data.data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load logs'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-white tracking-tight">Activity Logs</h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Chronological audit trail of uploads, downloads, share events, and revocations
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-500/15 border border-red-500/40 text-red-300 text-sm">
          {error}
        </div>
      )}

      <div className="bg-slate-900/90 border border-slate-800 rounded-xl overflow-x-auto shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 bg-slate-950/50 text-slate-400 text-xs uppercase tracking-wider">
            <tr>
              <th className="py-3 px-4">Action</th>
              <th className="py-3 px-4">Document</th>
              <th className="py-3 px-4">IP Address</th>
              <th className="py-3 px-4">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {loading ? (
              <tr>
                <td colSpan={4} className="py-8 px-4 text-center text-slate-400">
                  Loading audit events...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-8 px-4 text-center text-slate-400">
                  No activity recorded yet.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-800/40 transition-colors">
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border font-mono text-[11px] font-medium ${getActionBadgeClass(
                        log.action
                      )}`}
                    >
                      <ScrollText className="w-3 h-3" />
                      {log.action}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-200 font-medium">
                    <span className="truncate block max-w-xs sm:max-w-md">
                      {log.document?.name || '—'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-400 font-mono text-xs whitespace-nowrap tabular-nums">
                    {log.ipAddress || '—'}
                  </td>
                  <td className="py-3 px-4 text-slate-400 text-xs whitespace-nowrap tabular-nums">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}