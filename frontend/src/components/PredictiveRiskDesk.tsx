'use client';

import { useState, useEffect } from 'react';
import { AlertTriangle, Compass, ShieldCheck, RefreshCw, Globe, Activity, Loader2 } from 'lucide-react';
import { api, RiskForecast } from '@/lib/api';

export default function PredictiveRiskDesk() {
  const [forecast, setForecast] = useState<RiskForecast | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTopic, setActiveTopic] = useState<string>('');

  const fetchForecast = async (topic: string, forceRefresh = false) => {
    if (forceRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await api.riskDesk(topic, forceRefresh);
      setForecast(res);
    } catch (e) {
      console.error('Failed to load risk forecast:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchForecast(activeTopic);
  }, [activeTopic]);

  const handleRefresh = () => {
    fetchForecast(activeTopic, true);
  };

  const getRiskColor = (level: string) => {
    switch (level?.toLowerCase()) {
      case 'low':      return 'var(--green)';
      case 'medium':   return 'var(--orange)';
      case 'high':     return '#ea580c';
      case 'critical': return 'var(--red)';
      default:         return 'var(--accent)';
    }
  };

  const getRiskBg = (level: string) => {
    switch (level?.toLowerCase()) {
      case 'low':      return 'var(--green-bg)';
      case 'medium':   return 'var(--orange-bg)';
      case 'high':     return 'rgba(234, 88, 12, 0.08)';
      case 'critical': return 'var(--red-bg)';
      default:         return 'var(--blue-bg)';
    }
  };

  const renderMarkdown = (text: string) => {
    if (!text) return null;
    const lines = text.split('\n');
    return lines.map((line, idx) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('###')) {
        return <h4 key={idx} style={{ fontSize: 14, fontWeight: 700, marginTop: 14, marginBottom: 6, color: 'var(--text-primary)' }}>{trimmed.replace('###', '').trim()}</h4>;
      }
      if (trimmed.startsWith('##')) {
        return <h3 key={idx} style={{ fontSize: 16, fontWeight: 700, marginTop: 18, marginBottom: 8, color: 'var(--text-primary)', borderBottom: '1px solid var(--border-light)', paddingBottom: 6 }}>{trimmed.replace('##', '').trim()}</h3>;
      }
      if (trimmed.startsWith('#')) {
        return <h2 key={idx} style={{ fontSize: 18, fontWeight: 800, marginTop: 22, marginBottom: 10, color: 'var(--text-primary)' }}>{trimmed.replace('#', '').trim()}</h2>;
      }
      if (trimmed.startsWith('-') || trimmed.startsWith('*')) {
        return (
          <li key={idx} style={{ marginLeft: 16, fontSize: 12.5, lineHeight: 1.6, marginBottom: 5, color: 'var(--text-secondary)' }}>
            {processInlineMarkdown(trimmed.substring(1).trim())}
          </li>
        );
      }
      if (trimmed === '') return <div key={idx} style={{ height: 8 }} />;
      return <p key={idx} style={{ fontSize: 12.5, lineHeight: 1.65, marginBottom: 8, color: 'var(--text-secondary)' }}>{processInlineMarkdown(trimmed)}</p>;
    });
  };

  const processInlineMarkdown = (text: string) => {
    const parts = text.split('**');
    return parts.map((part, index) => {
      if (index % 2 === 1) {
        return <strong key={index} style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{part}</strong>;
      }
      return part;
    });
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 320, padding: 40 }}>
        <Loader2 size={32} style={{ color: 'var(--accent)', marginBottom: 14, animation: 'spin 1s linear infinite' }} />
        <h4 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>Synthesizing Risk Intelligence Forecast…</h4>
        <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--text-muted)' }}>Querying global sentiment structures and co-occurrence vectors</p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  const rLevel = forecast?.global_risk_level || 'medium';
  const rColor = getRiskColor(rLevel);
  const rBg = getRiskBg(rLevel);

  const TOPIC_FILTERS = [
    { label: 'All Clusters',      value: '' },
    { label: 'Geopolitics',       value: 'geopolitics' },
    { label: 'Finance & Markets', value: 'finance' },
    { label: 'Technology',        value: 'technology' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

      {/* ── Section Header ── */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 38, height: 38, borderRadius: 10,
            background: rBg,
            border: `1px solid ${rColor}40`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
            transition: 'background 400ms',
          }}>
            <AlertTriangle size={18} color={rColor} strokeWidth={2} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.03em' }}>
              Predictive Risk Desk
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--text-muted)', letterSpacing: '-0.01em' }}>
              Real-time vector cluster forecasting, coverage acceleration indexes, and hedging signals.
            </p>
          </div>
        </div>

        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="btn btn-outline"
          style={{ gap: 7, flexShrink: 0, fontSize: 12 }}
        >
          <RefreshCw size={13} style={{ animation: refreshing ? 'spin 1s linear infinite' : 'none' }} />
          {refreshing ? 'Regenerating…' : 'Regenerate Matrix'}
        </button>
      </div>

      {/* ── Topic Filters ── */}
      <div style={{
        display: 'flex', gap: 4, padding: '4px',
        background: 'var(--bg-secondary)', borderRadius: 10,
        border: '1px solid var(--border)',
        alignSelf: 'flex-start',
      }}>
        {TOPIC_FILTERS.map((t) => (
          <button
            key={t.value}
            onClick={() => setActiveTopic(t.value)}
            style={{
              padding: '6px 14px',
              borderRadius: 7,
              border: activeTopic === t.value ? '1px solid var(--border)' : '1px solid transparent',
              background: activeTopic === t.value ? 'var(--bg-tertiary)' : 'transparent',
              color: activeTopic === t.value ? 'var(--text-primary)' : 'var(--text-muted)',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 150ms var(--ease-out)',
              fontFamily: 'inherit',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Risk Overview ── */}
      <div className="double-bezel-outer">
        <div className="double-bezel-inner" style={{ padding: '24px 28px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 200px', gap: 40, alignItems: 'start' }}>
            {/* Left: Risk Brief */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Status badge */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{
                  fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 5,
                  background: rBg, color: rColor, textTransform: 'uppercase', letterSpacing: '0.07em',
                  display: 'flex', alignItems: 'center', gap: 6, border: `1px solid ${rColor}30`,
                  fontFamily: 'Geist Mono, monospace',
                }}>
                  <span style={{ width: 5, height: 5, borderRadius: '50%', background: rColor, flexShrink: 0, animation: 'riskPing 1.4s ease-out infinite' }} />
                  SYSTEMIC RISK: {rLevel.toUpperCase()}
                </span>
                <span style={{ fontSize: 11, color: 'var(--text-disabled)', fontFamily: 'Geist Mono, monospace' }}>
                  {forecast?.last_updated ? new Date(forecast.last_updated).toLocaleTimeString() : 'Just now'}
                </span>
              </div>

              <div>
                <h3 style={{ margin: '0 0 6px', fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>Systemic Core Brief</h3>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                  {forecast?.summary}
                </p>
              </div>

              <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: 14 }}>
                {forecast && renderMarkdown(forecast.forecast_text)}
              </div>
            </div>

            {/* Right: Gauge Widget */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, textAlign: 'center' }}>
              <p style={{ margin: 0, fontSize: 9.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.09em', color: 'var(--text-disabled)', fontFamily: 'Geist Mono, monospace' }}>Threat Matrix Index</p>

              <div style={{ position: 'relative', width: 140, height: 140, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="140" height="140" viewBox="0 0 140 140">
                  <circle cx="70" cy="70" r="57" fill="none" stroke="var(--border)" strokeWidth="6" />
                  <circle
                    cx="70" cy="70" r="57"
                    fill="none"
                    stroke={rColor}
                    strokeWidth="6"
                    strokeDasharray="358"
                    strokeDashoffset={358 - (358 * (forecast?.risk_score || 50)) / 100}
                    strokeLinecap="round"
                    transform="rotate(-90 70 70)"
                    style={{ transition: 'stroke-dashoffset 1s cubic-bezier(0.25, 1, 0.5, 1)', filter: `drop-shadow(0 0 6px ${rColor}60)` }}
                  />
                </svg>
                <div style={{
                  position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
                }}>
                  <span style={{ fontSize: 34, fontWeight: 900, color: 'var(--text-primary)', lineHeight: 1, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.04em' }}>
                    {forecast?.risk_score ?? '--'}
                  </span>
                  <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', marginTop: 3, textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: 'Geist Mono, monospace' }}>
                    Risk Score
                  </span>
                </div>
              </div>

              <p style={{ fontSize: 10.5, color: 'var(--text-muted)', lineHeight: 1.5, maxWidth: 160, margin: 0 }}>
                Coverage acceleration, mention velocity momentum, and negative sentiment skew.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Cluster Signals ── */}
      {forecast?.key_clusters && forecast.key_clusters.length > 0 && (
        <div className="double-bezel-outer">
          <div className="double-bezel-inner" style={{ padding: '20px 24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, paddingBottom: 12, borderBottom: '1px solid var(--border-light)' }}>
              <Activity size={14} style={{ color: 'var(--accent)' }} />
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.07em', fontFamily: 'Geist Mono, monospace' }}>
                Emerging Cluster Signals
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              {forecast.key_clusters.map((c, i) => (
                <div key={i} style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr auto',
                  gap: 24,
                  alignItems: 'center',
                  padding: '13px 0',
                  borderBottom: '1px solid var(--border-light)',
                }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <h4 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{c.theme}</h4>
                      <span style={{
                        fontSize: 9, fontWeight: 700, padding: '2px 6px', borderRadius: 4,
                        background: c.signal_velocity === 'High' ? 'var(--red-bg)' : 'var(--bg-tertiary)',
                        color: c.signal_velocity === 'High' ? 'var(--red)' : 'var(--text-muted)',
                        textTransform: 'uppercase', letterSpacing: '0.04em',
                        fontFamily: 'Geist Mono, monospace',
                      }}>{c.signal_velocity} Velocity</span>
                    </div>
                    <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.55 }}>{c.summary}</p>
                  </div>
                  <div style={{ textAlign: 'right', minWidth: 72, flexShrink: 0 }}>
                    <div style={{ fontSize: 9.5, color: 'var(--text-muted)', marginBottom: 2, textTransform: 'uppercase', letterSpacing: '0.05em', fontFamily: 'Geist Mono, monospace' }}>Sentiment</div>
                    <div style={{ fontSize: 17, fontWeight: 700, color: c.sentiment < -0.1 ? 'var(--red)' : c.sentiment > 0.1 ? 'var(--green)' : 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                      {c.sentiment > 0 ? '+' : ''}{c.sentiment.toFixed(2)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Threat Matrix ── */}
      {forecast?.risk_events && forecast.risk_events.length > 0 && (
        <div className="double-bezel-outer">
          <div className="double-bezel-inner" style={{ padding: '20px 24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, paddingBottom: 12, borderBottom: '1px solid var(--border-light)' }}>
              <Compass size={14} style={{ color: 'var(--accent)' }} />
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.07em', fontFamily: 'Geist Mono, monospace' }}>
                24–48h Actionable Threat Matrix
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              {forecast.risk_events.map((e, idx) => {
                const eColor = getRiskColor(e.impact);
                const eBg = getRiskBg(e.impact);
                return (
                  <div key={idx} style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 220px',
                    gap: 28,
                    padding: '16px 0 16px 14px',
                    borderBottom: '1px solid var(--border-light)',
                    borderLeft: `2px solid ${eColor}`,
                  }}>
                    {/* Left */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{
                          fontSize: 9, fontWeight: 700, padding: '2px 7px', borderRadius: 4,
                          background: eBg, color: eColor, textTransform: 'uppercase', letterSpacing: '0.05em',
                          border: `1px solid ${eColor}30`, fontFamily: 'Geist Mono, monospace',
                        }}>{e.impact} Impact</span>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 3 }}>
                          <Globe size={10} /> {e.geography}
                        </span>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>· {e.timeframe}</span>
                      </div>
                      <h4 style={{ margin: '2px 0 0', fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>{e.title}</h4>
                      <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{e.description}</p>
                    </div>

                    {/* Right */}
                    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 12, borderLeft: '1px solid var(--border-light)', paddingLeft: 20 }}>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                          <span style={{ fontSize: 9.5, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: 'Geist Mono, monospace' }}>Probability</span>
                          <span style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>{e.probability}%</span>
                        </div>
                        <div style={{ height: 4, background: 'var(--bg)', borderRadius: 2, overflow: 'hidden', border: '1px solid var(--border-light)' }}>
                          <div style={{ height: '100%', width: `${e.probability}%`, background: eColor, borderRadius: 2, transition: 'width 600ms cubic-bezier(0.25, 1, 0.5, 1)' }} />
                        </div>
                      </div>
                      <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: 8 }}>
                        <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: 4, marginBottom: 5, letterSpacing: '0.05em', fontFamily: 'Geist Mono, monospace' }}>
                          <ShieldCheck size={9} /> HEDGING STRATEGY
                        </span>
                        <p style={{ margin: 0, fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{e.hedging_strategy}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes riskPing {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(1.5); }
        }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
