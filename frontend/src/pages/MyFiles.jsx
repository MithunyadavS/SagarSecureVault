import { useEffect, useState } from 'react';
import {
  Upload,
  Download,
  Share2,
  Trash2,
  Search,
  FileText,
  Image as ImageIcon,
  File as FileIcon,
} from 'lucide-react';
import api from '../services/api';
import ShareModal from '../components/ShareModal';

const formatBytes = (bytes = 0) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const getTypeBadge = (mimeType = '') => {
  if (mimeType === 'application/pdf') {
    return {
      label: 'PDF',
      icon: FileText,
      classes: 'bg-rose-500/10 text-rose-300 border-rose-500/25',
    };
  }
  if (mimeType.startsWith('image/')) {
    const subtype = mimeType.split('/')[1]?.toUpperCase() || 'IMAGE';
    return {
      label: subtype,
      icon: ImageIcon,
      classes: 'bg-sky-500/10 text-sky-300 border-sky-500/25',
    };
  }
  if (mimeType === 'text/plain') {
    return {
      label: 'TEXT',
      icon: FileText,
      classes: 'bg-amber-500/10 text-amber-300 border-amber-500/25',
    };
  }
  return {
    label: 'FILE',
    icon: FileIcon,
    classes: 'bg-slate-800 text-slate-300 border-slate-700',
  };
};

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

export default function MyFiles() {
  const [documents, setDocuments] = useState([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [uploading, setUploading] = useState(false);
  const [busyDocId, setBusyDocId] = useState(null);
  const [error, setError] = useState('');
  const [shareTarget, setShareTarget] = useState(null);

  const loadDocuments = async () => {
    try {
      const res = await api.get('/documents', {
        params: { search: search.trim() || undefined, type: typeFilter },
      });
      setDocuments(res.data.data.documents);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load documents');
    }
  };

  useEffect(() => {
    loadDocuments();
  }, [typeFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadDocuments();
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      await api.post('/documents', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await loadDocuments();
    } catch (err) {
      setError(err.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDownload = async (doc) => {
    setError('');
    setBusyDocId(doc.id);
    try {
      const res = await api.get(`/documents/${doc.id}/download`);
      const { downloadUrl, name } = res.data.data;
      await triggerBrowserDownload(downloadUrl, name || doc.name);
    } catch (err) {
      setError(err.response?.data?.message || 'Download failed');
    } finally {
      setBusyDocId(null);
    }
  };

  const handleDelete = async (docId) => {
    setError('');
    setBusyDocId(docId);
    try {
      await api.delete(`/documents/${docId}`);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
    } catch (err) {
      setError(err.response?.data?.message || 'Delete failed');
    } finally {
      setBusyDocId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white tracking-tight">My Files</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Encrypted vault storage with signed short-lived access links
          </p>
        </div>

        <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm cursor-pointer transition-colors">
          <Upload className="w-4 h-4 shrink-0" />
          <span>{uploading ? 'Uploading...' : 'Upload Document'}</span>
          <input
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
            onChange={handleUpload}
            disabled={uploading}
            className="hidden"
          />
        </label>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-500/15 border border-red-500/40 text-red-300 text-sm">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 min-w-60">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by file name..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-800 focus:border-emerald-500/60 focus:outline-none text-sm text-white placeholder:text-slate-500"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sm text-white cursor-pointer transition-colors whitespace-nowrap"
          >
            Search
          </button>
        </form>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 focus:border-emerald-500/60 focus:outline-none text-sm text-white cursor-pointer"
        >
          <option value="all">All Types</option>
          <option value="pdf">PDF</option>
          <option value="image">Images</option>
          <option value="text">Text</option>
        </select>
      </div>

      <div className="bg-slate-900/90 border border-slate-800 rounded-xl overflow-x-auto shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 bg-slate-950/50 text-slate-400 text-xs uppercase tracking-wider">
            <tr>
              <th className="py-3 px-4">File Name</th>
              <th className="py-3 px-4">Type</th>
              <th className="py-3 px-4">Size</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {documents.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-8 px-4 text-center text-slate-400">
                  No matching documents found.
                </td>
              </tr>
            ) : (
              documents.map((doc) => {
                const badge = getTypeBadge(doc.mimeType);
                const BadgeIcon = badge.icon;
                const isBusy = busyDocId === doc.id;

                return (
                  <tr key={doc.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4 text-white font-medium break-all sm:break-normal">
                      {doc.name}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-medium ${badge.classes}`}
                      >
                        <BadgeIcon className="w-3.5 h-3.5" />
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-300 whitespace-nowrap tabular-nums">
                      {formatBytes(doc.size)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDownload(doc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 text-xs font-medium cursor-pointer transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setShareTarget(doc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-50 text-emerald-300 text-xs font-medium cursor-pointer transition-colors"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          Share
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(doc.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-red-500/15 hover:bg-red-500/25 disabled:opacity-50 text-red-300 text-xs font-medium cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <ShareModal doc={shareTarget} onClose={() => setShareTarget(null)} />
    </div>
  );
}