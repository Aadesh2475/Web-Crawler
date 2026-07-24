'use client';

import { useState } from 'react';
import { Clock, MapPin, TrendingUp, TrendingDown, Minus, User, ExternalLink, Sparkles, Star } from 'lucide-react';
import { Article } from '@/lib/api';
import CategoryBadge from './CategoryBadge';

interface Props { article: Article; }

function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  try {
    const d    = new Date(dateStr);
    const diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60)     return 'Just now';
    if (diff < 3600)   return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400)  return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch { return dateStr.slice(0, 10); }
}

function sourceLabel(src: string): string {
  if (!src) return 'Unknown';
  const map: Record<string, string> = {
    bbc: 'BBC', nytimes: 'NYT', reuters: 'Reuters',
    sciencedaily: 'ScienceDaily', reddit: 'Reddit', wikipedia: 'Wikipedia',
  };
  const lower = src.toLowerCase();
  for (const [k, v] of Object.entries(map)) {
    if (lower.includes(k)) return v;
  }
  return src.charAt(0).toUpperCase() + src.slice(1);
}

// Dark-theme sentiment config — no light backgrounds
const SENTIMENT: Record<string, { color: string; bg: string; border: string; Icon: React.ElementType }> = {
  positive: { color: 'var(--green)',  bg: 'var(--green-bg)',  border: 'rgba(74,222,128,0.2)',  Icon: TrendingUp  },
  negative: { color: 'var(--red)',    bg: 'var(--red-bg)',    border: 'rgba(248,113,113,0.2)', Icon: TrendingDown },
  neutral:  { color: 'var(--text-muted)', bg: 'var(--bg-tertiary)', border: 'var(--border)', Icon: Minus },
};

const isNew = (dateStr: string) => {
  try { return (Date.now() - new Date(dateStr).getTime()) / 1000 < 3600; }
  catch { return false; }
};

