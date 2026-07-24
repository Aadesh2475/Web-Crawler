'use client';

import { useEffect, useState } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar,
} from 'recharts';
import { TrendingUp, PieChart as PieIcon, BarChart2, Activity } from 'lucide-react';
import VIPLeaderboard from './VIPLeaderboard';
import MarketOverlayChart from './MarketOverlayChart';
import PredictiveTrends from './PredictiveTrends';
import PredictiveRiskDesk from './PredictiveRiskDesk';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000';

const COLORS = ['#6ba3e8', '#6bcf8b', '#e8a060', '#a78bfa', '#e87070', '#6bbfe8'];
const TOPIC_COLORS: Record<string, string> = {};

function getTopicColor(topic: string, idx: number) {
  if (!TOPIC_COLORS[topic]) {
    TOPIC_COLORS[topic] = COLORS[idx % COLORS.length];
  }
  return TOPIC_COLORS[topic];
}

// ─── Timeline Chart ──────────────────────────────────────────────────────────

interface TimelineRow { date: string; topic: string; count: number; }

function TimelineChart({ days = 14 }: { days?: number }) {
  const [data, setData] = useState<Record<string, number | string>[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API}/stats/timeline?days=${days}`)
      .then(r => r.json())
      .then(json => {
        const rows: TimelineRow[] = json.data?.data ?? [];
        const pivot: Record<string, Record<string, number>> = {};
        const topicSet = new Set<string>();
        for (const row of rows) {
          if (!row.topic || !row.date) continue;
          topicSet.add(row.topic);
          if (!pivot[row.date]) pivot[row.date] = {};
          pivot[row.date][row.topic] = row.count;
        }
        const topicList = Array.from(topicSet);
        setTopics(topicList);
        setData(
          Object.entries(pivot)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([date, counts]) => {
              const row: Record<string, number | string> = { date };
              for (const t of topicList) {
                row[t] = counts[t] ?? 0;
              }
              return row;
            })
        );
      })
      .catch((e) => console.error("Timeline data load failed:", e))
      .finally(() => setLoading(false));
  }, [days]);

  if (loading) return <div className="skeleton" style={{ height: 260, width: '100%', borderRadius: 8 }} />;
  if (!data.length) return <p style={{ fontSize: 13, color: 'var(--text-muted)', padding: '20px 0' }}>No timeline data yet.</p>;

  return (
    <div style={{ width: '100%', height: 260 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" vertical={false} />
          <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{ fontSize: 12, background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text-primary)' }}
            labelStyle={{ fontWeight: 600 }}
          />
          <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 10, paddingTop: 10, color: 'var(--text-muted)' }} />
          {topics.map((t, i) => (
            <Line
              key={t}
              type="monotone"
              dataKey={t}
              stroke={getTopicColor(t, i)}
              strokeWidth={1.5}
              dot={false}
              activeDot={{ r: 3 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ─── Source Breakdown Chart ───────────────────────────────────────────────────

interface SourceRow { topic: string; source: string; count: number; }

const SOURCE_LABELS: Record<string, string> = {
  gnews: 'Google News',
  news: 'Global News Web',
  reddit: 'Reddit Intelligence',
  arxiv: 'arXiv Research',
  wikipedia: 'Wikipedia Docs',
  social: 'Social Networks',
  x: 'X / Twitter',
  instagram: 'Instagram Intel',
  facebook: 'Facebook Feed',
  tweet: 'X / Twitter'
};

function formatSourceName(src: string): string {
  if (!src) return 'Unknown Source';
  if (SOURCE_LABELS[src.toLowerCase()]) return SOURCE_LABELS[src.toLowerCase()];
  return src.charAt(0).toUpperCase() + src.slice(1);
}

function SourcePieChart({ topic }: { topic?: string | null }) {
  const [data, setData] = useState<{ name: string; value: number }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = topic ? `?topic=${encodeURIComponent(topic)}` : '';
    fetch(`${API}/stats/sources${q}`)
      .then(r => r.json())
      .then(json => {
        const rows: SourceRow[] = json.data?.data ?? [];
        const agg: Record<string, number> = {};
        for (const row of rows) {
          if (!row.source) continue;
          const formattedName = formatSourceName(row.source);
          agg[formattedName] = (agg[formattedName] ?? 0) + row.count;
        }
        setData(Object.entries(agg).map(([name, value]) => ({ name, value })));
      })
      .catch((e) => console.error("Source distribution data load failed:", e))
      .finally(() => setLoading(false));
  }, [topic]);

  if (loading) return <div className="skeleton" style={{ height: 200, width: '100%', borderRadius: 8 }} />;
  if (!data.length) return <p style={{ fontSize: 13, color: 'var(--text-muted)', padding: '20px 0' }}>No source data yet.</p>;

  return (
    <div style={{ width: '100%', height: 200 }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={52}
            outerRadius={80}
            paddingAngle={3}
            dataKey="value"
            nameKey="name"
            label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
            labelLine={false}
          >
            {data.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{ fontSize: 12, background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text-primary)' }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

// ─── Trending Topics Bar Chart ────────────────────────────────────────────────

interface TrendRow { topic: string; recent_count: number; }

function TrendingChart() {
  const [data, setData] = useState<TrendRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API}/topics/trending`)
      .then(r => r.json())
      .then(json => setData(json.data?.trending ?? json.trending ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="skeleton" style={{ height: 160, borderRadius: 8 }} />;
  if (!data.length) return <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>No trending data (run pipeline first).</p>;

  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 40, left: 10, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" horizontal={false} />
        <XAxis type="number" hide />
        <YAxis dataKey="topic" type="category" tick={{ fontSize: 11, fill: 'var(--text-secondary)', fontWeight: 500 }} width={120} axisLine={false} tickLine={false} />
        <Tooltip
          cursor={{ fill: 'var(--bg-hover)', opacity: 0.4 }}
          contentStyle={{ fontSize: 12, background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text-primary)' }}
        />
        <Bar dataKey="recent_count" name="Articles (24h)" radius={[0, 6, 6, 0]} barSize={16}>
          {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// ─── Premium Analytics Card ───────────────────────────────────────────────────

interface AnalyticsCardProps {
  title: string;
  subtitle?: string;
  icon?: React.ElementType;
  children: React.ReactNode;
  accent?: string;
}

function AnalyticsCard({ title, subtitle, icon: Icon, children, accent = 'var(--accent)' }: AnalyticsCardProps) {
  return (
    <div className="double-bezel-outer">
      <div className="double-bezel-inner" style={{ padding: '20px 24px' }}>
        {/* Card header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20, paddingBottom: 14, borderBottom: '1px solid var(--border-light)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {Icon && (
              <div style={{
                width: 30, height: 30, borderRadius: 8,
                background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>
                <Icon size={14} color={accent} />
              </div>
            )}
            <div>
              <h3 style={{ fontSize: 13, fontWeight: 700, margin: 0, color: 'var(--text-primary)', letterSpacing: '-0.2px' }}>{title}</h3>
              {subtitle && <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2, marginBottom: 0 }}>{subtitle}</p>}
            </div>
          </div>
        </div>
        <div>{children}</div>
      </div>
    </div>
  );
}

interface Props {
  activeTopic: string | null;
}

// ─── Analytics Dashboard Panel ────────────────────────────────────────────────

export default function AnalyticsPanel({ activeTopic }: Props) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28, paddingBottom: 32 }}>

      {/* ── Page Header ── */}
      <div style={{ paddingBottom: 20, borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 38, height: 38, borderRadius: 10,
            background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            <Activity size={18} color="var(--accent)" strokeWidth={2} />
          </div>
          <div>
            <h1 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: 'var(--text-primary)', letterSpacing: '-0.03em' }}>
              Analytics
            </h1>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '2px 0 0', letterSpacing: '-0.01em' }}>
              Ingestion statistics, source coverage, and entity intelligence
            </p>
          </div>
        </div>
      </div>

      {/* ── Timeline ── */}
      <AnalyticsCard
        title="Collection Intelligence Timeline"
        subtitle="Articles indexed per category over the last 14 days"
        icon={TrendingUp}
      >
        <TimelineChart />
      </AnalyticsCard>

      {/* ── Source + Trending side-by-side ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 24 }}>
        <AnalyticsCard title="Source Distribution" subtitle="Breakdown by origin for current focus" icon={PieIcon}>
          <SourcePieChart topic={activeTopic} />
        </AnalyticsCard>

        <AnalyticsCard title="Topic Velocity" subtitle="Highest volume categories crawled in last 24h" icon={BarChart2}>
          <div style={{ minHeight: 240 }}>
            <TrendingChart />
          </div>
        </AnalyticsCard>
      </div>

      {/* ── Entity Leaderboard ── */}
      <AnalyticsCard
        title="Entity Recognition (NER) Leaderboard"
        subtitle="Most influential People and Organizations in current news cycle"
      >
        <VIPLeaderboard />
      </AnalyticsCard>

      {/* ── Market Sentiment ── */}
      <AnalyticsCard
        title="Market Sentiment Correlation"
        subtitle="AI Sentiment vs Mock Asset Price Performance"
      >
        <MarketOverlayChart />
      </AnalyticsCard>

      {/* ── Predictive Trends ── */}
      <AnalyticsCard
        title="Neural Sentiment Forecasting"
        subtitle="Predictive trajectories based on sentiment momentum and mention velocity"
      >
        <PredictiveTrends />
      </AnalyticsCard>

      {/* ── Predictive Risk Desk ── */}
      <div style={{ borderTop: '1px solid var(--border)', paddingTop: 32, marginTop: 4 }}>
        <PredictiveRiskDesk />
      </div>
    </div>
  );
}
