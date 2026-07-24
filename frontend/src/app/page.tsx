'use client';

import { useEffect, useState, useCallback, useRef, Suspense } from 'react';
import { useSession, signIn } from 'next-auth/react';
import dynamic from 'next/dynamic';
import { api, Stats, SystemStatus, QueryResult as QR } from '@/lib/api';

// ── Always-on (small, render immediately) ──────────────────────
import StatsBar    from '@/components/StatsBar';
import Sidebar     from '@/components/Sidebar';
import QueryResult from '@/components/QueryResult';

// ── CopilotKit (lazy — avoid blocking initial compile) ─────────
import { CopilotPopup } from '@copilotkit/react-ui';
import CopilotDashboardActions from '@/components/CopilotDashboardActions';
import { COPILOT_ENABLED } from '@/components/CopilotKitProvider';

// ── Heavy view panels — loaded ONLY when the view is activated ─
// Each panel gets its own JS chunk; Turbopack compiles them on-demand.
const ArticleFeed = dynamic(() => import('@/components/ArticleFeed'), {
  loading: () => <ViewSkeleton />,
  ssr: false,
});
const PipelineControls = dynamic(() => import('@/components/PipelineControls'), {
  loading: () => <ViewSkeleton />,
  ssr: false,
});
const AnalyticsPanel = dynamic(() => import('@/components/AnalyticsPanel'), {
  loading: () => <ViewSkeleton />,
  ssr: false,
});
const TelemetryPanel = dynamic(() => import('@/components/TelemetryPanel'), {
  loading: () => <ViewSkeleton />,
  ssr: false,
});
// react-force-graph-2d pulls in D3 — must be ssr:false
const KnowledgeGraph = dynamic(() => import('@/components/KnowledgeGraph'), {
  loading: () => <ViewSkeleton />,
  ssr: false,
});
// Largest component (35 KB source) — lazy-loaded
const SummyAIPanel = dynamic(() => import('@/components/SummyAIPanel'), {
  loading: () => <ViewSkeleton label="Loading SummyAI…" />,
  ssr: false,
});
const ScrapingEngine = dynamic(() => import('@/components/ScrapingEngine'), {
  loading: () => <ViewSkeleton label="Loading Scraping Engine…" />,
  ssr: false,
});
const DossierCanvas = dynamic(() => import('@/components/DossierCanvas'), {
  loading: () => <ViewSkeleton />,
  ssr: false,
});
const AgentManager = dynamic(() => import('@/components/AgentManager'), {
  ssr: false,
});

// ── Skeleton placeholder shown while a chunk loads ─────────────
function ViewSkeleton({ label }: { label?: string }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', gap: 16,
      padding: '24px 0', animation: 'fadeInUp 250ms var(--ease-out)',
    }}>
      {label && (
        <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>{label}</p>
      )}
      {[100, 80, 90, 60].map((w, i) => (
        <div key={i} className="skeleton" style={{ height: 16, width: `${w}%`, borderRadius: 6 }} />
      ))}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12, marginTop: 8 }}>
        {[1, 2, 3].map(i => (
          <div key={i} className="skeleton" style={{ height: 120, borderRadius: 10 }} />
        ))}
      </div>
    </div>
  );
}

type View = 'feed' | 'pipeline' | 'analytics' | 'telemetry' | 'graph' | 'summy' | 'dossier' | 'scraping';

const MIN_AI_W     = 280;
const MAX_AI_W     = 560;
const DEFAULT_AI_W = 340;

