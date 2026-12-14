import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Download, Lock, ShieldAlert } from 'lucide-react';
import api from '../services/api';

const triggerBrowserDownload = async (downloadUrl, fileName) => {
  try {
    const response = await fetch(downloadUrl);
    if (!response.ok) throw new Error('Failed to fetch file');
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName || 'download';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  } catch {
    window.open(downloadUrl, '_blank', 'noopener,noreferrer');
  }
};

export default function PublicShare() {
  const { token } = useParams();
  const [info, setInfo] = useState(null);
  const [password, setPassword] = useState('');
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    api
      .get(`/public/shares/${token}`)
      .then((res) => {
        setInfo(res.data.data);
        setVerified(!res.data.data.passwordRequired);
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Share link is invalid or unavailable');
      })
      .finally(() => setLoading(false));
  }, [token]);

  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post(`/public/shares/${token}/verify`, { password });
      setVerified(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Incorrect password');
    }
  };

  const handleDownload = async () => {
    setError('');
    setDownloading(true);
    try {
      const res = await api.get(`/public/shares/${token}/download`, {
        params: password ? { password } : undefined,
      });
      const { downloadUrl, name } = res.data.data;
      await triggerBrowserDownload(downloadUrl, name || info?.documentName || 'shared-file');
    } catch (err) {
      setError(err.response?.data?.message || 'Download failed');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 text-white">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl p-6">
        <h1 className="text-lg font-semibold mb-4">SecureVault Shared Document</h1>

        {loading && <p className="text-sm text-slate-400">Checking link validity...</p>}

        {!loading && error && (
          <div className="p-3 rounded bg-red-500/15 border border-red-500/40 text-red-300 text-sm flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!loading && info && !error && (
          <div className="space-y-4">
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-sm space-y-1">
              <p className="font-medium text-white">{info.documentName}</p>
              <p className="text-xs text-slate-400">
                Expires: {new Date(info.expiresAt).toLocaleString()}
              </p>
              {info.maxDownloads && (
                <p className="text-xs text-slate-400">
                  Downloads used: {info.downloadCount} / {info.maxDownloads}
                </p>
              )}
            </div>

            {info.passwordRequired && !verified ? (
              <form onSubmit={handleVerify} className="space-y-3">
                <label className="block text-sm text-slate-300 flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-amber-400" />
                  <span>Password required</span>
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter link password"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm"
                />
                <button
                  type="submit"
                  className="w-full py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm cursor-pointer"
                >
                  Unlock Document
                </button>
              </form>
            ) : (
              <button
                onClick={handleDownload}
                disabled={downloading}
                className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{downloading ? 'Preparing link...' : 'Download File'}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}