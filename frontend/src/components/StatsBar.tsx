'use client';

import { Activity, Database, Wifi, WifiOff, Loader2, Globe } from 'lucide-react';
import { Stats, SystemStatus } from '@/lib/api';
import AlertsMenu from './AlertsMenu';
import AudioBriefingPlayer from './AudioBriefingPlayer';

interface Props {
  stats: Stats | null;
  status: SystemStatus | null;
  apiOnline: boolean;
  loading?: boolean;
}

interface StatItemProps {
  label: string;
  value: string | number | undefined;
  icon: React.ReactNode;
  loading?: boolean;
}

function StatItem({ label, value, icon, loading }: StatItemProps) {
  return (
    <div className="topbar-stat">
      {icon}
      <strong>
        {loading
          ? <span className="skeleton" style={{ display: 'inline-block', width: 28, height: 12, verticalAlign: 'middle', borderRadius: 4 }} />
          : (value ?? '—')
        }
      </strong>
      <span>{label}</span>
    </div>
  );
}

export default function StatsBar({ stats, status, apiOnline, loading }: Props) {
  const faissSize = status?.faiss?.index_size;

  return (
    <header className="topbar" role="banner">

      {/* ── Logo ── */}
      <div className="topbar-logo">
        <div className="logo-icon">
          <Globe size={13} color="#fff" strokeWidth={2.5} />
        </div>
        Web<span>Mining</span>
      </div>

      <div className="topbar-divider" />

      {/* ── Stats ── */}
      <div className="topbar-stats">
        <StatItem
          label="articles"
          value={stats?.total_articles?.toLocaleString()}
          icon={<Database size={12} style={{ color: 'var(--text-disabled)' }} />}
          loading={loading}
        />
        <StatItem
          label="embedded"
          value={stats?.embedded_articles?.toLocaleString()}
          icon={<Activity size={12} style={{ color: 'var(--text-disabled)' }} />}
          loading={loading}
        />
        {faissSize != null && (
          <StatItem
            label="in FAISS"
            value={faissSize.toLocaleString()}
            icon={<Database size={12} style={{ color: 'var(--text-disabled)' }} />}
            loading={loading}
          />
        )}
      </div>

      {/* ── Right side: audio + alerts + status ── */}
      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 12 }}>
        <AudioBriefingPlayer />
        <div className="topbar-divider" style={{ height: 16 }} />
        <AlertsMenu />
        <div className="topbar-divider" style={{ height: 16 }} />

        {/* API status chip */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 7,
          padding: '4px 10px',
          borderRadius: 99,
          background: loading ? 'var(--orange-bg)' : apiOnline ? 'var(--green-bg)' : 'var(--bg-tertiary)',
          border: `1px solid ${loading ? 'rgba(251,146,60,0.25)' : apiOnline ? 'rgba(74,222,128,0.2)' : 'var(--border)'}`,
          transition: 'background 300ms, border-color 300ms',
        }}>
          {loading ? (
            <Loader2
              size={11}
              style={{
                animation: 'spin 0.8s linear infinite',
                color: 'var(--orange)',
                flexShrink: 0,
              }}
            />
          ) : apiOnline ? (
            <div className="topbar-dot" />
          ) : (
            <WifiOff size={11} style={{ color: 'var(--text-disabled)', flexShrink: 0 }} />
          )}
          <span style={{
            fontSize: 11.5,
            fontWeight: 600,
            color: loading ? 'var(--orange)' : apiOnline ? 'var(--green)' : 'var(--text-muted)',
            letterSpacing: '-0.01em',
            transition: 'color 300ms',
          }}>
            {loading ? 'Connecting…' : apiOnline ? 'Live' : 'Offline'}
          </span>
        </div>
      </div>
    </header>
  );
}
