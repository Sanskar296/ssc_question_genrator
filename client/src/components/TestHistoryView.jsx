import React, { useState, useEffect } from 'react';
import { History, Award, ChevronDown, ChevronUp, Check, X } from 'lucide-react';
import { api } from '../api';

export default function TestHistoryView({ onNavigate }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      const res = await api.getDailyTestHistory();
      setHistory(res.attempts || []);
    } catch (err) {
      console.error('Failed to load history:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="card" style={{ padding: '3rem', textAlign: 'center' }}>
        <div className="spinner" style={{ marginBottom: '12px' }}></div>
        <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Loading test history...</div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <History size={18} style={{ color: 'var(--primary-blue)' }} /> Daily Test Attempt History
          </h2>
          <p style={{ margin: '4px 0 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            All your submitted daily challenges, accuracy percentages, solutions, and point rewards stored in MongoDB.
          </p>
        </div>
        <span className="badge badge-outline" style={{ fontSize: '0.72rem' }}>
          {history.length} Completed Tests
        </span>
      </div>

      {history.length === 0 ? (
        <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          <p style={{ fontSize: '0.9rem', marginBottom: '8px' }}>No past test attempts found.</p>
          <p style={{ fontSize: '0.78rem', marginBottom: '14px' }}>Complete today's Daily Test to start recording history.</p>
          {onNavigate && (
            <button onClick={() => onNavigate('daily-test')} className="btn btn-primary btn-sm">
              Go to Daily Test
            </button>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {history.map((item, idx) => {
            const itemId = item._id || idx;
            const isExpanded = expandedId === itemId;
            const evalItems = item.evaluation || [];

            return (
              <div key={itemId} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'var(--primary-blue-light)', color: 'var(--primary-blue)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Award size={18} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>Daily Challenge – {item.test_date}</div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {item.total_questions} Questions • {item.correct_answers} Correct • {item.skipped_answers} Skipped • Duration: {Math.max(1, Math.round((item.duration_seconds || 0) / 60))}m
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--primary-blue)' }} className="mono">{item.accuracy_pct}%</div>
                      <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Accuracy</div>
                    </div>

                    <div className="badge badge-active" style={{ fontSize: '0.72rem', padding: '5px 10px' }}>
                      +{item.points_earned} pts
                    </div>

                    {evalItems.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : itemId)}
                        className="btn btn-outline btn-sm"
                      >
                        <span>{isExpanded ? 'Hide Review' : 'Review Answers'}</span>
                        {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </button>
                    )}
                  </div>
                </div>

                {/* Expandable Detailed Solutions Review */}
                {isExpanded && evalItems.length > 0 && (
                  <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {evalItems.map((qItem, qIdx) => (
                      <div key={qItem.id || qIdx} style={{ padding: '12px', background: 'var(--bg-subtle)', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' }}>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            <span className="badge badge-active" style={{ fontSize: '0.65rem' }}>Q{qIdx + 1}</span>
                            <span className="badge badge-outline" style={{ fontSize: '0.65rem' }}>{qItem.section}</span>
                          </div>
                          {qItem.is_correct ? (
                            <span className="badge badge-success"><Check size={11} /> Correct</span>
                          ) : qItem.is_skipped ? (
                            <span className="badge badge-outline">Skipped</span>
                          ) : (
                            <span className="badge badge-warning"><X size={11} /> Incorrect</span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.86rem', fontWeight: 600, marginBottom: '6px', color: 'var(--text-main)' }}>
                          {qItem.question}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                          {qItem.user_selected && (
                            <div>Your Answer: <strong style={{ color: qItem.is_correct ? 'var(--accent-green)' : 'var(--accent-red)' }}>{qItem.user_selected}</strong></div>
                          )}
                          <div>Official Answer: <strong style={{ color: 'var(--text-main)' }}>{qItem.correct_answer}</strong></div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
