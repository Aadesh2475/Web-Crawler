'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { RefreshCw } from 'lucide-react';
import { api, Article } from '@/lib/api';
import ArticleCard from './ArticleCard';
import SocialCard from './SocialCard';

interface Props {
  topic: string | null;
  topics: string[];
}

function SkeletonCard() {
  return (
    <div className="article-card" style={{ display: 'flex', flexDirection: 'column' }}>
      <div className="article-card-header" style={{ marginBottom: 12 }}>
        <div className="skeleton skeleton-title" style={{ width: '60%', margin: 0 }} />
        <div style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>
          <div className="skeleton" style={{ width: 40, height: 16, borderRadius: 99 }} />
          <div className="skeleton" style={{ width: 40, height: 16, borderRadius: 99 }} />
        </div>
      </div>
      <div className="skeleton skeleton-text" style={{ width: '90%' }} />
      <div className="skeleton skeleton-text" style={{ width: '85%' }} />
      <div className="skeleton skeleton-text" style={{ width: '60%', marginBottom: 16 }} />
      
      <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
         <div className="skeleton" style={{ width: 60, height: 16, borderRadius: 99 }} />
         <div className="skeleton" style={{ width: 60, height: 16, borderRadius: 99 }} />
         <div className="skeleton" style={{ width: 60, height: 16, borderRadius: 99 }} />
      </div>

      <div style={{ marginTop: 'auto', paddingTop: 16, borderTop: '1px solid var(--border-light)', display: 'flex', justifyContent: 'flex-end' }}>
         <div className="skeleton" style={{ width: 100, height: 28, borderRadius: 6 }} />
      </div>
    </div>
  );
}