export default function ArticleCard({ article }: Props) {
  const [expanded, setExpanded] = useState(false);

  const isReddit = article.source?.toLowerCase().includes('reddit');
  const isWiki   = article.source?.toLowerCase().includes('wiki');
  const isHigh   = (article.relevance_score ?? 0) > 0.8;
  const sentiment = article.sentiment_label ? SENTIMENT[article.sentiment_label] : null;
  const author    = article.author || article.meta?.author || article.meta?.username;

  // Extract image & clean summary
  let displaySummary = article.summary || '';
  const mdImgRegex   = /!\[.*?\]\((.*?)\)/i;
  const rawImgRegex  = /(https?:\/\/[^\s]+\.(?:png|jpg|jpeg|gif|webp))/i;
  let imageUrl       = article.meta?.image_url || article.meta?.image;
  if (!imageUrl) {
    const m = displaySummary.match(mdImgRegex) ?? displaySummary.match(rawImgRegex);
    if (m) imageUrl = m[1];
  }
  displaySummary = displaySummary
    .replace(/!?\[.*?\]\(.*?\)/g, '')
    .replace(/(https?:\/\/[^\s]+)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return (
    <article
      className="article-card stagger-item"
      style={{
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        // High-relevance: stronger border instead of glow
        borderColor: isHigh ? 'var(--accent-border)' : undefined,
      }}
    >
      {/* ── Banner image ── */}
      {imageUrl && (
        <div style={{
          width: 'calc(100% + 36px)',
          margin: '-16px -18px 16px -18px',
          height: 150,
          background: 'var(--bg-tertiary)',
          borderBottom: '1px solid var(--border)',
          position: 'relative',
          overflow: 'hidden',
        }}>
          <img
            src={imageUrl}
            alt={article.title}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            onError={(e) => {
              e.currentTarget.style.display = 'none';
              (e.currentTarget.parentElement as HTMLElement).style.display = 'none';
            }}
          />
          {/* Dark gradient overlay so text on image is legible */}
          <div style={{
            position: 'absolute', inset: 0,
            background: 'linear-gradient(to bottom, transparent 40%, rgba(0,0,0,0.55) 100%)',
          }} />
          {isNew(article.published_at) && (
            <span style={{
              position: 'absolute', top: 10, right: 10,
              background: 'var(--accent)', color: '#fff',
              fontSize: 9, fontWeight: 800, letterSpacing: '0.06em',
              padding: '2px 7px', borderRadius: 4,
              boxShadow: 'var(--shadow-sm)',
              fontFamily: 'Geist Mono, monospace',
            }}>
              NEW
            </span>
          )}
        </div>
      )}

      {/* ── Title + sentiment pill ── */}
      <div className="article-card-header">
        <h2 className="article-title" style={{ fontSize: 14 }}>
          {article.title}
        </h2>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 5, flexShrink: 0 }}>
          {sentiment && (
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 3,
              padding: '2px 7px', borderRadius: 99,
              fontSize: 10, fontWeight: 600,
              color: sentiment.color,
              background: sentiment.bg,
              border: `1px solid ${sentiment.border}`,
              whiteSpace: 'nowrap',
            }}>
              <sentiment.Icon size={10} />
              {article.sentiment_label}
            </span>
          )}
          {isHigh && (
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 3,
              padding: '2px 6px', borderRadius: 99,
              fontSize: 9, fontWeight: 700,
              color: 'var(--accent)', background: 'var(--accent-dim)',
              border: '1px solid var(--accent-border)',
              fontFamily: 'Geist Mono, monospace', letterSpacing: '0.05em',
            }}>
              <Star size={8} />
              {(article.relevance_score! * 100).toFixed(0)}%
            </span>
          )}
        </div>
      </div>

      {/* ── AI Summary block ── */}
      {displaySummary && (
        <div style={{
          marginBottom: 12,
          background: 'var(--bg-tertiary)',
          border: '1px solid var(--border-light)',
          borderLeft: '2px solid var(--accent-border)',
          padding: '9px 12px',
          borderRadius: 7,
        }}>
          {/* AI label */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 5,
            marginBottom: 5,
          }}>
            <Sparkles size={9} style={{ color: 'var(--accent)', flexShrink: 0 }} />
            <span style={{
              fontSize: 9, fontWeight: 700, letterSpacing: '0.6px',
              color: 'var(--text-muted)', textTransform: 'uppercase',
              fontFamily: 'Geist Mono, monospace',
            }}>
              AI Insight
            </span>
          </div>

          <p style={{
            margin: 0, fontSize: 12.5, lineHeight: 1.6,
            color: 'var(--text-secondary)',
            display: expanded ? 'block' : '-webkit-box',
            WebkitLineClamp: expanded ? undefined : 3,
            WebkitBoxOrient: 'vertical',
            overflow: expanded ? 'visible' : 'hidden',
          }}>
            {displaySummary}
          </p>

          {!expanded && displaySummary.length > 160 && (
            <button
              onClick={(e) => { e.preventDefault(); setExpanded(true); }}
              style={{
                fontSize: 11, fontWeight: 600, color: 'var(--accent)',
                background: 'none', border: 'none', cursor: 'pointer',
                padding: '4px 0 0', display: 'block',
                transition: 'opacity 150ms',
              }}
              onMouseEnter={e => e.currentTarget.style.opacity = '0.7'}
              onMouseLeave={e => e.currentTarget.style.opacity = '1'}
            >
              Show more ↓
            </button>
          )}
          {expanded && (
            <button
              onClick={(e) => { e.preventDefault(); setExpanded(false); }}
              style={{
                fontSize: 11, fontWeight: 600, color: 'var(--text-muted)',
                background: 'none', border: 'none', cursor: 'pointer',
                padding: '4px 0 0', display: 'block',
                transition: 'opacity 150ms',
              }}
            >
              Show less ↑
            </button>
          )}
        </div>
      )}

      {/* ── Keyword chips ── */}
      {article.keywords && article.keywords.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 10 }}>
          {article.keywords.slice(0, 4).map(kw => (
            <span key={kw} style={{
              padding: '1px 7px', borderRadius: 99,
              fontSize: 9.5, fontWeight: 500, letterSpacing: '0.02em',
              color: 'var(--text-muted)',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-light)',
              fontFamily: 'Geist Mono, monospace',
            }}>
              {kw}
            </span>
          ))}
        </div>
      )}

      {/* ── Meta row ── */}
      <div className="article-meta" style={{ marginTop: 'auto' }}>
        <CategoryBadge
          label={isReddit ? 'Reddit' : isWiki ? 'Wikipedia' : 'News'}
          variant={isReddit ? 'orange' : isWiki ? 'slate' : 'red'}
          size="sm"
        />
        <CategoryBadge label={article.topic} showIcon size="sm" />
        <span className="article-meta-item">
          <Clock size={10} />
          {formatDate(article.published_at)}
        </span>
        <span className="article-meta-item">
          <MapPin size={10} />
          {sourceLabel(article.source)}
        </span>
        {author && (
          <span className="article-meta-item">
            <User size={10} />
            <span style={{ maxWidth: 80, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {author}
            </span>
          </span>
        )}
      </div>

      {/* ── Footer link ── */}
      <div style={{
        marginTop: 14,
        paddingTop: 12,
        borderTop: '1px solid var(--border-light)',
        display: 'flex',
        justifyContent: 'flex-end',
      }}>
        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-outline"
          style={{ fontSize: 11.5, padding: '5px 12px', gap: 5 }}
          onClick={e => e.stopPropagation()}
        >
          {sourceLabel(article.source)}
          <ExternalLink size={11} />
        </a>
      </div>
    </article>
  );
}
