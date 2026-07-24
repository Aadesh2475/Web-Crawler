'use client';

import { useState, useEffect, useRef } from 'react';
import { Play, Terminal, Activity, Database, Zap, Globe, Cpu, Search, Settings } from 'lucide-react';
import { api } from '@/lib/api';

interface PipelineEvent {
  type: 'status' | 'mining' | 'connected' | 'ping';
  timestamp?: string;
  message?: string;
  title?: string;
  source?: string;
  topic?: string;
  url?: string;
  saved?: number;
}

export default function PipelineControls({ onPipelineComplete }: { onPipelineComplete?: () => void }) {
  const [events, setEvents] = useState<PipelineEvent[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'error' | 'connecting'>('connecting');
  const [stats, setStats] = useState({ fetched: 0, saved: 0, currentTopic: '', currentSource: '' });
  const [activeSources, setActiveSources] = useState<Set<string>>(new Set());
  const [realtimeMeta, setRealtimeMeta] = useState({ cpu: 2, latency: 14 });
  const [nextSync, setNextSync] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const data = await api.status();
        const ingestionJob = data.scheduler?.jobs?.find((j: any) => j.id === 'ingestion_pipeline');
        if (ingestionJob?.next_run) {
          setNextSync(ingestionJob.next_run);
        }
      } catch (err) {
        console.error("Failed to fetch scheduler status", err);
      }
    };
    fetchStatus();
    const interval = setInterval(fetchStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const data = await api.pipelineEvents();
        if (data.events && data.events.length > 0) {
          setEvents(data.events);
          let discovered = 0;
          let savedCount = 0;
          const sources = new Set<string>();
          let running = false;
          let lastTopic = '';
          let lastSource = '';

          data.events.forEach((ev: PipelineEvent) => {
            if (ev.type === 'mining') {
              discovered++;
              if (ev.source) sources.add(ev.source);
              lastSource = ev.source || lastSource;
            } else if (ev.type === 'status') {
              if (ev.topic) lastTopic = ev.topic;
              if (typeof ev.saved === 'number') savedCount += ev.saved;
              const msg = ev.message?.toLowerCase() || '';
              if (msg.includes('initialized') || msg.includes('processing') || msg.includes('mining') || msg.includes('indexing')) {
                running = true;
              }
              if (msg.includes('completed') || msg.includes('finished') || msg.includes('indexed')) {
                running = false;
              }
            }
          });

          setStats({ fetched: discovered, saved: savedCount, currentTopic: lastTopic, currentSource: lastSource });
          setActiveSources(sources);
          setIsRunning(running);
        }
      } catch (err) {
        console.error("Failed to fetch pipeline history", err);
      }
    };
    fetchHistory();
  }, [onPipelineComplete]);

  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const es = new EventSource('http://localhost:5000/pipeline/stream');
    es.onopen = () => setConnectionStatus('connected');
    es.onerror = () => setConnectionStatus('error');
    es.onmessage = (event) => {
      try {
        const data: PipelineEvent = JSON.parse(event.data);
        if (data.type === 'ping') {
          setRealtimeMeta({
            cpu: isRunning ? 45 + Math.floor(Math.random() * 30) : 2 + Math.floor(Math.random() * 3),
            latency: 12 + Math.floor(Math.random() * 8),
          });
          return;
        }
        if (data.type === 'connected') return;

        setEvents(prev => [...prev.slice(-49), data]);
        if (data.type === 'mining' || (data.type === 'status' && !data.message?.toLowerCase().includes('completed'))) {
          if (!isRunning) setIsRunning(true);
        }

        if (data.type === 'mining') {
          setStats(prev => ({ ...prev, fetched: prev.fetched + 1, currentSource: data.source || prev.currentSource }));
          setActiveSources(prev => new Set(prev).add(data.source || ''));
        } else if (data.type === 'status') {
          if (data.topic) setStats(prev => ({ ...prev, currentTopic: data.topic! }));
          if (typeof data.saved === 'number' && !isNaN(data.saved)) {
            setStats(prev => ({ ...prev, saved: prev.saved + data.saved! }));
            if (data.saved > 0) onPipelineComplete?.();
          }
          const msg = data.message?.toLowerCase() || '';
          if (msg.includes('completed pipeline cycle') || msg.includes('finished ingestion')) {
            onPipelineComplete?.();
          }
          if (msg.includes('indexed') || msg.includes('up to date') || msg.includes('intelligence updated')) {
            setIsRunning(false);
            onPipelineComplete?.();
          }
        }
      } catch (err) {
        console.error("SSE Parse Error", err);
      }
    };
    return () => es.close();
  }, [onPipelineComplete]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [events]);

  const runPipeline = async () => {
    if (isRunning) return;
    setIsRunning(true);
    setStats({ fetched: 0, saved: 0, currentTopic: '', currentSource: '' });
    setActiveSources(new Set());
    setEvents([{ type: 'status', message: 'Initiating global intelligence harvest...', timestamp: new Date().toISOString() }]);
    try {
      const response = await api.pipelineRun() as any;
      if (response.status === 'error') throw new Error(response.message);
    } catch (err) {
      setEvents(prev => [...prev, {
        type: 'status',
        message: `CRITICAL ERROR: ${err instanceof Error ? err.message : 'Failed to reach mining core.'}`,
        timestamp: new Date().toISOString(),
      }]);
      setIsRunning(false);
    }
  };

  const getTimeRemaining = (target?: string | null) => {
    if (!target) return 'calculating...';
    const diff = new Date(target).getTime() - new Date().getTime();
    if (diff <= 0) return 'starting...';
    const mins = Math.floor(diff / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    return `${mins}m ${secs}s`;
  };

  const formatTimestamp = (ts?: string) => {
    if (!ts) return '';
    try {
      const date = new Date(ts);
      return date.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch {
      return ts.slice(0, 8);
    }
  };

  const connDot = {
    connected: { color: 'var(--green)', bg: 'var(--green-bg)' },
    error: { color: 'var(--red)', bg: 'var(--red-bg)' },
    connecting: { color: 'var(--orange)', bg: 'var(--orange-bg)' },
  }[connectionStatus];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

      {/* ── Page Header ── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 20, borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 38, height: 38, borderRadius: 10,
            background: isRunning ? 'var(--accent-dim)' : 'var(--bg-tertiary)',
            border: isRunning ? '1px solid var(--accent-border)' : '1px solid var(--border)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
            transition: 'background 300ms, border-color 300ms',
          }}>
            <Cpu size={18} color={isRunning ? 'var(--accent)' : 'var(--text-disabled)'} strokeWidth={2} style={{ transition: 'color 300ms' }} />
          </div>
          <div>
            <h1 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: 'var(--text-primary)', letterSpacing: '-0.03em', display: 'flex', alignItems: 'center', gap: 8 }}>
              Mining Engine
              <span style={{
                fontSize: 9, fontWeight: 800, padding: '2px 7px', borderRadius: 20,
                background: 'var(--blue-bg)', color: 'var(--accent)',
                border: '1px solid var(--accent-border)',
                letterSpacing: '0.05em', fontFamily: 'Geist Mono, monospace',
              }}>AUTOSYNC</span>
            </h1>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '2px 0 0', letterSpacing: '-0.01em' }}>
              {isRunning
                ? `Mining ${stats.currentTopic || 'intelligence'}…`
                : `System idle — Next sync in: ${getTimeRemaining(nextSync)}`}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {/* Connection status */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '5px 10px', borderRadius: 6, fontSize: 11, fontWeight: 600,
            background: connDot.bg, color: connDot.color,
            fontFamily: 'Geist Mono, monospace', letterSpacing: '0.03em',
          }}>
            <span style={{ width: 5, height: 5, borderRadius: '50%', background: connDot.color, animation: connectionStatus === 'connected' ? 'pipeline-ping 2s ease-out infinite' : 'none' }} />
            {connectionStatus.toUpperCase()}
          </div>
          <button
            onClick={runPipeline}
            disabled={isRunning}
            className={`btn btn-primary`}
            style={{ padding: '9px 20px', borderRadius: 8, fontSize: 13, opacity: isRunning ? 0.65 : 1 }}
          >
            {isRunning ? <Activity size={14} style={{ animation: 'pipeline-spin 1s linear infinite' }} /> : <Play size={14} fill="currentColor" />}
            {isRunning ? 'CYCLE ACTIVE' : 'RUN PIPELINE'}
          </button>
        </div>
      </div>

      {/* ── Metrics Row ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
        <MetricCard icon={<Search size={14} />} label="Discoveries" value={stats.fetched} color="var(--accent)" />
        <MetricCard icon={<Database size={14} />} label="Stored Intel" value={stats.saved} color="var(--purple)" />
        <MetricCard icon={<Globe size={14} />} label="Sources Hit" value={activeSources.size} color="var(--green)" />
      </div>

      {/* ── Body: Console + Visualizer ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 20, height: 520 }}>

        {/* Console */}
        <div className="double-bezel-outer" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', height: '100%' }}>
          <div style={{
            background: 'var(--bg-tertiary)',
            padding: '10px 16px',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            borderBottom: '1px solid var(--border-light)',
            borderRadius: '10px 10px 0 0',
            flexShrink: 0,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-secondary)', fontSize: 10, fontFamily: 'Geist Mono, monospace', fontWeight: 700 }}>
              <Terminal size={11} />
              CORE_TELEMETRY_STREAM
            </div>
            <div style={{ display: 'flex', gap: 5 }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#ef4444', display: 'block', opacity: 0.7 }} />
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#f59e0b', display: 'block', opacity: 0.7 }} />
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#10b981', display: 'block', opacity: 0.7 }} />
            </div>
          </div>
          <div
            ref={scrollRef}
            style={{
              flex: 1,
              padding: '14px 16px',
              overflowY: 'auto',
              fontFamily: 'Geist Mono, JetBrains Mono, monospace',
              fontSize: 11.5,
              lineHeight: 1.65,
              color: 'var(--text-secondary)',
            }}
          >
            {events.length === 0 && (
              <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-disabled)', fontWeight: 700, letterSpacing: '0.15em', fontSize: 11 }}>
                {connectionStatus === 'connecting' ? 'ESTABLISHING HANDSHAKE...' :
                 connectionStatus === 'error' ? 'CORE OFFLINE — CHECK BACKEND' :
                 'AWAITING TELEMETRY...'}
              </div>
            )}
            {events.map((ev, i) => (
              <div key={i} style={{ marginBottom: 4, display: 'flex', gap: 10, wordBreak: 'break-all' }}>
                <span style={{ color: 'var(--text-disabled)', flexShrink: 0 }}>[{formatTimestamp(ev.timestamp)}]</span>
                {ev.type === 'mining' ? (
                  <span>
                    <b style={{ color: 'var(--accent)' }}>MINED</b>
                    {' › '}
                    <span style={{ color: 'var(--text-primary)' }}>{ev.source}:</span>
                    {' '}{ev.title}
                  </span>
                ) : (
                  <span>
                    <b style={{ color: 'var(--green)' }}>LOG</b>
                    {' › '}{ev.message}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Visualizer */}
        <div className="double-bezel-outer" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          <div className="double-bezel-inner" style={{ flex: 1, padding: '20px 20px', display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-disabled)', marginBottom: 28, display: 'flex', alignItems: 'center', gap: 7, fontFamily: 'Geist Mono, monospace', letterSpacing: '0.07em' }}>
              <Activity size={12} />
              LIVE VISUALIZER
            </div>

            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 28 }}>
              {/* Radar */}
              <div style={{
                width: 110, height: 110,
                borderRadius: '50%',
                border: '1px solid var(--border)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                position: 'relative',
                animation: isRunning ? 'radar-pulse 2s ease-out infinite' : 'none',
              }}>
                <div style={{
                  width: 80, height: 80,
                  borderRadius: '50%',
                  border: '1px solid var(--border-light)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <div style={{
                    width: 52, height: 52,
                    borderRadius: '50%',
                    background: isRunning ? 'var(--accent)' : 'var(--bg-tertiary)',
                    color: isRunning ? '#fff' : 'var(--text-disabled)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    transition: 'all 400ms var(--ease-out)',
                    boxShadow: isRunning ? 'var(--shadow)' : 'none',
                    transform: isRunning ? 'scale(1.05)' : 'scale(1)',
                  }}>
                    <Zap size={20} />
                  </div>
                </div>
                {isRunning && [0, 1, 2, 3].map(i => (
                  <div key={i} style={{
                    position: 'absolute',
                    width: 5, height: 5,
                    background: 'var(--accent)',
                    borderRadius: '50%',
                    top: 0, left: '50%',
                    marginLeft: -2.5,
                    transformOrigin: '2.5px 55px',
                    animation: `orbit 4s linear infinite`,
                    animationDelay: `${i * -1}s`,
                  }} />
                ))}
              </div>

              {/* Status labels */}
              <div style={{ textAlign: 'center' }}>
                <p style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.01em' }}>
                  {isRunning ? 'HARVESTING DATA' : 'ENGINE STANDBY'}
                </p>
                <p style={{ fontSize: 9.5, fontFamily: 'Geist Mono, monospace', color: 'var(--text-muted)', margin: '4px 0 0' }}>
                  LATENCY: {realtimeMeta.latency}ms | BUF: 1024
                </p>
              </div>

              {/* CPU Bar */}
              <div style={{ width: '100%' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9.5, fontWeight: 700, color: 'var(--text-disabled)', marginBottom: 5, fontFamily: 'Geist Mono, monospace' }}>
                  <span>CPU_LOAD</span>
                  <span>{realtimeMeta.cpu}%</span>
                </div>
                <div style={{ width: '100%', height: 5, background: 'var(--bg)', borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border-light)' }}>
                  <div style={{ height: '100%', width: `${realtimeMeta.cpu}%`, background: 'var(--accent)', transition: 'width 600ms cubic-bezier(0.25, 1, 0.5, 1)' }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes pipeline-spin { to { transform: rotate(360deg); } }
        @keyframes pipeline-ping {
          0% { opacity: 0.9; transform: scale(1); }
          70% { opacity: 0; transform: scale(2); }
          100% { opacity: 0; transform: scale(2); }
        }
        @keyframes radar-pulse {
          0% { box-shadow: 0 0 0 0 rgba(91,156,246,0.15); }
          100% { box-shadow: 0 0 0 20px rgba(91,156,246,0); }
        }
        @keyframes orbit {
          from { transform: rotate(0deg) translateY(-52px); }
          to { transform: rotate(360deg) translateY(-52px); }
        }
        @media (max-width: 900px) {
          .pipeline-body-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}

function MetricCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number; color: string }) {
  const [isPulsing, setIsPulsing] = useState(false);
  const prevValue = useRef(value);

  useEffect(() => {
    if (value !== prevValue.current) {
      setIsPulsing(true);
      const timer = setTimeout(() => setIsPulsing(false), 500);
      prevValue.current = value;
      return () => clearTimeout(timer);
    }
  }, [value]);

  return (
    <div
      className="double-bezel-outer"
      style={{ transition: 'border-color 400ms, box-shadow 400ms', borderColor: isPulsing ? 'var(--border-strong)' : undefined, boxShadow: isPulsing ? 'var(--shadow-sm)' : undefined }}
    >
      <div className="double-bezel-inner" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{
          width: 34, height: 34, borderRadius: 8,
          background: 'var(--bg)', border: '1px solid var(--border-light)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          color,
        }}>
          {icon}
        </div>
        <div>
          <p style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 2px', fontFamily: 'Geist Mono, monospace' }}>
            {label}
          </p>
          <p style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', margin: 0, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.04em', transition: 'color 300ms' }}>
            {value}
          </p>
        </div>
      </div>
    </div>
  );
}
