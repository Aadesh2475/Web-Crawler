'use client';

import { useCopilotReadable, useCopilotAction } from '@copilotkit/react-core';
import { Stats, SystemStatus } from '@/lib/api';

type View = 'feed' | 'pipeline' | 'analytics' | 'telemetry' | 'graph' | 'summy' | 'dossier' | 'scraping';

interface Props {
  topics: string[];
  topicStats: Record<string, number>;
  activeTopic: string | null;
  stats: Stats | null;
  status: SystemStatus | null;
  apiOnline: boolean;
  view: View;
  onSetView: (v: View) => void;
  onSetActiveTopic: (t: string) => void;
  onRefresh: () => void;
}

export default function CopilotDashboardActions({
  topics,
  topicStats,
  activeTopic,
  stats,
  status,
  apiOnline,
  view,
  onSetView,
  onSetActiveTopic,
  onRefresh,
}: Props) {

  // ── Readable context: dashboard state ─────────────────────────────────────

  useCopilotReadable({
    description: 'List of all configured news/data topics being monitored by the WebMining pipeline',
    value: topics,
  });

  useCopilotReadable({
    description: 'Article count per topic (how many articles crawled for each topic)',
    value: topicStats,
  });

  useCopilotReadable({
    description: 'The currently active/selected topic in the dashboard',
    value: activeTopic ?? 'None selected',
  });

  useCopilotReadable({
    description: 'Global statistics: total articles, embeddings stored, active sources, and pipeline runs',
    value: stats ?? 'Stats not yet loaded',
  });

  useCopilotReadable({
    description: 'System pipeline status: whether the crawler, embedder, and API are healthy',
    value: status ?? 'Status not yet loaded',
  });

  useCopilotReadable({
    description: 'Whether the backend Python API is reachable',
    value: apiOnline ? 'API is online and healthy' : 'API is OFFLINE — backend may not be running',
  });

  useCopilotReadable({
    description: 'The current panel/view that the user is looking at in the dashboard',
    value: `Current view: ${view}. Available views: feed (article feed), pipeline (pipeline controls), analytics (charts & analytics), telemetry (system telemetry), graph (knowledge graph), dossier (intelligence dossier canvas), scraping (scraping engine)`,
  });

  // ── Actions: things the AI can do in the dashboard ─────────────────────────

  useCopilotAction({
    name: 'switchDashboardView',
    description:
      'Switch the main dashboard panel/view. Use this when the user asks to open or navigate to a specific section like Analytics, Pipeline, Knowledge Graph, Article Feed, Telemetry, Dossier Canvas, or Scraping Engine.',
    parameters: [
      {
        name: 'view',
        type: 'string',
        description:
          'The view to switch to. Must be one of: feed, pipeline, analytics, telemetry, graph, dossier, scraping',
        required: true,
      },
    ],
    handler: ({ view }: { view: string }) => {
      const validViews: View[] = ['feed', 'pipeline', 'analytics', 'telemetry', 'graph', 'dossier', 'scraping'];
      if (validViews.includes(view as View)) {
        onSetView(view as View);
        return `Switched to the ${view} view successfully.`;
      }
      return `Unknown view "${view}". Valid options: ${validViews.join(', ')}`;
    },
  });

  useCopilotAction({
    name: 'selectTopic',
    description:
      'Select or change the active topic in the dashboard. Use this when the user asks to focus on a specific topic (e.g., "Show me AI news", "Switch to Climate topic").',
    parameters: [
      {
        name: 'topic',
        type: 'string',
        description: 'The exact topic name to select. Must match one of the configured topics.',
        required: true,
      },
    ],
    handler: ({ topic }: { topic: string }) => {
      const match = topics.find(
        (t) => t.toLowerCase() === topic.toLowerCase() || t.toLowerCase().includes(topic.toLowerCase())
      );
      if (match) {
        onSetActiveTopic(match);
        onSetView('feed');
        return `Now showing articles for topic: "${match}".`;
      }
      return `Topic "${topic}" not found. Available topics: ${topics.join(', ')}`;
    },
  });

  useCopilotAction({
    name: 'refreshDashboardData',
    description:
      'Refresh the dashboard metadata: topics, stats, and system status. Use this when the user asks to refresh, reload, or update the dashboard data.',
    parameters: [],
    handler: () => {
      onRefresh();
      return 'Dashboard data is being refreshed from the pipeline API.';
    },
  });

  useCopilotAction({
    name: 'openArticleFeed',
    description:
      'Navigate to the article feed for a specific topic. Combines topic selection with view switching.',
    parameters: [
      {
        name: 'topic',
        type: 'string',
        description: 'The topic to show articles for. Optional — if omitted, shows the current active topic.',
        required: false,
      },
    ],
    handler: ({ topic }: { topic?: string }) => {
      if (topic) {
        const match = topics.find(
          (t) => t.toLowerCase() === topic.toLowerCase() || t.toLowerCase().includes(topic.toLowerCase())
        );
        if (match) {
          onSetActiveTopic(match);
        }
      }
      onSetView('feed');
      return topic
        ? `Opening article feed for "${topic}".`
        : 'Opening article feed for the current topic.';
    },
  });

  // This component renders nothing — it only registers CopilotKit hooks
  return null;
}
