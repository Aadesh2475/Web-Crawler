'use client';

import {
  LayoutGrid,
  Settings,
  Bot,
  Leaf,
  Telescope,
  FlaskConical,
  Cpu,
  Heart,
  Circle,
  ChevronRight,
  BarChart2,
  Sparkles,
  Home,
  Flame,
  Radio,
  Globe,
  Cloud,
  DollarSign,
  Megaphone,
  Activity,
  Network,
  MessageSquare,
  FileText,
  Target,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { resolveVariant } from './CategoryBadge';

type View = 'feed' | 'pipeline' | 'analytics' | 'telemetry' | 'graph' | 'summy' | 'dossier' | 'scraping';

interface Props {
  topics: string[];
  activeTopic: string | null;
  stats: Record<string, number>;
  onSelect: (topic: string | null) => void;
  view: View;
  onViewChange: (v: View) => void;
  aiOpen?: boolean;
}

const TOPIC_ICONS: Record<string, React.ElementType> = {
  'artificial intelligence': Bot,
  'machine learning':        Bot,
  'ai':                      Bot,
  'climate change':          Leaf,
  'climate':                 Leaf,
  'environment':             Leaf,
  'space exploration':       Telescope,
  'space':                   Telescope,
  'geopolitics':             Globe,
  'weather':                 Cloud,
  'finance':                 DollarSign,
  'awareness':               Megaphone,
  'technology':              Cpu,
  'tech':                    Cpu,
  'health':                  Heart,
  'science':                 FlaskConical,
};

function topicIcon(topic: string): React.ElementType {
  const lower = topic.toLowerCase();
  for (const [k, v] of Object.entries(TOPIC_ICONS)) {
    if (lower.includes(k)) return v;
  }
  return Circle;
}

const ACCENT_COLORS: Record<string, string> = {
  blue:   'var(--accent)',
  green:  'var(--green)',
  purple: 'var(--purple)',
  orange: 'var(--orange)',
  red:    'var(--red)',
  slate:  'var(--slate)',
};

export default function Sidebar({ topics, activeTopic, stats, onSelect, view, onViewChange, aiOpen }: Props) {
  return (
    <nav className="sidebar" aria-label="Navigation">

      {/* ── Feed ── */}
      <div className="sidebar-section">
        <p className="sidebar-label">Feed</p>

        <SidebarBtn
          isActive={view === 'feed' && activeTopic === null}
          onClick={() => { onSelect(null); onViewChange('feed'); }}
          icon={<Home size={14} strokeWidth={2} />}
          label="Home"
        />
        <SidebarBtn
          isActive={view === 'feed' && activeTopic === 'popular'}
          onClick={() => { onSelect('popular'); onViewChange('feed'); }}
          icon={<Flame size={14} strokeWidth={2} />}
          label="Popular"
        />
        <SidebarBtn
          isActive={view === 'feed' && activeTopic === 'posts'}
          onClick={() => { onSelect('posts'); onViewChange('feed'); }}
          icon={<MessageSquare size={14} strokeWidth={2} />}
          label="Posts"
        />
      </div>

      {/* ── Explore ── */}
      <div className="sidebar-section">
        <p className="sidebar-label">Explore</p>
        {['geopolitics', 'weather', 'finance', 'awareness', 'technology'].map(topic => {
          const isActive = view === 'feed' && activeTopic === topic;
          const variant  = resolveVariant(topic);
          const color    = ACCENT_COLORS[variant] ?? 'var(--text-muted)';
          const Icon     = topicIcon(topic);

          return (
            <button
              key={topic}
              className={`sidebar-item${isActive ? ' active' : ''}`}
              onClick={() => { onSelect(topic); onViewChange('feed'); }}
              style={isActive ? { '--active-color': color } as React.CSSProperties : undefined}
            >
              <Icon
                size={14}
                strokeWidth={2}
                style={{ flexShrink: 0, color: isActive ? color : 'var(--text-disabled)', transition: 'color 150ms' }}
              />
              <span style={{ textTransform: 'capitalize', flex: 1, textAlign: 'left' }}>
                {topic}
              </span>
              {isActive && (
                <span style={{
                  width: 5, height: 5, borderRadius: '50%',
                  background: color, flexShrink: 0,
                  boxShadow: `0 0 6px ${color}`,
                }} />
              )}
            </button>
          );
        })}
      </div>

      {/* ── Tools ── */}
      <div className="sidebar-section">
        <p className="sidebar-label">Tools</p>

        <SidebarBtn
          id="nav-scraping"
          isActive={view === 'scraping'}
          onClick={() => onViewChange('scraping')}
          icon={<Target size={14} strokeWidth={2} />}
          label="Scraping Engine"
          chevron
          badge={<span style={{
            fontSize: 9, padding: '1px 5px', borderRadius: 99,
            background: 'rgba(59,130,246,0.12)', color: 'var(--accent)',
            fontWeight: 700, border: '1px solid var(--accent-border)',
            fontFamily: 'Geist Mono, monospace', letterSpacing: '0.02em',
          }}>CLI</span>}
        />
        <SidebarBtn
          id="nav-pipeline"
          isActive={view === 'pipeline'}
          onClick={() => onViewChange('pipeline')}
          icon={<Settings size={14} strokeWidth={2} />}
          label="Pipeline"
          chevron
        />
        <SidebarBtn
          id="nav-analytics"
          isActive={view === 'analytics'}
          onClick={() => onViewChange('analytics')}
          icon={<BarChart2 size={14} strokeWidth={2} />}
          label="Analytics"
          chevron
        />
        <SidebarBtn
          id="nav-telemetry"
          isActive={view === 'telemetry'}
          onClick={() => onViewChange('telemetry')}
          icon={<Activity size={14} strokeWidth={2} />}
          label="Telemetry"
          chevron
        />
        <SidebarBtn
          id="nav-graph"
          isActive={view === 'graph'}
          onClick={() => onViewChange('graph')}
          icon={<Network size={14} strokeWidth={2} />}
          label="Knowledge Graph"
          chevron
        />
        <SidebarBtn
          id="nav-dossier"
          isActive={view === 'dossier'}
          onClick={() => onViewChange('dossier')}
          icon={<FileText size={14} strokeWidth={2} />}
          label="Dossier Canvas"
          chevron
        />

        {/* SummyAI — with AI badge + notification dot */}
        <button
          id="nav-summy"
          className={`sidebar-item${aiOpen ? ' active' : ''}`}
          onClick={() => onViewChange('summy')}
        >
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <Sparkles
              size={14}
              strokeWidth={2}
              style={{ color: aiOpen ? 'var(--accent)' : 'var(--text-disabled)', transition: 'color 150ms' }}
            />
            {!aiOpen && (
              <span style={{
                position: 'absolute', top: -2, right: -2,
                width: 5, height: 5, borderRadius: '50%',
                background: 'var(--accent)',
                boxShadow: '0 0 0 1.5px var(--bg-secondary)',
              }} />
            )}
          </div>
          <span style={{ flex: 1, textAlign: 'left' }}>SummyAI</span>
          <span style={{
            fontSize: 9, padding: '1px 5px', borderRadius: 99,
            background: aiOpen ? 'var(--accent-dim)' : 'var(--bg-tertiary)',
            color: aiOpen ? 'var(--accent)' : 'var(--text-disabled)',
            fontWeight: 700,
            border: `1px solid ${aiOpen ? 'var(--accent-border)' : 'var(--border)'}`,
            fontFamily: 'Geist Mono, monospace',
            transition: 'all 150ms',
          }}>AI</span>
        </button>
      </div>

      {/* ── Footer ── */}
      <div style={{
        marginTop: 'auto',
        padding: '16px 18px 18px',
        borderTop: '1px solid var(--border-light)',
      }}>
        <p style={{
          fontSize: 10.5,
          color: 'var(--text-disabled)',
          lineHeight: 1.8,
          fontFamily: 'Geist Mono, monospace',
        }}>
          WebMining Pipeline<br />
          <span style={{ color: 'var(--text-muted)' }}>News · Wikipedia · Reddit</span>
        </p>
      </div>
    </nav>
  );
}

/* ── Reusable sidebar button ── */
interface SidebarBtnProps {
  id?: string;
  isActive: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  chevron?: boolean;
  badge?: React.ReactNode;
}

function SidebarBtn({ id, isActive, onClick, icon, label, chevron, badge }: SidebarBtnProps) {
  return (
    <button
      id={id}
      className={`sidebar-item${isActive ? ' active' : ''}`}
      onClick={onClick}
    >
      <span style={{
        flexShrink: 0,
        color: isActive ? 'var(--accent)' : 'var(--text-disabled)',
        transition: 'color 150ms',
        display: 'flex',
      }}>
        {icon}
      </span>
      <span style={{ flex: 1, textAlign: 'left' }}>{label}</span>
      {badge}
      {chevron && (
        <ChevronRight
          size={11}
          strokeWidth={2}
          style={{
            color: isActive ? 'var(--accent)' : 'var(--text-disabled)',
            transition: 'color 150ms, transform 150ms',
            transform: isActive ? 'translateX(1px)' : 'none',
            flexShrink: 0,
          }}
        />
      )}
    </button>
  );
}
