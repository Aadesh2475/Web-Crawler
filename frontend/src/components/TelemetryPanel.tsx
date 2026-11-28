'use client';

import { useEffect, useState } from 'react';
import { api, TelemetryData } from '@/lib/api';
import { Cpu, HardDrive, Server, Database, Radio, CheckCircle, Activity } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

export default function TelemetryPanel() {
  const [data, setData] = useState<TelemetryData | null>(null);
  const [history, setHistory] = useState<{ time: string; cpu: number; ram: number }[]>([]);

  useEffect(() => {
    let active = true;
    const fetchTelemetry = async () => {
      try {
        const res = await api.telemetry();
        if (active) {
          setData(res);
          setHistory(prev => {
            const newHistory = [...prev, { 
              time: new Date().toLocaleTimeString([], { hour12: false }), 
              cpu: res.hardware.cpu_percent, 
              ram: res.hardware.ram_percent 
            }];
            return newHistory.slice(-20);
          });
        }
      } catch (e) {}
    };

    fetchTelemetry();
    const id = setInterval(fetchTelemetry, 3000);
    return () => { active = false; clearInterval(id); };
  }, []);

  if (!data) return <div className="skeleton" style={{ height: 400, borderRadius: 12 }}></div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, paddingBottom: 24 }}>

      {/* ── Page Header ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, paddingBottom: 20, borderBottom: '1px solid var(--border)' }}>
        <div style={{
          width: 38, height: 38, borderRadius: 10,
          background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
          <Activity size={18} color="var(--accent)" strokeWidth={2} />
        </div>
        <div>
          <h1 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: 'var(--text-primary)', letterSpacing: '-0.03em' }}>
            System Telemetry
          </h1>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '2px 0 0', letterSpacing: '-0.01em' }}>
            Live hardware monitoring, neural engine status, and data harvesting agents
          </p>
        </div>
      </div>

      {/* ── Section: Hardware Gauges ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 24 }}>
        
        {/* CPU */}
        <div className="double-bezel-outer">
          <div className="double-bezel-inner" style={{ padding: '20px 24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
              <Cpu size={14} color="var(--blue)" />
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', fontFamily: 'var(--font-mono)' }}>CPU Utilization</span>
            </div>
            <div style={{ fontSize: 36, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 14, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em' }}>
              {data.hardware.cpu_percent}<span style={{ fontSize: 18, fontWeight: 500, color: 'var(--text-muted)' }}>%</span>
            </div>
            <div style={{ width: '100%', height: 4, background: 'var(--bg)', borderRadius: 99, overflow: 'hidden', border: '1px solid var(--border)' }}>
              <div style={{ width: `${data.hardware.cpu_percent}%`, height: '100%', background: 'var(--blue)', transition: 'width 0.4s cubic-bezier(0.25, 1, 0.5, 1)' }} />
            </div>
          </div>
        </div>

        {/* Memory */}
        <div className="double-bezel-outer">
          <div className="double-bezel-inner" style={{ padding: '20px 24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
              <HardDrive size={14} color="var(--purple)" />
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', fontFamily: 'var(--font-mono)' }}>Memory Usage</span>
            </div>
            <div style={{ fontSize: 36, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 14, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em' }}>
              {data.hardware.ram_percent}<span style={{ fontSize: 18, fontWeight: 500, color: 'var(--text-muted)' }}>%</span>
            </div>
            <div style={{ width: '100%', height: 4, background: 'var(--bg)', borderRadius: 99, overflow: 'hidden', border: '1px solid var(--border)' }}>
              <div style={{ width: `${data.hardware.ram_percent}%`, height: '100%', background: 'var(--purple)', transition: 'width 0.4s cubic-bezier(0.25, 1, 0.5, 1)' }} />
            </div>
            <p style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 12, margin: 0, fontFamily: 'var(--font-mono)' }}>
              {data.hardware.ram_used_gb} GB of {data.hardware.ram_total_gb} GB allocated
            </p>
          </div>
        </div>

      </div>

      {/* ── Section: Live Chart ── */}
      <div className="double-bezel-outer">
        <div className="double-bezel-inner" style={{ padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 24 }}>
            <Radio size={14} color="var(--red)" />
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', fontFamily: 'var(--font-mono)' }}>Live Core Analytics Stream</span>
          </div>
          <div style={{ marginRight: -10, marginLeft: -25 }}>
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={history} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorCpu" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--blue)" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="var(--blue)" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" vertical={false} />
                <XAxis dataKey="time" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} domain={[0, 100]} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 12, background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text-primary)' }} />
                <Area type="monotone" dataKey="cpu" stroke="var(--blue)" strokeWidth={1.5} fillOpacity={1} fill="url(#colorCpu)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* ── Section: Pipeline Details ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 24 }}>
        
        {/* Active Models */}
        <div className="double-bezel-outer">
          <div className="double-bezel-inner" style={{ padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, paddingBottom: 10, borderBottom: '1px solid var(--border-light)' }}>
              <Server size={14} color="var(--orange)" />
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', fontFamily: 'var(--font-mono)' }}>Models & Neural Engines</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {data.pipeline.models_loaded.map((model) => (
                <div key={model} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, padding: '10px 0', borderBottom: '1px solid var(--border-light)', color: 'var(--text-primary)' }}>
                  <CheckCircle size={14} color="var(--green)" />
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{model}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Data Sources */}
        <div className="double-bezel-outer">
          <div className="double-bezel-inner" style={{ padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, paddingBottom: 10, borderBottom: '1px solid var(--border-light)' }}>
              <Database size={14} color="var(--green)" />
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', fontFamily: 'var(--font-mono)' }}>Data Harvesting Agents</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 6 }}>
              {data.pipeline.data_sources.map(src => (
                <span key={src} style={{ 
                  fontSize: 12, fontWeight: 600,
                  background: 'var(--bg-secondary)', 
                  padding: '5px 12px', 
                  borderRadius: 6, 
                  border: '1px solid var(--border)',
                  color: 'var(--text-primary)',
                  fontFamily: 'var(--font-mono)',
                }}>
                  {src}
                </span>
              ))}
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
