'use client';

import { useEffect, useState, useRef, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import { api } from '@/lib/api';
import { Database, Activity, Target, Cpu, History, Zap, CheckCircle2, Lock, Search, AlertCircle, PauseCircle, ChevronRight, BarChart2, BookOpen, Network } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

interface ScrapingEngineProps {
  initialEntity?: string;
  onComplete?: () => void;
}

const CONTEXT_OPTIONS = [
  { id: '', label: 'General Info' },
  { id: 'recent news', label: 'Recent News' },
  { id: 'financials', label: 'Financials' },
  { id: 'controversies', label: 'Controversies' },
  { id: 'AI products', label: 'AI & Products' },
];

export default function ScrapingEngine({ initialEntity = '', onComplete }: ScrapingEngineProps) {
  const { data: session, status } = useSession();

  const [entity, setEntity]           = useState(initialEntity);
  const [debouncedEntity, setDebouncedEntity] = useState(initialEntity);
  const [recommendations, setRecommendations] = useState<string[]>([]);
  const [showRecs, setShowRecs]       = useState(false);
  const [context, setContext]         = useState('');
  
  const [jobId, setJobId]             = useState<string | null>(null);
  const [isScraping, setIsScraping]   = useState(false);
  const [hasFinished, setHasFinished] = useState(false);
  const [metrics, setMetrics]         = useState({ hits: 0, analyzed: 0, fetched: 0, stored: 0 });
  const [logs, setLogs]               = useState<Array<{ time: string; msg: string; status?: string }>>([]);
  const [history, setHistory]         = useState<any[]>([]);
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Search Debouncing
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedEntity(entity);
    }, 500);
    return () => clearTimeout(timer);
  }, [entity]);

  // Wikipedia OpenSearch API
  useEffect(() => {
    if (debouncedEntity.trim().length > 2) {
      fetch(`https://en.wikipedia.org/w/api.php?origin=*&action=opensearch&search=${encodeURIComponent(debouncedEntity)}&limit=5`)
        .then(res => res.json())
        .then(data => {
          if (data && data[1]) {
            setRecommendations(data[1]);
          }
        })
        .catch(() => setRecommendations([]));
    } else {
      setRecommendations([]);
    }
  }, [debouncedEntity]);

  useEffect(() => {
    if (initialEntity) {
      setEntity(initialEntity);
      if (session?.user?.email && !isScraping && !hasFinished && !jobId) {
        startScrape(initialEntity, '', session.user.email);
      }
    }
  }, [initialEntity, session]);

  const loadHistory = () => {
    if (session?.user?.email) {
      api.pipelineHistory(session.user.email)
        .then(res => setHistory(res.history))
        .catch(console.error);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [session, hasFinished]);

  const handleManualStart = () => {
    if (entity.trim() && session?.user?.email && !isScraping) {
      setShowRecs(false);
      setHasFinished(false);
      setJobId(null);
      setMetrics({ hits: 0, analyzed: 0, fetched: 0, stored: 0 });
      setLogs([]);
      startScrape(entity.trim(), context, session.user.email);
    }
  };

  const startScrape = async (targetEntity: string, ctx: string, email: string) => {
    setIsScraping(true);
    setLogs([{ time: new Date().toLocaleTimeString(), msg: `Initiating targeted scrape for: ${targetEntity} ${ctx}…` }]);
    try {
      await api.pipelineTargetedRun(targetEntity, ctx, email);
    } catch (err: any) {
      setLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), msg: `Error: ${err.message}`, status: 'failed' }]);
      setIsScraping(false);
    }
  };

  useEffect(() => {
    const sse = new EventSource(`${process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:5000'}/pipeline/stream`);
    sse.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.type === 'targeted_status' || data.type === 'targeted_mining') {
          if (!jobId && data.message && data.message.includes(`'${entity}`)) setJobId(data.job_id);
          if (jobId && data.job_id !== jobId) return;
          if (data.message) setLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), msg: data.message, status: data.status }]);
          if (data.type === 'targeted_mining' && data.title) {
            setLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), msg: `↳ ${data.title} (${data.source})` }]);
          }
          setMetrics(prev => ({
            hits:     data.hits     ?? prev.hits,
            analyzed: data.analyzed ?? prev.analyzed,
            fetched:  data.fetched  ?? prev.fetched,
            stored:   data.stored   ?? prev.stored,
          }));
          if (data.final || data.status === 'success' || data.status === 'failed') {
            setIsScraping(false);
            setHasFinished(true);
            if (data.status === 'success' && onComplete) onComplete();
          }
        }
      } catch { }
    };
    return () => sse.close();
  }, [jobId, entity, onComplete]);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  // Chart data
  const chartData = useMemo(() => {
    return [...history].reverse().slice(-15).map((run, i) => ({
      name: run.topic || `Run ${i+1}`,
      fetched: run.articles_fetched || 0,
      saved: run.articles_saved || 0,
      duration: run.duration_seconds || 0,
    }));
  }, [history]);

  if (status === 'loading') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <div className="skeleton" style={{ width: 32, height: 32, borderRadius: '50%' }} />
          <div className="skeleton" style={{ width: 120, height: 13 }} />
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'center', height: 400, gap: 16,
        color: 'var(--text-muted)',
      }}>
        <div style={{
          width: 56, height: 56, borderRadius: 16,
          background: 'var(--bg-secondary)', border: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <Lock size={22} style={{ opacity: 0.5 }} />
        </div>
        <div style={{ textAlign: 'center' }}>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>
            Authentication Required
          </h2>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Sign in to use the Scraping Engine.</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>

      {/* ── Header ── */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 14,
        paddingBottom: 20, borderBottom: '1px solid var(--border)',
      }}>
        <div style={{
          width: 38, height: 38, borderRadius: 10,
          background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
          <Cpu size={18} color="var(--accent)" strokeWidth={2} />
        </div>
        <div>
          <h1 style={{
            fontSize: 18, fontWeight: 700, margin: 0,
            color: 'var(--text-primary)', letterSpacing: '-0.03em',
          }}>
            Scraping Engine
          </h1>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '2px 0 0', letterSpacing: '-0.01em' }}>
            Targeted intelligence gathering for specific entities
          </p>
        </div>
        
        {/* Pipeline Pause Indicator */}
        {isScraping && (
          <div style={{
            marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8,
            padding: '6px 14px', borderRadius: 99,
            background: 'var(--red-bg)', border: '1px solid rgba(248,113,113,0.25)',
            boxShadow: 'var(--shadow-sm)',
          }}>
            <PauseCircle size={14} color="var(--red)" />
            <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--red)' }}>Background Pipeline Paused</span>
          </div>
        )}
      </div>

      {/* ── Search & Launch ── */}
      <div className="double-bezel-outer">
        <div className="double-bezel-inner" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', gap: 24, flexDirection: 'column' }}>
            
            {/* Entity Input with Recommendations */}
            <div>
              <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 10, fontFamily: 'var(--font-mono)' }}>
                Target Organization / Entity
              </p>
              <div style={{ position: 'relative' }}>
                <Search size={16} style={{
                  position: 'absolute', left: 14, top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-disabled)',
                  pointerEvents: 'none',
                }} />
                <input
                  type="text"
                  value={entity}
                  onChange={(e) => {
                    setEntity(e.target.value);
                    setShowRecs(true);
                  }}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleManualStart(); }}
                  placeholder="e.g., OpenAI, Anthropic, SpaceX…"
                  disabled={isScraping}
                  style={{
                    width: '100%', padding: '14px 16px 14px 44px',
                    background: 'var(--bg-tertiary)', border: '1px solid var(--border)',
                    borderRadius: 10, color: 'var(--text-primary)', fontSize: 15,
                    outline: 'none', transition: 'border-color 200ms',
                  }}
                  onFocus={(e) => {
                    e.target.style.borderColor = 'var(--accent)';
                    setShowRecs(true);
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = 'var(--border)';
                    setTimeout(() => setShowRecs(false), 200); // delay to allow clicks
                  }}
                />
                
                {/* Autocomplete Dropdown */}
                {showRecs && recommendations.length > 0 && !isScraping && (
                  <div style={{
                    position: 'absolute', top: '100%', left: 0, right: 0,
                    marginTop: 6, background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)', borderRadius: 10,
                    boxShadow: 'var(--shadow-lg)', zIndex: 10, overflow: 'hidden'
                  }}>
                    {recommendations.map((rec, idx) => (
                      <div
                        key={idx}
                        onClick={() => {
                          setEntity(rec);
                          setShowRecs(false);
                        }}
                        style={{
                          padding: '12px 16px', fontSize: 14, color: 'var(--text-secondary)',
                          cursor: 'pointer', borderBottom: idx < recommendations.length - 1 ? '1px solid var(--border-light)' : 'none',
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg-tertiary)'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                      >
                        {rec}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Context Selection */}
            <div>
              <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 10, fontFamily: 'var(--font-mono)' }}>
                Intelligence Context
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {CONTEXT_OPTIONS.map(opt => (
                  <button
                    key={opt.id}
                    onClick={() => setContext(opt.id)}
                    disabled={isScraping}
                    style={{
                      padding: '8px 14px', borderRadius: 99, fontSize: 12, fontWeight: 500,
                      background: context === opt.id ? 'var(--accent)' : 'var(--bg-tertiary)',
                      color: context === opt.id ? '#fff' : 'var(--text-secondary)',
                      border: `1px solid ${context === opt.id ? 'var(--accent)' : 'var(--border)'}`,
                      cursor: isScraping ? 'not-allowed' : 'pointer',
                      transition: 'all 200ms',
                      opacity: isScraping ? 0.6 : 1,
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Launch Button */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 10, borderTop: '1px solid var(--border-light)' }}>
              <button
                onClick={handleManualStart}
                disabled={!entity.trim() || isScraping}
                className="btn btn-primary"
                style={{
                  opacity: (!entity.trim() || isScraping) ? 0.5 : 1,
                  cursor: (!entity.trim() || isScraping) ? 'not-allowed' : 'pointer',
                  padding: '12px 24px', borderRadius: 8, fontSize: 14,
                }}
              >
                {isScraping ? (
                  <>
                    <Activity size={16} className="spin" style={{ marginRight: 8 }} />
                    GATHERING INTEL...
                  </>
                ) : (
                  <>
                    <Target size={16} style={{ marginRight: 8 }} />
                    LAUNCH ENGINE
                  </>
                )}
              </button>
            </div>
            
          </div>
        </div>
      </div>

      {/* ── Metrics bar ── */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16,
      }}>
        <MetricCard title="Sources Hit"     value={metrics.hits}     icon={<Target size={14} />}   color="var(--accent)"  delay={0}   />
        <MetricCard title="AI Analyzed"     value={metrics.analyzed} icon={<Activity size={14} />} color="var(--purple)"  delay={0.05} />
        <MetricCard title="Relevant"        value={metrics.fetched}  icon={<Zap size={14} />}      color="var(--orange)"  delay={0.1} />
        <MetricCard title="Stored"          value={metrics.stored}   icon={<Database size={14} />} color="var(--green)"   delay={0.15} />
      </div>

      {/* ── Terminal log & Process Tracker ── */}
      <div className="double-bezel-outer">
        <div className="double-bezel-inner" style={{ padding: '0', display: 'flex', flexDirection: 'column' }}>
          
          <div style={{
            padding: '16px 20px', borderBottom: '1px solid var(--border-light)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between'
          }}>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <Activity size={14} color="var(--text-muted)" />
              <span style={{ fontSize: 11, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Pipeline Telemetry
              </span>
            </div>
            {isScraping && (
              <span style={{
                fontSize: 10, fontWeight: 700, fontFamily: 'var(--font-mono)',
                color: 'var(--orange)', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: 6
              }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--orange)' }} className="animate-pulse" />
                LIVE
              </span>
            )}
          </div>
          
          <div className="terminal" style={{ height: 280, border: 'none', background: 'transparent', padding: '16px 20px', borderRadius: 0, margin: 0 }}>
            {logs.length === 0 ? (
              <div style={{ color: 'var(--text-disabled)', fontFamily: 'var(--font-mono)', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13 }}>
                Awaiting target launch triggers…
              </div>
            ) : (
              logs.map((l, i) => (
                <div key={i} className="terminal-line" style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5, lineHeight: 1.6, display: 'flex', gap: 12 }}>
                  <span className="terminal-time" style={{ color: 'var(--text-disabled)', flexShrink: 0 }}>[{l.time}]</span>
                  <span style={{
                    color: l.status === 'failed'  ? 'var(--red)'   :
                           l.status === 'success' ? 'var(--green)' :
                           l.msg.startsWith('↳')  ? 'var(--text-muted)' : 'var(--text-primary)',
                    wordBreak: 'break-word'
                  }}>
                    {l.msg}
                  </span>
                </div>
              ))
            )}
            <div ref={logsEndRef} />
          </div>
        </div>
      </div>

      {/* ── Post Scrape Actions ── */}
      {hasFinished && !isScraping && (
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16,
          animation: 'fadeInUp 400ms var(--ease-out)',
        }}>
          {/* Feed Card */}
          <div className="double-bezel-outer" style={{ cursor: 'pointer' }} onClick={() => window.location.href = `/feed`}>
            <div className="double-bezel-inner" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--bg-tertiary)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <BookOpen size={20} color="var(--accent)" />
              </div>
              <div style={{ flex: 1 }}>
                <h4 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 4px' }}>View in Article Feed</h4>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0 }}>Browse full texts, summaries, and metadata.</p>
              </div>
              <ChevronRight size={16} color="var(--text-disabled)" />
            </div>
          </div>

          {/* Graph Card */}
          <div className="double-bezel-outer" style={{ cursor: 'pointer' }} onClick={() => window.location.href = `/graph?focus=${encodeURIComponent(entity)}`}>
            <div className="double-bezel-inner" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--bg-tertiary)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Network size={20} color="var(--purple)" />
              </div>
              <div style={{ flex: 1 }}>
                <h4 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 4px' }}>Explore Knowledge Graph</h4>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0 }}>Visualize relationships and network context.</p>
              </div>
              <ChevronRight size={16} color="var(--text-disabled)" />
            </div>
          </div>
        </div>
      )}

      {/* ── Visualization & History ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 24 }}>
        
        {/* Chart */}
        <div className="double-bezel-outer">
          <div className="double-bezel-inner" style={{ padding: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 24 }}>
              <BarChart2 size={16} color="var(--text-muted)" />
              <span style={{
                fontSize: 12, fontWeight: 700, margin: 0,
                textTransform: 'uppercase', letterSpacing: '0.05em',
                color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)',
              }}>
                Targeted Run Yields
              </span>
            </div>
            
            <div style={{ width: '100%', height: 260 }}>
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" vertical={false} />
                    <XAxis 
                      dataKey="name" 
                      tick={{ fill: 'var(--text-disabled)', fontSize: 11 }} 
                      tickLine={false} 
                      axisLine={false} 
                      dy={10} 
                      tickFormatter={(val) => val.length > 10 ? val.substring(0,10)+'...' : val}
                    />
                    <YAxis 
                      tick={{ fill: 'var(--text-disabled)', fontSize: 11 }} 
                      tickLine={false} 
                      axisLine={false} 
                      dx={-10}
                    />
                    <Tooltip 
                      contentStyle={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 8, boxShadow: 'var(--shadow-md)', fontSize: 12 }}
                      cursor={{ fill: 'var(--bg-tertiary)' }}
                    />
                    <Bar dataKey="fetched" name="Mined" fill="var(--accent-dim)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="saved" name="Stored" fill="var(--green)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-disabled)', fontSize: 13, fontFamily: 'var(--font-mono)' }}>
                  Insufficient data for visualization
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Ledger Table */}
        <div className="double-bezel-outer">
          <div className="double-bezel-inner" style={{ padding: '24px' }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8,
              marginBottom: 20, paddingBottom: 12, borderBottom: '1px solid var(--border-light)',
            }}>
              <History size={14} style={{ color: 'var(--text-muted)' }} />
              <span style={{
                fontSize: 11, fontWeight: 700, margin: 0,
                textTransform: 'uppercase', letterSpacing: '0.05em',
                color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)',
              }}>
                Execution Ledger
              </span>
              {history.length > 0 && (
                <span style={{
                  marginLeft: 'auto', fontSize: 10, fontWeight: 700, fontFamily: 'var(--font-mono)',
                  background: 'var(--bg-secondary)', color: 'var(--text-muted)',
                  padding: '2px 8px', borderRadius: 4, border: '1px solid var(--border)',
                }}>
                  {history.length} RUNS
                </span>
              )}
            </div>

            {history.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0, fontFamily: 'var(--font-mono)' }}>No scraping history yet.</p>
            ) : (
              <div style={{ overflowX: 'auto', marginRight: -10 }}>
                <table className="data-table" style={{ width: '100%' }}>
                  <thead>
                    <tr>
                      <th style={{ fontFamily: 'var(--font-mono)', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Time</th>
                      <th style={{ fontFamily: 'var(--font-mono)', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Target Entity</th>
                      <th style={{ fontFamily: 'var(--font-mono)', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Status</th>
                      <th style={{ fontFamily: 'var(--font-mono)', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'right' }}>Yield</th>
                      <th style={{ fontFamily: 'var(--font-mono)', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'right' }}>Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map(run => (
                      <tr key={run.id}>
                        <td style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', fontSize: 12.5 }}>
                          {new Date(run.started_at).toLocaleString()}
                        </td>
                        <td style={{ color: 'var(--text-primary)', fontWeight: 500, fontSize: 13 }}>
                          {run.topic || '—'} {run.context ? <span style={{ color: 'var(--text-muted)', fontSize: 11.5 }}>({run.context})</span> : ''}
                        </td>
                        <td>
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: 4,
                            padding: '3px 8px', borderRadius: 4, fontSize: 10, fontWeight: 700,
                            fontFamily: 'var(--font-mono)',
                            background: run.status === 'success' ? 'var(--green-bg)'
                                      : run.status === 'failed'  ? 'var(--red-bg)'
                                      : 'var(--blue-bg)',
                            color:      run.status === 'success' ? 'var(--green)'
                                      : run.status === 'failed'  ? 'var(--red)'
                                      : 'var(--accent)',
                            border:     run.status === 'success' ? '1px solid rgba(74,222,128,0.2)'
                                      : run.status === 'failed'  ? '1px solid rgba(248,113,113,0.2)'
                                      : '1px solid var(--accent-border)',
                          }}>
                            {run.status.toUpperCase()}
                          </span>
                        </td>
                        <td style={{ color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums', fontFamily: 'var(--font-mono)', fontSize: 12.5, textAlign: 'right', fontWeight: 600 }}>
                          {run.articles_saved} <span style={{ color: 'var(--text-muted)', fontSize: 11, fontWeight: 400 }}>/ {run.articles_fetched}</span>
                        </td>
                        <td style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: 12.5, textAlign: 'right' }}>
                          {run.duration_seconds.toFixed(1)}s
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

      </div>

    </div>
  );
}

/* ── Metric card ── */
function MetricCard({ title, value, icon, color, delay }: {
  title: string; value: number; icon: React.ReactNode; color: string; delay: number;
}) {
  return (
    <div className="double-bezel-outer" style={{ animation: `fadeInUp 350ms var(--ease-out) ${delay}s both` }}>
      <div className="double-bezel-inner" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 6,
          fontSize: 10.5, fontWeight: 700,
          color: 'var(--text-secondary)',
          textTransform: 'uppercase', letterSpacing: '0.05em',
          fontFamily: 'var(--font-mono)',
        }}>
          <span style={{ color }}>{icon}</span>
          {title}
        </div>
        <div style={{
          fontSize: 28, fontWeight: 800,
          color: value > 0 ? color : 'var(--text-disabled)',
          letterSpacing: '-0.04em',
          lineHeight: 1,
          fontVariantNumeric: 'tabular-nums',
          transition: 'color 300ms',
        }}>
          {value}
        </div>
      </div>
    </div>
  );
}