export default function DashboardPage() {
  const { data: session } = useSession();

  const [topics, setTopics]           = useState<string[]>([]);
  const [topicStats, setTopicStats]   = useState<Record<string, number>>({});
  const [activeTopic, setActiveTopic] = useState<string | null>(null);
  const [stats, setStats]             = useState<Stats | null>(null);
  const [status, setStatus]           = useState<SystemStatus | null>(null);
  const [apiOnline, setApiOnline]     = useState(false);
  const [loading, setLoading]         = useState(true);
  const [view, setView]               = useState<View>('feed');
  const [queryResult, setQueryResult] = useState<QR | null>(null);
  const [feedKey, setFeedKey]         = useState(0);
  const [scrapingEntity, setScrapingEntity] = useState<string>('');

  const [aiOpen, setAiOpen]           = useState(false);
  const [aiWidth, setAiWidth]         = useState(DEFAULT_AI_W);
  const [showManager, setShowManager] = useState(false);
  const dragging = useRef(false);
  const dragStart = useRef({ x: 0, w: DEFAULT_AI_W });

  // ── Drag-to-resize ────────────────────────────────────────────
  const onDragStart = (e: React.MouseEvent) => {
    dragging.current = true;
    dragStart.current = { x: e.clientX, w: aiWidth };
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragging.current) return;
      const delta = dragStart.current.x - e.clientX;
      const newW  = Math.min(MAX_AI_W, Math.max(MIN_AI_W, dragStart.current.w + delta));
      setAiWidth(newW);
    };
    const onUp = () => {
      if (!dragging.current) return;
      dragging.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  // ── Data fetching ─────────────────────────────────────────────
  const fetchMeta = useCallback(async () => {
    setLoading(true);
    try {
      const [topicsData, statsData, topicStatsData] = await Promise.allSettled([
        api.topics(), api.stats(), api.topicsStats(),
      ]);
      if (topicsData.status     === 'fulfilled') setTopics(topicsData.value.topics);
      if (statsData.status      === 'fulfilled') setStats(statsData.value);
      if (topicStatsData.status === 'fulfilled') setTopicStats(topicStatsData.value);
      try { setStatus(await api.status()); } catch { /**/ }
      setApiOnline(true);
    } catch { setApiOnline(false); }
    finally  { setLoading(false); }
  }, []);

  useEffect(() => {
    fetchMeta();
    const id = setInterval(fetchMeta, 60_000);
    return () => clearInterval(id);
  }, [fetchMeta]);

  return (
    <>
      {COPILOT_ENABLED && (
        <>
          <CopilotDashboardActions
            topics={topics}
            topicStats={topicStats}
            activeTopic={activeTopic}
            stats={stats}
            status={status}
            apiOnline={apiOnline}
            view={view}
            onSetView={(v) => setView(v)}
            onSetActiveTopic={(t) => { setActiveTopic(t); setQueryResult(null); }}
            onRefresh={fetchMeta}
          />
          <CopilotPopup
            labels={{
              title: '🧠 WebMining AI',
              initial: "I can navigate your dashboard, switch views, select topics, and answer questions about your live data pipeline. Try: \"Switch to Analytics\" or \"Show me AI articles\".",
              placeholder: 'Ask me to navigate, analyze, or explain…',
            }}
            defaultOpen={false}
            clickOutsideToClose={true}
            shortcut="k"
          />
        </>
      )}
      {/* ── App Shell ── */}
      <div
        className="app-shell"
        style={{
          gridTemplateColumns: `var(--sidebar-w) 1fr${aiOpen ? ` ${aiWidth}px` : ''}`,
        }}
      >
        <StatsBar stats={stats} status={status} apiOnline={apiOnline} loading={loading} />

        <Sidebar
          topics={topics}
          activeTopic={activeTopic}
          stats={topicStats}
          onSelect={topic => { setActiveTopic(topic); setView('feed'); setQueryResult(null); }}
          view={view}
          onViewChange={v => {
            if (v === 'summy') { setAiOpen(o => !o); }
            else {
              if (v === 'scraping') setScrapingEntity('');
              setView(v as View);
            }
          }}
          aiOpen={aiOpen}
        />

        {/* ── Main content ── */}
        <main className="main">
          <div className="main-inner">

            {view === 'feed' && (
              <>
                {queryResult && (
                  <QueryResult result={queryResult} onClose={() => setQueryResult(null)} />
                )}
                {topics.length > 0 ? (
                  <ArticleFeed key={feedKey} topic={activeTopic} topics={topics} />
                ) : !loading ? (
                  <div className="empty">
                    <div className="empty-icon">🔌</div>
                    <p className="empty-text">
                      {apiOnline ? 'No topics configured.' : 'Cannot reach API. Run: python main.py api'}
                    </p>
                  </div>
                ) : (
                  <ViewSkeleton />
                )}
              </>
            )}

            {view === 'analytics'  && <AnalyticsPanel activeTopic={activeTopic} />}
            {view === 'telemetry'  && <TelemetryPanel />}
            {view === 'graph'      && (
              <KnowledgeGraph
                onScrapeEntity={(e) => { setScrapingEntity(e); setView('scraping'); }}
              />
            )}
            <div style={{ display: view === 'scraping' ? 'contents' : 'none' }}>
              <ScrapingEngine
                initialEntity={scrapingEntity}
                onComplete={() => { fetchMeta(); setFeedKey(k => k + 1); }}
              />
            </div>
            {view === 'pipeline'   && (
              <PipelineControls
                onPipelineComplete={() => { fetchMeta(); setFeedKey(k => k + 1); }}
              />
            )}
            {view === 'dossier'    && <DossierCanvas />}
          </div>
        </main>

        {/* ── AI Panel + drag handle ── */}
        {aiOpen && (
          <>
            <div
              onMouseDown={onDragStart}
              style={{
                gridColumn: '3', gridRow: '2',
                width: 4, cursor: 'col-resize', zIndex: 10,
                background: 'transparent',
                borderLeft: '1px solid var(--border)',
                transition: 'background 150ms, border-color 150ms',
                position: 'relative',
                marginLeft: -4,
              }}
              onMouseEnter={e => {
                e.currentTarget.style.background = 'var(--accent-dim)';
                e.currentTarget.style.borderColor = 'var(--accent-border)';
              }}
              onMouseLeave={e => {
                if (!dragging.current) {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.borderColor = 'var(--border)';
                }
              }}
            />
            <div style={{ gridColumn: '3', gridRow: '2', overflow: 'hidden', minWidth: MIN_AI_W }}>
              <SummyAIPanel
                onClose={() => setAiOpen(false)}
                onOpenManager={() => setShowManager(true)}
              />
            </div>
          </>
        )}
      </div>

      {showManager && (
        <AgentManager
          onClose={() => setShowManager(false)}
          onSignIn={() => signIn()}
          isLoggedIn={!!session}
          userName={session?.user?.name ?? undefined}
        />
      )}
    </>
  );
}
