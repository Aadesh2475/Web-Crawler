'use client';

import { useState, useEffect } from 'react';
import { TrendingUp, TrendingDown, Minus, Info, BrainCircuit } from 'lucide-react';
import { api, Prediction } from '@/lib/api';

export default function PredictiveTrends() {
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPredictions = async () => {
      try {
        const res = await api.predictiveTrends();
        setPredictions(res.predictions || []);
      } catch (e) {
        console.error('Failed to fetch predictions', e);
      } finally {
        setLoading(false);
      }
    };
    fetchPredictions();
  }, []);

  if (loading) {
    return (
      <div className="predictive-loading" style={{ padding: '40px', textAlign: 'center' }}>
        <BrainCircuit size={32} className="animate-pulse" style={{ color: 'var(--blue)', marginBottom: 12, opacity: 0.5 }} />
        <p style={{ fontSize: 14, color: 'var(--text-muted)' }}>Calculating neural sentiment trajectories...</p>
      </div>
    );
  }

  if (predictions.length === 0) {
    return (
      <div className="empty-predictions" style={{ padding: '40px', textAlign: 'center', border: '1px dashed var(--border)', borderRadius: 12 }}>
        <p style={{ fontSize: 14, color: 'var(--text-muted)' }}>Insufficient historical data to generate reliable forecasts. Collecting more intelligence...</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
      {predictions.map((p) => {
        const trendColor = p.trend === 'UP' ? '#10b981' : p.trend === 'DOWN' ? '#ef4444' : '#6b7280';
        return (
          <div key={p.entity} style={{ 
            display: 'grid',
            gridTemplateColumns: '1fr auto auto auto',
            gap: 24,
            alignItems: 'center',
            padding: '16px 0',
            borderBottom: '1px solid var(--border-light)',
          }}>
            {/* Entity name + trend badge */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <h4 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{p.entity}</h4>
                  <span style={{ 
                    fontSize: 9, fontWeight: 700, padding: '2px 6px', borderRadius: 4,
                    background: p.trend === 'UP' ? 'rgba(16,185,129,0.1)' : p.trend === 'DOWN' ? 'rgba(239,68,68,0.1)' : 'rgba(107,114,128,0.1)',
                    color: trendColor, textTransform: 'uppercase' as const
                  }}>
                    {p.trend}
                  </span>
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                  Confidence: {p.confidence}% · Velocity {p.velocity.toFixed(1)}× avg
                </div>
              </div>
            </div>

            {/* Current sentiment */}
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 2, textTransform: 'uppercase' as const, letterSpacing: '0.4px' }}>Current</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: p.current_sentiment > 0 ? '#10b981' : p.current_sentiment < 0 ? '#ef4444' : 'var(--text-primary)' }}>
                {p.current_sentiment > 0 ? '+' : ''}{p.current_sentiment.toFixed(2)}
              </div>
            </div>

            {/* Projected sentiment */}
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 2, textTransform: 'uppercase' as const, letterSpacing: '0.4px' }}>24h Forecast</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: p.projected_sentiment > 0 ? '#10b981' : p.projected_sentiment < 0 ? '#ef4444' : 'var(--text-primary)' }}>
                {p.projected_sentiment > 0 ? '+' : ''}{p.projected_sentiment.toFixed(2)}
              </div>
            </div>

            {/* Momentum bar */}
            <div style={{ width: 80 }}>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 4, textTransform: 'uppercase' as const, letterSpacing: '0.4px' }}>Momentum</div>
              <div style={{ height: 3, background: 'var(--border)', borderRadius: 2, position: 'relative', overflow: 'hidden' }}>
                <div style={{ 
                  position: 'absolute', left: '50%', width: `${Math.abs(p.momentum * 50)}%`, height: '100%',
                  background: p.momentum > 0 ? '#10b981' : '#ef4444',
                  transform: p.momentum > 0 ? 'translateX(0)' : 'translateX(-100%)',
                }} />
              </div>
              <div style={{ fontSize: 10, fontWeight: 600, color: trendColor, marginTop: 3 }}>
                {p.momentum > 0 ? '+' : ''}{p.momentum.toFixed(2)}
              </div>
            </div>
          </div>
        );
      })}
      <style>{`
        .animate-pulse {
          animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: .5; }
        }
      `}</style>
    </div>
  );
}
