'use client';

import { useEffect, useState, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { api } from '@/lib/api';
import { Database, Activity, Target, Cpu, History, Zap, CheckCircle2, Lock, Search } from 'lucide-react';

interface ScrapingEngineProps {
  initialEntity?: string;
  onComplete?: () => void;
}

export default function ScrapingEngine({ initialEntity = '', onComplete }: ScrapingEngineProps) {
  const { data: session, status } = useSession();

  const [entity, setEntity] = useState(initialEntity);
  const [jobId, setJobId] = useState<string | null>(null);
  const [isScraping, setIsScraping] = useState(false);
  const [hasFinished, setHasFinished] = useState(false);
  const [metrics, setMetrics] = useState({ hits: 0, analyzed: 0, fetched: 0, stored: 0 });
  const [logs, setLogs] = useState<Array<{ time: string; msg: string; status?: string }>>([]);
  const [history, setHistory] = useState<any[]>([]);

  const logsEndRef = useRef<HTMLDivElement>(null);

  // Sync initialEntity if it changes
  useEffect(() => {
    if (initialEntity) {
      setEntity(initialEntity);
      // Auto-start if initialEntity is provided and we aren't already scraping
      if (session?.user?.email && !isScraping && !hasFinished && !jobId) {
        startScrape(initialEntity, session.user.email);
      }
    }
  }, [initialEntity, session]);

  // Load history
  useEffect(() => {
    if (session?.user?.email) {
      api.pipelineHistory(session.user.email)
        .then(res => setHistory(res.history))
        .catch(console.error);
    }
  }, [session, hasFinished]);

  const handleManualStart = () => {
    if (entity.trim() && session?.user?.email && !isScraping) {
      // Reset state for new run
      setHasFinished(false);
      setJobId(null);
      setMetrics({ hits: 0, analyzed: 0, fetched: 0, stored: 0 });
      setLogs([]);
      startScrape(entity.trim(), session.user.email);
    }
  };

  const startScrape = async (targetEntity: string, email: string) => {
    setIsScraping(true);
    setLogs([{ time: new Date().toLocaleTimeString(), msg: `Initiating targeted scrape for: ${targetEntity}...` }]);
    try {
      await api.pipelineTargetedRun(targetEntity, email);
    } catch (err: any) {
      setLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), msg: `Error: ${err.message}` }]);
      setIsScraping(false);
    }
  };

  // SSE Listener
  useEffect(() => {
    const sse = new EventSource(`${process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:5000'}/pipeline/stream`);

    sse.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        
        if (data.type === 'targeted_status' || data.type === 'targeted_mining') {
          if (!jobId && data.message && data.message.includes(`'${entity}'`)) {
            setJobId(data.job_id);
          }
          
          if (jobId && data.job_id !== jobId) return;

          if (data.message) {
            setLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), msg: data.message, status: data.status }]);
          }

          if (data.type === 'targeted_mining' && data.title) {
            setLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), msg: `Found: ${data.title} (${data.source})` }]);
          }

          setMetrics(prev => ({
            hits: data.hits ?? prev.hits,
            analyzed: data.analyzed ?? prev.analyzed,
            fetched: data.fetched ?? prev.fetched,
            stored: data.stored ?? prev.stored
          }));

          if (data.final || data.status === 'success' || data.status === 'failed') {
            setIsScraping(false);
            setHasFinished(true);
            if (data.status === 'success' && onComplete) {
              onComplete();
            }
          }
        }
      } catch (err) { }
    };

    return () => sse.close();
  }, [jobId, entity, onComplete]);

  // Scroll logs to bottom
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  if (status === 'loading') {
    return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>Loading...</div>;
  }

  if (!session) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
        <Lock size={48} style={{ marginBottom: 16, opacity: 0.5 }} />
        <h2>Authentication Required</h2>
        <p>Please sign in to use the Scraping Engine.</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text)' }}>
          <Cpu size={28} color="var(--blue)" /> Scraping Engine
        </h1>
      </div>

      {/* Main Dashboard Panel */}
      <div style={{ 
        background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: 24
      }}>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
          <div style={{ flex: 1, marginRight: 32 }}>
            <h2 style={{ fontSize: 20, fontWeight: 600, margin: '0 0 12px 0', color: 'var(--text)' }}>
              Targeted Intelligence Gathering
            </h2>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ position: 'relative', flex: 1, maxWidth: 400 }}>
                <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  value={entity}
                  onChange={(e) => setEntity(e.target.value)}
                  placeholder="Enter target entity (e.g., OpenAI, Elon Musk)"
                  disabled={isScraping}
                  style={{
                    width: '100%', padding: '10px 12px 10px 36px',
                    background: 'var(--bg)', border: '1px solid var(--border)',
                    borderRadius: 8, color: 'var(--text)', fontSize: 14,
                    outline: 'none', transition: 'border-color 0.2s'
                  }}
                />
              </div>
              <button
                onClick={handleManualStart}
                disabled={!entity.trim() || isScraping}
                style={{
                  background: 'var(--blue)', color: 'white', padding: '10px 20px',
                  borderRadius: 8, fontSize: 14, fontWeight: 600, border: 'none',
                  cursor: (!entity.trim() || isScraping) ? 'not-allowed' : 'pointer',
                  opacity: (!entity.trim() || isScraping) ? 0.6 : 1,
                  display: 'flex', alignItems: 'center', gap: 8,
                  transition: 'all 0.2s'
                }}
              >
                {isScraping ? <><Activity size={16} className="animate-spin" /> Scraping...</> : 'Launch Scraper'}
              </button>
            </div>
          </div>

          {hasFinished && !isScraping && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(22, 163, 74, 0.1)', color: 'var(--green)', padding: '8px 16px', borderRadius: 20, fontSize: 13, fontWeight: 600 }}>
              <CheckCircle2 size={16} /> Extraction Complete
            </div>
          )}
        </div>

        {/* Metrics Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 32 }}>
          <MetricCard title="Sources Hit" value={metrics.hits} icon={<Target size={20} />} color="var(--blue)" delay={0} />
          <MetricCard title="Analyzed (AI)" value={metrics.analyzed} icon={<Activity size={20} />} color="var(--purple)" delay={0.1} />
          <MetricCard title="Relevant Fetched" value={metrics.fetched} icon={<Zap size={20} />} color="var(--orange)" delay={0.2} />
          <MetricCard title="DB Stored" value={metrics.stored} icon={<Database size={20} />} color="var(--green)" delay={0.3} />
        </div>

        {/* Terminal / Logs */}
        <div style={{ 
          background: '#0f172a', borderRadius: 12, padding: 20, height: 250, overflowY: 'auto', 
          fontFamily: 'monospace', fontSize: 13, color: '#94a3b8', border: '1px solid #1e293b'
        }}>
          {logs.map((l, i) => (
            <div key={i} style={{ marginBottom: 6, display: 'flex', gap: 12 }}>
              <span style={{ color: '#64748b', flexShrink: 0 }}>[{l.time}]</span>
              <span style={{ 
                color: l.status === 'failed' ? '#ef4444' : l.status === 'success' ? '#22c55e' : '#e2e8f0',
                lineHeight: 1.4
              }}>
                {l.msg}
              </span>
            </div>
          ))}
          <div ref={logsEndRef} />
        </div>

        {/* Upsell Message */}
        {hasFinished && (
          <div style={{ 
            marginTop: 24, padding: 20, borderRadius: 12, border: '1px solid rgba(245, 158, 11, 0.3)',
            background: 'linear-gradient(to right, rgba(245,158,11,0.05), rgba(245,158,11,0.02))',
            display: 'flex', alignItems: 'flex-start', gap: 16, animation: 'fadeIn 0.5s ease-out'
          }}>
            <div style={{ background: 'rgba(245,158,11,0.1)', padding: 10, borderRadius: '50%', color: '#f59e0b' }}>
              <Lock size={20} />
            </div>
            <div>
              <h4 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)', margin: '0 0 6px 0' }}>Extraction Rate Limit Reached</h4>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '0 0 12px 0', lineHeight: 1.5 }}>
                Intel successfully gathered and integrated into Knowledge Graph and Article Feed. As a free user, manual scraping is limited to 10-15 articles per request to conserve AI synthesis credits.
              </p>
              <button style={{ 
                background: 'var(--bg)', color: 'var(--text)', border: '1px solid var(--border)', 
                padding: '8px 16px', borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: 'pointer',
                boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
              }}>
                Purchase Launch Version for Unlimited Scrapes
              </button>
            </div>
          </div>
        )}
      </div>

      {/* History Section */}
      <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: 24 }}>
        <h3 style={{ fontSize: 18, fontWeight: 600, margin: '0 0 20px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
          <History size={20} color="var(--text-muted)" /> Your Scraping History
        </h3>
        
        {history.length === 0 ? (
          <p style={{ fontSize: 14, color: 'var(--text-muted)' }}>No manual scraping history found.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-muted)', textAlign: 'left' }}>
                  <th style={{ padding: '12px 8px', fontWeight: 500 }}>Date</th>
                  <th style={{ padding: '12px 8px', fontWeight: 500 }}>Status</th>
                  <th style={{ padding: '12px 8px', fontWeight: 500 }}>Articles Stored</th>
                  <th style={{ padding: '12px 8px', fontWeight: 500 }}>Duration</th>
                </tr>
              </thead>
              <tbody>
                {history.map(run => (
                  <tr key={run.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '12px 8px', color: 'var(--text)' }}>
                      {new Date(run.started_at).toLocaleString()}
                    </td>
                    <td style={{ padding: '12px 8px' }}>
                      <span style={{ 
                        padding: '2px 8px', borderRadius: 10, fontSize: 11, fontWeight: 600,
                        background: run.status === 'success' ? 'rgba(34,197,94,0.1)' : run.status === 'failed' ? 'rgba(239,68,68,0.1)' : 'rgba(59,130,246,0.1)',
                        color: run.status === 'success' ? '#22c55e' : run.status === 'failed' ? '#ef4444' : '#3b82f6'
                      }}>
                        {run.status.toUpperCase()}
                      </span>
                    </td>
                    <td style={{ padding: '12px 8px', color: 'var(--text)' }}>{run.articles_saved}</td>
                    <td style={{ padding: '12px 8px', color: 'var(--text-muted)' }}>{run.duration_seconds}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>
    </div>
  );
}

function MetricCard({ title, value, icon, color, delay }: { title: string, value: number, icon: React.ReactNode, color: string, delay: number }) {
  return (
    <div style={{ 
      background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 12, padding: '16px 20px',
      display: 'flex', flexDirection: 'column', gap: 12, animation: `fadeIn 0.5s ease-out ${delay}s both`
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
        <span style={{ fontSize: 13, fontWeight: 500 }}>{title}</span>
        <div style={{ color }}>{icon}</div>
      </div>
      <div style={{ fontSize: 32, fontWeight: 700, color: 'var(--text)' }}>
        {value}
      </div>
    </div>
  );
}
