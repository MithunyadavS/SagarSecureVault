import { useEffect, useState } from 'react';
import { Ban, Lock, Link2 } from 'lucide-react';
import api from '../services/api';

const getStatusBadge = (share) => {
  if (share.isRevoked) {
    return {
      label: 'Revoked',
      dotClass: 'bg-rose-400',
      badgeClass: 'bg-rose-500/10 text-rose-300 border-rose-500/25',
    };
  }
  if (share.isExpired) {
    return {
      label: 'Expired',
      dotClass: 'bg-amber-400',
      badgeClass: 'bg-amber-500/10 text-amber-300 border-amber-500/25',
    };
  }
  if (share.isActive) {
    return {
      label: 'Active',
      dotClass: 'bg-emerald-400',
      badgeClass: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25',
    };
  }
  return {
    label: 'Limit Reached',
    dotClass: 'bg-slate-400',
    badgeClass: 'bg-slate-800 text-slate-300 border-slate-700',
  };
};

export default function SharedLinks() {
  const [shares, setShares] = useState([]);
  const [loading, setLoading] = useState(true);
  const [revokingId, setRevokingId] = useState(null);
  const [error, setError] = useState('');

  const loadShares = async () => {
    try {
      const res = await api.get('/shares');
      setShares(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch share links');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadShares();
  }, []);

  const handleRevoke = async (shareId) => {
    setError('');
    setRevokingId(shareId);
    try {
      await api.delete(`/shares/${shareId}`);
      await loadShares();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to revoke link');
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-white tracking-tight">Shared Links</h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Track expiration windows, download caps, and active external links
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
              <th className="py-3 px-4">Document</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Downloads</th>
              <th className="py-3 px-4">Expires</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {loading ? (
              <tr>
                <td colSpan={5} className="py-8 px-4 text-center text-slate-400">
                  Loading share links...
                </td>
              </tr>
            ) : shares.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 px-4 text-center text-slate-400">
                  No share links created yet.
                </td>
              </tr>
            ) : (
              shares.map((s) => {
                const status = getStatusBadge(s);
                const isRevoking = revokingId === s.id;

                return (
                  <tr key={s.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4 text-white font-medium">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Link2 className="w-4 h-4 text-slate-500 shrink-0" />
                        <span className="truncate">{s.document?.name || 'Deleted file'}</span>
                        {s.passwordProtected && (
                          <span
                            title="Password protected"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px] font-medium shrink-0"
                          >
                            <Lock className="w-3 h-3" />
                            Protected
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-medium ${status.badgeClass}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${status.dotClass}`} />
                        {status.label}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-slate-300 whitespace-nowrap tabular-nums">
                      {s.downloadCount}
                      {s.maxDownloads ? ` / ${s.maxDownloads}` : ''}
                    </td>

                    <td className="py-3 px-4 text-slate-400 whitespace-nowrap tabular-nums text-xs">
                      {new Date(s.expiresAt).toLocaleString()}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {!s.isRevoked ? (
                        <button
                          type="button"
                          disabled={isRevoking}
                          onClick={() => handleRevoke(s.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-red-500/15 hover:bg-red-500/25 disabled:opacity-50 text-red-300 text-xs font-medium cursor-pointer transition-colors"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>{isRevoking ? 'Revoking...' : 'Revoke'}</span>
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}