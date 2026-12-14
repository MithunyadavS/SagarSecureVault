import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  HardDrive,
  Link2,
  Activity,
  ArrowUpRight,
  Image as ImageIcon,
  File as FileIcon,
  ShieldCheck,
} from 'lucide-react';
import api from '../services/api';

const formatBytes = (bytes = 0) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const getTypeMeta = (mimeType = '') => {
  if (mimeType === 'application/pdf') {
    return {
      label: 'PDF',
      icon: FileText,
      badgeClass: 'bg-rose-500/10 text-rose-300 border-rose-500/25',
    };
  }
  if (mimeType.startsWith('image/')) {
    return {
      label: 'IMAGE',
      icon: ImageIcon,
      badgeClass: 'bg-sky-500/10 text-sky-300 border-sky-500/25',
    };
  }
  if (mimeType === 'text/plain') {
    return {
      label: 'TEXT',
      icon: FileText,
      badgeClass: 'bg-amber-500/10 text-amber-300 border-amber-500/25',
    };
  }
  return {
    label: 'FILE',
    icon: FileIcon,
    badgeClass: 'bg-slate-800 text-slate-300 border-slate-700',
  };
};

export default function Dashboard() {
  const [stats, setStats] = useState({ totalDocuments: 0, totalStorageBytes: 0, documents: [] });
  const [sharesCount, setSharesCount] = useState(0);
  const [logsCount, setLogsCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/documents'), api.get('/shares'), api.get('/audit-logs')])
      .then(([docsRes, sharesRes, logsRes]) => {
        setStats(docsRes.data.data);
        const activeShares = sharesRes.data.data.filter((s) => s.isActive).length;
        setSharesCount(activeShares);
        setLogsCount(logsRes.data.data.length);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const pdfCount = stats.documents.filter((d) => d.mimeType === 'application/pdf').length;
  const imageCount = stats.documents.filter((d) => d.mimeType?.startsWith('image/')).length;

  const metricCards = [
    {
      label: 'Total Documents',
      value: loading ? '—' : stats.totalDocuments,
      icon: FileText,
      valueClass: 'text-white',
      iconClass: 'text-slate-400 bg-slate-800/80',
    },
    {
      label: 'Storage Used',
      value: loading ? '—' : formatBytes(stats.totalStorageBytes),
      icon: HardDrive,
      valueClass: 'text-white',
      iconClass: 'text-sky-400 bg-sky-500/10',
    },
    {
      label: 'Active Share Links',
      value: loading ? '—' : sharesCount,
      icon: Link2,
      valueClass: 'text-emerald-400',
      iconClass: 'text-emerald-400 bg-emerald-500/10',
    },
    {
      label: 'Audit Events',
      value: loading ? '—' : logsCount,
      icon: Activity,
      valueClass: 'text-white',
      iconClass: 'text-amber-400 bg-amber-500/10',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white tracking-tight">Dashboard</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Vault activity summary, storage usage, and recent files
          </p>
        </div>
        <Link
          to="/files"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors"
        >
          <span>Open Vault</span>
          <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metricCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-slate-900/90 border border-slate-800 hover:border-slate-700/80 rounded-xl p-4 transition-colors"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-400">{card.label}</p>
                <span className={`p-2 rounded-lg ${card.iconClass}`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <p className={`text-2xl font-semibold mt-2 tabular-nums ${card.valueClass}`}>
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-slate-900/90 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-white">Recent Documents</h2>
            <Link
              to="/files"
              className="text-xs text-emerald-400 hover:text-emerald-300 font-medium"
            >
              View all
            </Link>
          </div>

          {loading ? (
            <p className="text-sm text-slate-400 py-4">Loading recent files...</p>
          ) : stats.documents.length === 0 ? (
            <p className="text-sm text-slate-400 py-4">No documents uploaded yet.</p>
          ) : (
            <div className="divide-y divide-slate-800/80 text-sm">
              {stats.documents.slice(0, 5).map((doc) => {
                const meta = getTypeMeta(doc.mimeType);
                const BadgeIcon = meta.icon;
                return (
                  <div
                    key={doc.id}
                    className="py-3 flex items-center justify-between gap-3 hover:bg-slate-800/30 px-2 -mx-2 rounded-lg transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-medium shrink-0 ${meta.badgeClass}`}
                      >
                        <BadgeIcon className="w-3 h-3" />
                        {meta.label}
                      </span>
                      <span className="text-slate-200 font-medium truncate">{doc.name}</span>
                    </div>
                    <span className="text-slate-400 text-xs whitespace-nowrap tabular-nums">
                      {formatBytes(doc.size)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-semibold text-white">Storage & Access</h2>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
                <span className="text-slate-400">PDF Documents (Loaded)</span>
                <span className="text-slate-200 font-semibold tabular-nums">{pdfCount}</span>
              </div>
              <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
                <span className="text-slate-400">Images (Loaded)</span>
                <span className="text-slate-200 font-semibold tabular-nums">{imageCount}</span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800/80 flex flex-col gap-2">
            <Link
              to="/shares"
              className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-800/60 hover:bg-slate-800 text-xs text-slate-200 transition-colors"
            >
              <span>Manage Share Links</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
            </Link>
            <Link
              to="/logs"
              className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-800/60 hover:bg-slate-800 text-xs text-slate-200 transition-colors"
            >
              <span>Inspect Audit Logs</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}