function SkeletonSocialCard() {
  return (
    <div className="article-card" style={{ display: 'flex', flexDirection: 'column', gap: 0, padding: 0, overflow: 'hidden' }}>
      <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid var(--border-light)', background: 'var(--bg-secondary)' }}>
        <div className="skeleton" style={{ width: 32, height: 32, borderRadius: '50%' }} />
        <div className="skeleton" style={{ width: 120, height: 14 }} />
        <div className="skeleton" style={{ width: 60, height: 14, marginLeft: 'auto' }} />
      </div>
      <div style={{ padding: 16 }}>
        <div className="skeleton skeleton-title" style={{ width: '80%', height: 18, marginBottom: 12 }} />
        <div className="skeleton skeleton-text" style={{ width: '95%' }} />
        <div className="skeleton skeleton-text" style={{ width: '90%' }} />
        <div className="skeleton skeleton-text" style={{ width: '40%', marginBottom: 20 }} />
        
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, paddingTop: 12, borderTop: '1px solid var(--border-light)' }}>
          <div className="skeleton" style={{ width: 60, height: 14 }} />
          <div className="skeleton" style={{ width: 60, height: 14 }} />
          <div style={{ marginLeft: 'auto' }}>
            <div className="skeleton" style={{ width: 80, height: 28, borderRadius: 8 }} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ArticleFeed({ topic, topics }: Props) {
  const [articles, setArticles]   = useState<Article[]>([]);
  const [loading, setLoading]     = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError]         = useState<string | null>(null);
  const [offset, setOffset]       = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [sortBy, setSortBy]       = useState<'default' | 'latest'>('default');
  const [hasMore, setHasMore]     = useState(true);
  const [showLoadMore, setShowLoadMore] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const feedRef = useRef<HTMLDivElement>(null);

  // Helper to completely deduplicate articles by ID, Title, and URL
  const deduplicateArticles = useCallback((list: Article[]): Article[] => {
    const seenIds = new Set<number>();
    const seenTitles = new Set<string>();
    const seenUrls = new Set<string>();
    
    return list.filter(a => {
      if (!a) return false;
      const id = a.id;
      const title = a.title?.toLowerCase().trim();
      const url = a.url?.toLowerCase().trim();
      
      if (id && seenIds.has(id)) return false;
      if (title && seenTitles.has(title)) return false;
      if (url && seenUrls.has(url)) return false;
      
      if (id) seenIds.add(id);
      if (title) seenTitles.add(title);
      if (url) seenUrls.add(url);
      
      return true;
    });
  }, []);

  const load = useCallback(async (
    t: string | null,
    cursor: string | null,
    off: number,
    sort: string,
    append = false,
  ) => {
    if (!append) {
      setArticles([]);
      setOffset(off);
      setNextCursor(null);
      setHasMore(true);
      setShowLoadMore(false);
    }
    setLoading(true);
    setError(null);
    const PAGE_SIZE = 60;
    
    try {
      let results: Article[] = [];
      let moreAvailable = false;
      let followingCursor: string | null = null;

      if (t === 'news' || t === null) {
        const topicsFilter = ['finance', 'geopolitics', 'politics', 'current affairs', 'climate change', 'technology'];
        const data = await api.articlesRecent(PAGE_SIZE, sort, topicsFilter, cursor);
        results = data.articles || [];
        moreAvailable = data.has_more;
        followingCursor = data.next_cursor;
      } else if (t === 'popular') {
        const data = await api.popular(PAGE_SIZE, off);
        results = data.articles || [];
        moreAvailable = results.length === PAGE_SIZE;
      } else if (t === 'posts') {
        const data = await api.articlesSocial(PAGE_SIZE, off);
        results = data.articles || [];
        moreAvailable = results.length === PAGE_SIZE;
      } else {
        const data = await api.articles(t, PAGE_SIZE, off);
        results = data.articles || [];
        moreAvailable = results.length === PAGE_SIZE;
      }

      if (!append) {
        setArticles(deduplicateArticles(results));
      } else {
        setArticles(prev => deduplicateArticles([...prev, ...results]));
      }
      setNextCursor(followingCursor);
      setHasMore(moreAvailable && results.length > 0);
    } catch (e: unknown) {
      console.error("Load error:", e);
      setError(e instanceof Error ? e.message : 'Failed to load articles');
    } finally {
      setLoading(false);
    }
  }, [deduplicateArticles]);

  const scrollToTop = useCallback(() => {
    const scrollContainer = document.querySelector('.main') || window;
    scrollContainer.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Scroll listener for Load More detection and Back to Top display
  useEffect(() => {
    const scrollContainer = document.querySelector('.main') || window;

    const handleScroll = () => {
      let scrollTop = 0;
      let scrollHeight = 0;
      let clientHeight = 0;

      if (scrollContainer instanceof HTMLElement) {
        scrollTop = scrollContainer.scrollTop;
        scrollHeight = scrollContainer.scrollHeight;
        clientHeight = scrollContainer.clientHeight;
      } else {
        scrollTop = window.scrollY;
        scrollHeight = document.body.offsetHeight;
        clientHeight = window.innerHeight;
      }

      // Reached bottom threshold (150px from absolute bottom of the container)
      if (clientHeight + scrollTop >= scrollHeight - 150) {
        setShowLoadMore(true);
      }
      
      // Scrolled down more than 400px shows Back to Top arrow
      if (scrollTop > 400) {
        setShowBackToTop(true);
      } else {
        setShowBackToTop(false);
      }
    };

    scrollContainer.addEventListener('scroll', handleScroll);
    
    // Check initial scroll state in case layout was already loaded at depth
    handleScroll();

    return () => {
      scrollContainer.removeEventListener('scroll', handleScroll);
    };
  }, []);

  // Reload when topic or sort changes
  useEffect(() => {
    if (topics.length === 0) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void load(topic, null, 0, sortBy, false);
    });
    return () => {
      cancelled = true;
    };
  }, [topic, sortBy, load, topics.length]);

  const handleLoadMore = () => {
    if (loading) return;
    setShowLoadMore(false); // Hide button immediately while loading
    const nextOffset = offset + 60;
    setOffset(nextOffset);
    load(topic, nextCursor, nextOffset, sortBy, true);
  };

  const refreshFeed = async () => {
    if (refreshing) return;
    setRefreshing(true);
    setError(null);
    try {
      if (topic === 'popular' || topic === 'posts') {
        await api.refreshFeed({ mode: topic });
      } else if (topic && topic !== 'news') {
        await api.refreshFeed({ mode: 'topic', topic });
      } else {
        await api.refreshFeed({
          mode: sortBy,
          topics: ['finance', 'geopolitics', 'politics', 'current affairs', 'climate change', 'technology'],
        });
      }
      setOffset(0);
      setNextCursor(null);
      await load(topic, null, 0, sortBy, false);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to refresh feed');
    } finally {
      setRefreshing(false);
    }
  };

  const getPageTitle = () => {
    if (topic === 'popular') return 'Intelligence Spotlight';
    if (topic === 'posts') return 'Social Intelligence';
    if (topic === 'news' || !topic) return 'Global Intelligence Feed';
    return `${topic.charAt(0).toUpperCase() + topic.slice(1)} Intelligence`;
  };

  const getPageSubtitle = () => {
    if (topic === 'popular') return 'Most viewed and high-attention analysis from the vector memory.';
    if (topic === 'posts') return 'Recent statements and news from X, Reddit, and global leaders.';
    if (topic === 'news' || !topic) return 'Aggregated current affairs, finance, and geopolitical insights.';
    return `Deep-dive analysis and extracted data for ${topic}.`;
  };

  return (
    <div className="feed-container" ref={feedRef} style={{ width: '100%' }}>
      {/* Feed Header with Filter Toggle */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, borderBottom: '1px solid var(--border)', paddingBottom: 16 }}>
        <div>
          <h2 style={{ fontSize: 17, fontWeight: 700, letterSpacing: '-0.03em', color: 'var(--text-primary)', margin: 0 }}>
            {getPageTitle()}
          </h2>
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 3 }}>
            {getPageSubtitle()}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {(!topic || topic === 'news') && (
            <div style={{
              display: 'flex',
              background: 'var(--bg-secondary)',
              padding: 3,
              borderRadius: 8,
              border: '1px solid var(--border)',
              gap: 2,
            }}>
              {(['default', 'latest'] as const).map(s => (
                <button
                  key={s}
                  onClick={() => setSortBy(s)}
                  style={{
                    padding: '5px 14px', borderRadius: 6,
                    fontSize: 12, fontWeight: 600, cursor: 'pointer',
                    border: 'none', fontFamily: 'inherit',
                    background: sortBy === s ? 'var(--bg-elevated)' : 'transparent',
                    color: sortBy === s ? 'var(--text-primary)' : 'var(--text-muted)',
                    boxShadow: sortBy === s ? 'var(--shadow-xs)' : 'none',
                    transition: 'background 150ms, color 150ms',
                  }}
                >
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            className="btn btn-outline"
            onClick={refreshFeed}
            disabled={refreshing}
            aria-label="Refresh this feed"
            title="Refresh feed"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : undefined} />
            Refresh
          </button>
        </div>
      </div>
      {/* Error banner */}
      {error && (
        <div style={{
          padding: '14px 18px',
          background: 'var(--red-bg)',
          border: '1px solid rgba(248,113,113,0.25)',
          borderLeft: '3px solid var(--red)',
          borderRadius: 'var(--radius)',
          fontSize: 13,
          color: 'var(--text-secondary)',
          marginBottom: 20,
          display: 'flex',
          alignItems: 'flex-start',
          gap: 12,
          animation: 'slideDown 200ms var(--ease-out)',
        }}>
          <span style={{ color: 'var(--red)', fontSize: 16, flexShrink: 0, marginTop: 1 }}>⚠</span>
          <div>
            <p style={{ fontWeight: 600, color: 'var(--red)', margin: '0 0 3px', fontSize: 12.5 }}>
              Failed to load articles
            </p>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 12, fontFamily: 'Geist Mono, monospace' }}>
              {error}
            </p>
          </div>
        </div>
      )}

      {/* Loading skeletons (Initial load) */}
      {loading && articles.length === 0 && (
        <div className="articles-grid">
          {Array.from({ length: 12 }).map((_, i) => (
            topic === 'posts' ? <SkeletonSocialCard key={i} /> : <SkeletonCard key={i} />
          ))}
        </div>
      )}

      {/* Articles */}
      {!loading && articles.length === 0 && !error && (
        <div className="empty">
          <div className="empty-icon">📭</div>
          <p className="empty-text">No articles found for this topic.</p>
          <p style={{ fontSize: 12, color: 'var(--text-disabled)', marginTop: 6 }}>
            Run the pipeline to crawl new content.
          </p>
        </div>
      )}

      {articles.length > 0 && (
        <>
          <div className="articles-grid">
            {articles.map(a => (
              topic === 'posts'
                ? <SocialCard key={a.id ?? a.url} article={a} />
                : <ArticleCard key={a.id ?? a.url} article={a} />
            ))}
          </div>

          {/* Load more skeletons */}
          {loading && (
            <div className="articles-grid" style={{ marginTop: 16 }}>
              {Array.from({ length: 6 }).map((_, i) => (
                topic === 'posts' ? <SkeletonSocialCard key={`lms-${i}`} /> : <SkeletonCard key={`lms-${i}`} />
              ))}
            </div>
          )}

          {/* Load more button (Visible after long scroll) */}
          {!loading && hasMore && showLoadMore && (
            <div style={{ textAlign: 'center', marginTop: 40, paddingBottom: 40 }}>
              <button
                className="btn btn-primary"
                onClick={handleLoadMore}
                disabled={loading}
                style={{ minWidth: 200, height: 48, fontSize: 14 }}
              >
                Load More Articles
              </button>
            </div>
          )}
          
          {!hasMore && articles.length > 0 && (
            <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)', fontSize: 13 }}>
              You&apos;ve reached the end of the feed.
            </div>
          )}
        </>
      )}

      {/* Back to Top */}
      {showBackToTop && (
        <button
          onClick={scrollToTop}
          aria-label="Scroll back to top"
          style={{
            position: 'fixed', bottom: 28, right: 28,
            width: 42, height: 42,
            borderRadius: '50%',
            background: 'var(--bg-elevated)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-strong)',
            boxShadow: 'var(--shadow)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', zIndex: 1000,
            transition: 'transform 200ms var(--ease-out), box-shadow 200ms var(--ease-out)',
            animation: 'fadeInUp 200ms var(--ease-out)',
          }}
          onMouseEnter={e => {
            e.currentTarget.style.transform = 'translateY(-3px) scale(1.08)';
            e.currentTarget.style.boxShadow = 'var(--shadow-lg)';
          }}
          onMouseLeave={e => {
            e.currentTarget.style.transform = 'none';
            e.currentTarget.style.boxShadow = 'var(--shadow)';
          }}
          onMouseDown={e => { e.currentTarget.style.transform = 'scale(0.97)'; }}
          onMouseUp={e => { e.currentTarget.style.transform = 'translateY(-3px) scale(1.08)'; }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24"
            fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="19" x2="12" y2="5" />
            <polyline points="5 12 12 5 19 12" />
          </svg>
        </button>
      )}
    </div>
  );
}
