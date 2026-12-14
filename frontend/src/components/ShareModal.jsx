import { useState } from 'react';
import { X, Copy, Check } from 'lucide-react';
import api from '../services/api';

export default function ShareModal({ doc, onClose, onCreated }) {
  const [expiresInHours, setExpiresInHours] = useState(24);
  const [maxDownloads, setMaxDownloads] = useState(3);
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdShare, setCreatedShare] = useState(null);
  const [copied, setCopied] = useState(false);

  if (!doc) return null;

  const resolvedShareUrl = createdShare?.shareUrl
    ? `${window.location.origin}/share/${createdShare.token || createdShare.shareUrl.split('/share/')[1] || ''}`
    : '';

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        documentId: doc.id,
        expiresInHours: Number(expiresInHours),
        maxDownloads: maxDownloads ? Number(maxDownloads) : null,
        password: password.trim() || undefined,
      };
      const res = await api.post('/shares', payload);
      setCreatedShare(res.data.data);
      onCreated?.();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create share link');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!resolvedShareUrl) return;
    await navigator.clipboard.writeText(resolvedShareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl p-6 text-white">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold">Share &ldquo;{doc.name}&rdquo;</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded bg-red-500/15 border border-red-500/40 text-red-300 text-sm">
            {error}
          </div>
        )}

        {createdShare ? (
          <div className="space-y-4">
            <p className="text-sm text-emerald-400">
              Share link generated. Copy it now—raw tokens are not stored in the database.
            </p>
            <div className="flex items-center gap-2 bg-slate-950 border border-slate-700 rounded-lg p-2.5">
              <input
                type="text"
                readOnly
                value={resolvedShareUrl}
                className="w-full bg-transparent text-xs text-slate-200 focus:outline-none"
              />
              <button
                onClick={handleCopy}
                className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <button
              onClick={onClose}
              className="w-full py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-sm text-slate-300 mb-1">Expires in (hours)</label>
              <select
                value={expiresInHours}
                onChange={(e) => setExpiresInHours(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm"
              >
                <option value={1}>1 hour</option>
                <option value={24}>24 hours</option>
                <option value={168}>7 days (168h)</option>
                <option value={720}>30 days (720h)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm text-slate-300 mb-1">Max Downloads (optional)</label>
              <input
                type="number"
                min={1}
                value={maxDownloads}
                onChange={(e) => setMaxDownloads(e.target.value)}
                placeholder="Unlimited if blank"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm text-slate-300 mb-1">Password Protection (optional)</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Leave blank for open link"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Generating...' : 'Create Share Link'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}