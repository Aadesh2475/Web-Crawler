'use client';

import { useState, useEffect, useRef } from 'react';
import {
  UploadCloud,
  FileText,
  Send,
  Loader2,
  Sparkles,
  Clock,
  Database,
  FileCheck,
  AlertCircle,
  Download,
  Copy,
  Check,
  BookOpen,
} from 'lucide-react';
import { api } from '@/lib/api';

interface Dossier {
  id?: string;
  filename: string;
  chunks: number;
  uploaded_at: string;
}

const MAX_FILE_SIZE = 15 * 1024 * 1024;

export default function DossierCanvas() {
  const [dossiers, setDossiers] = useState<Dossier[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [draggingFile, setDraggingFile] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Chat/Query state
  const [question, setQuestion] = useState('');
  const [querying, setQuerying] = useState(false);
  const [conversation, setConversation] = useState<Array<{
    type: 'user' | 'assistant';
    text: string;
    sources?: Array<{ title: string; source: string; similarity: number; url: string }>;
  }>>([]);

  const [copyingIndex, setCopyingIndex] = useState<number | null>(null);

  // Suggested Prompts
  const suggestions = [
    {
      label: 'Identify Strategic Anomaly Signals',
      prompt: 'Based on the uploaded dossier, identify any anomalies, risk outliers, or subtle warning signals that could impact operational or financial stability.'
    },
    {
      label: 'Construct Meticulous Risk Matrix',
      prompt: 'Synthesize a high-precision risk matrix of all threats, key entity owners, probability estimates, and target mitigation strategies mapped out in the dossier.'
    },
    {
      label: 'Entity Network Synthesis',
      prompt: 'Extract all people, corporations, or geographical hubs mentioned in this document and construct a detailed summary of their core relationships and influence.'
    }
  ];

  const fetchDossiers = async () => {
    setLoadingList(true);
    try {
      const res = await api.dossiers();
      setDossiers(res.dossiers || []);
      setListError(null);
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Failed to load indexed documents.');
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    fetchDossiers();
  }, []);

  const handleFileUpload = async (file?: File) => {
    if (!file) return;

    setUploadError(null);
    setUploadSuccess(null);
    if (!file.name.toLowerCase().endsWith('.pdf') && !file.name.toLowerCase().endsWith('.txt')) {
      setUploadError('Choose a PDF or TXT document.');
      return;
    }
    if (file.size === 0) {
      setUploadError('The selected file is empty.');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setUploadError('The selected file is larger than 15 MB.');
      return;
    }

    setUploading(true);

    try {
      await api.dossiersUpload(file);
      setUploadSuccess(`"${file.name}" was uploaded and indexed.`);
      await fetchDossiers();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to parse and index the document.');
    } finally {
      setUploading(false);
    }
  };

  const handleQuery = async (queryText?: string) => {
    const q = queryText || question;
    if (!q || !q.trim() || querying) return;

    setQuerying(true);
    setQuestion('');

    // Append user query to thread
    setConversation(prev => [...prev, { type: 'user', text: q }]);

    try {
      const res = await api.dossiersQuery(q);
      setConversation(prev => [...prev, {
        type: 'assistant',
        text: res.answer,
        sources: res.sources
      }]);
    } catch (err) {
      setConversation(prev => [...prev, {
        type: 'assistant',
        text: `Error: Failed to query intelligence engine (${err instanceof Error ? err.message : 'Connection lost'}).`
      }]);
    } finally {
      setQuerying(false);
    }
  };

  const handleCopyToClipboard = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopyingIndex(index);
    setTimeout(() => setCopyingIndex(null), 1500);
  };

  const handleDownloadBriefing = (text: string) => {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `briefing_synthesis_${new Date().toISOString().slice(0,10)}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, height: 'calc(100vh - 100px)' }}>

      {/* ── Page Header ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, paddingBottom: 20, borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
        <div style={{
          width: 38, height: 38, borderRadius: 10,
          background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
          <Database size={18} color="var(--accent)" strokeWidth={2} />
        </div>
        <div>
          <h1 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: 'var(--text-primary)', letterSpacing: '-0.03em' }}>
            Dossier Canvas
          </h1>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '2px 0 0', letterSpacing: '-0.01em' }}>
            Upload private documents and interrogate them with AI-powered RAG synthesis
          </p>
        </div>
      </div>

      {/* ── Main Split ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: 20, flex: 1, minHeight: 0 }}>
      {/* ── Left Sidebar: Indexer & Documents ── */}
      <div style={{
        background: 'var(--bg-secondary)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-lg)',
        padding: 20,
        display: 'flex',
        flexDirection: 'column',
        gap: 20,
        overflowY: 'auto'
      }}>
        <div>
          <p style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.07em', fontFamily: 'Geist Mono, monospace' }}>
            Document Indexer
          </p>
          <p style={{ fontSize: 11, color: 'var(--text-disabled)', margin: '5px 0 0', lineHeight: 1.6 }}>
            Upload raw documents into PostgreSQL. Automatic sliding-window chunking + SentenceTransformer vector indexing.
          </p>
        </div>

        {/* Upload Zone */}
        <div style={{ position: 'relative' }}>
          <label style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: 110,
            border: `1px dashed ${draggingFile ? 'var(--accent)' : 'var(--border-strong)'}`,
            borderRadius: 'var(--radius-lg)',
            cursor: uploading ? 'not-allowed' : 'pointer',
            transition: 'border-color 200ms, background 200ms',
            background: draggingFile ? 'var(--accent-dim)' : 'var(--bg-tertiary)',
          }}
          onDragOver={e => e.preventDefault()}
          onDragEnter={e => { e.preventDefault(); setDraggingFile(true); }}
          onDragLeave={e => { e.preventDefault(); setDraggingFile(false); }}
          onDrop={e => {
            e.preventDefault();
            setDraggingFile(false);
            void handleFileUpload(e.dataTransfer.files[0]);
          }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.pdf"
              onChange={e => {
                void handleFileUpload(e.currentTarget.files?.[0]);
                e.currentTarget.value = '';
              }}
              disabled={uploading}
              aria-label="Choose a PDF or TXT document"
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: uploading ? 'not-allowed' : 'pointer' }}
            />
            {uploading ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                <Loader2 size={24} className="animate-spin" style={{ color: 'var(--accent)' }} />
                <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 500 }}>Vector Indexing...</span>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: 12, textAlign: 'center' }}>
                <UploadCloud size={28} style={{ color: 'var(--text-muted)' }} />
                <div>
                  <span style={{ fontSize: 12, fontWeight: 600, display: 'block', color: 'var(--text-primary)' }}>Click to Upload</span>
                  <span style={{ fontSize: 10, color: 'var(--text-disabled)' }}>PDF or TXT up to 15MB</span>
                </div>
              </div>
            )}
          </label>
        </div>

        {listError && (
          <div role="alert" style={{
            display: 'flex', gap: 8, padding: 10, background: 'rgba(239, 68, 68, 0.08)',
            border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: 8, color: '#f87171', fontSize: 11
          }}>
            <AlertCircle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>Could not load indexed documents: {listError}</span>
          </div>
        )}

        {/* Upload Feedback */}
        {uploadError && (
          <div style={{
            display: 'flex', gap: 8, padding: 10, background: 'rgba(239, 68, 68, 0.08)',
            border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: 8, color: '#f87171', fontSize: 11
          }}>
            <AlertCircle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{uploadError}</span>
          </div>
        )}
        {uploadSuccess && (
          <div style={{
            display: 'flex', gap: 8, padding: 10, background: 'rgba(34, 197, 94, 0.08)',
            border: '1px solid rgba(34, 197, 94, 0.2)', borderRadius: 8, color: '#4ade80', fontSize: 11
          }}>
            <FileCheck size={14} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{uploadSuccess}</span>
          </div>
        )}

        {/* Documents list */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Indexed Documents
            </span>
            <span style={{ fontSize: 10, background: 'var(--bg-tertiary)', border: '1px solid var(--border)', padding: '1px 6px', borderRadius: 10, color: 'var(--text-muted)' }}>
              {dossiers.length}
            </span>
          </div>

          {loadingList ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 20 }}>
              <Loader2 size={16} className="animate-spin" style={{ color: 'var(--text-disabled)' }} />
            </div>
          ) : listError ? null : dossiers.length === 0 ? (
            <div style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              padding: 24, border: '1px dashed var(--border)', borderRadius: 10, color: 'var(--text-disabled)',
              textAlign: 'center', gap: 8
            }}>
              <BookOpen size={18} />
              <span style={{ fontSize: 11 }}>No custom documents indexed yet.</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, overflowY: 'auto', maxHeight: '320px' }}>
              {dossiers.map((doc, idx) => (
                <div key={doc.id || `${doc.filename}-${idx}`} style={{
                  padding: '10px 12px',
                  background: 'var(--bg-tertiary)',
                  border: '1px solid var(--border-light)',
                  borderRadius: 'var(--radius)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                  transition: 'border-color var(--t), background var(--t)',
                }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                    <FileText size={14} style={{ color: 'var(--accent)', marginTop: 2, flexShrink: 0 }} />
                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', wordBreak: 'break-all', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {doc.filename}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 10, color: 'var(--text-disabled)', marginTop: 4 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Clock size={10} />
                      {doc.uploaded_at ? new Date(doc.uploaded_at).toLocaleDateString() : 'N/A'}
                    </span>
                    <span style={{ background: 'var(--accent-dim)', color: 'var(--accent)', border: '1px solid var(--accent-border)', padding: '1px 5px', borderRadius: 4, fontWeight: 700 }}>
                      {doc.chunks} Chunks
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Right Content: Intelligence Analysis Canvas ── */}
      <div style={{
        background: 'var(--bg-secondary)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-lg)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}>
        {/* Canvas Header */}
        <div style={{
          padding: '14px 20px',
          borderBottom: '1px solid var(--border)',
          background: 'var(--bg-tertiary)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={14} style={{ color: 'var(--accent)' }} />
            <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>Executive Intelligence Analysis Canvas</span>
          </div>
          <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: 0 }}>
            Synthesized via Google Gemini-2.0
          </p>
        </div>

        {/* Chat / Canvas Output Area */}
        <div style={{
          flex: 1,
          padding: 24,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 20
        }}>
          {conversation.length === 0 ? (
            <div style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              maxWidth: 600,
              margin: 'auto',
              textAlign: 'center',
              gap: 24
            }}>
              <div style={{
                width: 60, height: 60, borderRadius: '50%', background: 'var(--accent-dim)',
                display: 'flex', alignItems: 'center', justifyItems: 'center', border: '1px solid var(--accent-border)'
              }}>
                <Sparkles size={24} style={{ color: 'var(--accent)', margin: 'auto' }} />
              </div>
              <div>
                <h3 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 6px 0', color: 'var(--text-primary)' }}>
                  State of the Art Intelligence synthesis
                </h3>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0, lineHeight: 1.6 }}>
                  Select one of the analytical prompt vectors below or write a custom query to interrogate the uploaded private dossiers.
                </p>
              </div>

              {/* Suggestions */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 8, width: '100%' }}>
                {suggestions.map((s, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleQuery(s.prompt)}
                    disabled={querying}
                    style={{
                      padding: '12px 16px',
                      background: 'var(--bg-tertiary)',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius)',
                      cursor: querying ? 'not-allowed' : 'pointer',
                      textAlign: 'left',
                      transition: 'border-color 180ms var(--ease-out), transform 150ms var(--ease-out), background 180ms',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                      fontFamily: 'inherit',
                    }}
                    onMouseEnter={e => { if (!querying) { e.currentTarget.style.borderColor = 'var(--accent-border)'; e.currentTarget.style.background = 'var(--bg-elevated)'; e.currentTarget.style.transform = 'translateY(-1px)'; } }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--bg-tertiary)'; e.currentTarget.style.transform = 'none'; }}
                  >
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>{s.label}</span>
                    <span style={{ fontSize: 10.5, color: 'var(--text-disabled)', lineHeight: 1.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{s.prompt}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {conversation.map((msg, idx) => (
                <div key={idx} style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  alignSelf: msg.type === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '85%'
                }}>
                  {/* Speaker Label */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 10,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    color: 'var(--text-disabled)'
                  }}>
                    {msg.type === 'user' ? 'You' : 'Intelligence Analyst'}
                  </div>

                  {/* Bubble */}
                  <div style={{
                    padding: msg.type === 'user' ? '11px 15px' : '15px 18px',
                    borderRadius: 'var(--radius-lg)',
                    background: msg.type === 'user' ? 'var(--accent)' : 'var(--bg-tertiary)',
                    border: msg.type === 'user' ? '1px solid var(--accent)' : '1px solid var(--border)',
                    color: msg.type === 'user' ? '#ffffff' : 'var(--text-primary)',
                    fontSize: 13,
                    lineHeight: 1.65,
                    whiteSpace: 'pre-wrap'
                  }}>
                    {msg.text}

                    {/* Actions on synthesis */}
                    {msg.type === 'assistant' && (
                      <div style={{ display: 'flex', gap: 12, marginTop: 16, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                        <button
                          onClick={() => handleCopyToClipboard(msg.text, idx)}
                          style={{
                            background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 11,
                            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, padding: 0
                          }}
                        >
                          {copyingIndex === idx ? <Check size={12} style={{ color: '#4ade80' }} /> : <Copy size={12} />}
                          {copyingIndex === idx ? 'Copied' : 'Copy Analysis'}
                        </button>
                        <button
                          onClick={() => handleDownloadBriefing(msg.text)}
                          style={{
                            background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 11,
                            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, padding: 0
                          }}
                        >
                          <Download size={12} />
                          Download Report
                        </button>
                      </div>
                    )}
                  </div>

                  {/* RAG Sources list */}
                  {msg.sources && msg.sources.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-disabled)', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <BookOpen size={10} />
                        Supporting Evidence Citations ({msg.sources.length})
                      </span>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        {msg.sources.map((s, sIdx) => (
                          <div key={sIdx} style={{
                            padding: '4px 8px', background: 'var(--bg-elevated)', border: '1px solid var(--border-light)',
                            borderRadius: 6, fontSize: 10, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6
                          }}>
                            <span style={{ fontWeight: 700, color: 'var(--accent)' }}>[{sIdx + 1}]</span>
                            <span style={{ maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.source}</span>
                            <span style={{ opacity: 0.6 }}>· Sim: {(s.similarity * 100).toFixed(0)}%</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {querying && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '11px 15px',
                  background: 'var(--bg-tertiary)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)',
                  width: 'fit-content',
                  color: 'var(--text-muted)',
                  fontSize: 12
                }}>
                  <Loader2 size={14} className="animate-spin" style={{ color: 'var(--accent)' }} />
                  Synthesizing briefing report via Google Gemini...
                </div>
              )}
            </div>
          )}
        </div>

        {/* Input Bar */}
        <div style={{
          padding: '14px 18px',
          borderTop: '1px solid var(--border)',
          background: 'var(--bg-tertiary)',
          flexShrink: 0,
        }}>
          <form onSubmit={e => { e.preventDefault(); handleQuery(); }} style={{ display: 'flex', gap: 10 }}>
            <input
              type="text"
              value={question}
              onChange={e => setQuestion(e.target.value)}
              placeholder="Ask anything about the uploaded dossier data…"
              disabled={querying}
              className="search-input"
              style={{
                flex: 1,
                padding: '11px 14px',
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius)',
                color: 'var(--text-primary)',
                fontSize: 13,
                outline: 'none',
                transition: 'border-color 150ms, box-shadow 150ms',
                fontFamily: 'inherit',
              }}
              onFocus={e => { e.target.style.borderColor = 'var(--accent)'; e.target.style.boxShadow = '0 0 0 3px var(--accent-dim)'; }}
              onBlur={e => { e.target.style.borderColor = 'var(--border)'; e.target.style.boxShadow = 'none'; }}
            />
            <button
              type="submit"
              disabled={querying || !question.trim()}
              style={{
                padding: '0 18px',
                borderRadius: 10,
                background: querying || !question.trim() ? 'var(--bg-tertiary)' : 'var(--accent)',
                color: querying || !question.trim() ? 'var(--text-disabled)' : '#ffffff',
                border: 'none',
                cursor: querying || !question.trim() ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'background 150ms'
              }}
              onMouseEnter={e => { if (!querying && question.trim()) e.currentTarget.style.background = 'var(--blue)'; }}
              onMouseLeave={e => { if (!querying && question.trim()) e.currentTarget.style.background = 'var(--accent)'; }}
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      </div>
      </div>
    </div>
  );
}
