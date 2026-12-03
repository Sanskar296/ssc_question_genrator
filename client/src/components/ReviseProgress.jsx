import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { RefreshCw, CheckCircle2, XCircle, RotateCcw, Calendar, Repeat, Trash2, Award } from 'lucide-react';

function normalizeOptText(val) {
  return String(val || '')
    .split('\n')[0]
    .trim()
    .replace(/^(?:\(?\s*[1-4a-dA-D]\s*[.)]|\b[1-4a-dA-D]\.\s*)\s*/, '')
    .trim()
    .toLowerCase();
}

export default function ReviseProgress({ onAttemptRecorded }) {
  const [attemptedList, setAttemptedList] = useState([]);
  const [filterStatus, setFilterStatus] = useState('all'); // 'all' | 'incorrect' | 'correct'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [submittingId, setSubmittingId] = useState(null);

  useEffect(() => {
    loadAttempted();
  }, [filterStatus]);

  const loadAttempted = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getAttemptedQuestions(filterStatus);
      const list = data.questions || data.attempted_questions || [];
      setAttemptedList(list);
    } catch (err) {
      console.error('Failed to load attempted questions:', err);
      setError(err.message || 'Failed to load attempted questions.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOption = (qId, optValue) => {
    setSelectedAnswers(prev => ({ ...prev, [qId]: optValue }));
  };

  const handleReattempt = async (item) => {
    const qId = item.question_id;
    const selectedOpt = selectedAnswers[qId];
    if (!selectedOpt) return;

    const cleanSel = normalizeOptText(selectedOpt);
    const cleanCor = normalizeOptText(item.correct_option);
    const computedCorrect = cleanCor ? cleanSel === cleanCor : undefined;

    setSubmittingId(qId);
    try {
      const res = await api.recordAttempt({
        question_id: qId,
        question_type: item.question_type || 'pyq',
        subject: item.subject || 'General Awareness',
        topic: item.topic || 'General Awareness',
        user_selected_option: selectedOpt,
        correct_option: item.correct_option,
        is_correct: computedCorrect,
        question_text: item.question_text,
        options: Array.isArray(item.options) ? item.options : Object.values(item.options || {}),
        exam_date: item.exam_date,
        repetition_count: item.repetition_count || 1
      });

      setAttemptedList(prev =>
        prev.map(q => {
          if (q.question_id === qId) {
            return {
              ...q,
              attempt_count: (q.attempt_count || 1) + 1,
              is_correct: res.is_correct,
              user_selected_option: selectedOpt,
              correct_option: res.correct_option || q.correct_option,
              has_reevaluated: true
            };
          }
          return q;
        })
      );

      if (onAttemptRecorded) {
        onAttemptRecorded();
      }
    } catch (err) {
      console.error('Failed to submit reattempt:', err);
      setError(err.message || 'Could not submit reattempt.');
    } finally {
      setSubmittingId(null);
    }
  };

  const handleClear = async (qId) => {
    try {
      await api.clearAttemptedQuestion(qId);
      setAttemptedList(prev => prev.filter(q => q.question_id !== qId));
    } catch (err) {
      console.error('Failed to clear question:', err);
    }
  };

  const correctCount = attemptedList.filter(q => q.is_correct).length;
  const incorrectCount = attemptedList.length - correctCount;
  const accuracyPct = attemptedList.length > 0 ? Math.round((correctCount / attemptedList.length) * 100) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header & Stats Banner */}
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <RotateCcw size={18} style={{ color: 'var(--primary-blue)' }} /> My Results &amp; Revision Bank
          </h2>
          <p style={{ margin: '4px 0 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            All your attempted PYQs and Lucent questions are saved here. Re-attempt weak areas to boost accuracy.
          </p>
        </div>

        {/* Quick summary stats */}
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="badge badge-outline" style={{ padding: '6px 10px', fontSize: '0.72rem' }}>
            Total: <strong style={{ marginLeft: 4 }}>{attemptedList.length}</strong>
          </div>
          <div className="badge badge-success" style={{ padding: '6px 10px', fontSize: '0.72rem' }}>
            Correct: <strong style={{ marginLeft: 4 }}>{correctCount}</strong>
          </div>
          <div className="badge badge-warning" style={{ padding: '6px 10px', fontSize: '0.72rem' }}>
            Incorrect: <strong style={{ marginLeft: 4 }}>{incorrectCount}</strong>
          </div>
          <div className="badge badge-active" style={{ padding: '6px 10px', fontSize: '0.72rem', fontWeight: 700 }}>
            <Award size={12} style={{ marginRight: 4 }} /> {accuracyPct}% Accuracy
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div className="tab-group">
          <button
            onClick={() => setFilterStatus('all')}
            className={`tab-btn ${filterStatus === 'all' ? 'active' : ''}`}
          >
            All Attempted
          </button>
          <button
            onClick={() => setFilterStatus('incorrect')}
            className={`tab-btn ${filterStatus === 'incorrect' ? 'active' : ''}`}
          >
            Needs Revision (Incorrect)
          </button>
          <button
            onClick={() => setFilterStatus('correct')}
            className={`tab-btn ${filterStatus === 'correct' ? 'active' : ''}`}
          >
            Mastered (Correct)
          </button>
        </div>

        <button
          onClick={loadAttempted}
          className="btn btn-outline btn-sm"
        >
          <RefreshCw size={13} className={loading ? 'spin' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {/* Questions List */}
      {loading ? (
        <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          <div className="spinner" style={{ marginBottom: '12px' }}></div>
          <div>Loading your attempted questions...</div>
        </div>
      ) : attemptedList.length === 0 ? (
        <div className="card" style={{ padding: '3rem', textAlign: 'center' }}>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', margin: '0 0 12px 0' }}>
            {filterStatus === 'incorrect'
              ? 'No incorrect questions to revise! Great job!'
              : 'No attempted questions found in this view yet.'}
          </p>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>
            Practice in <strong>General Awareness</strong> or <strong>English Language</strong> PYQs, and answered questions will appear here automatically.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {attemptedList.map((item, idx) => {
            const qId = item.question_id;
            const currentSelected = selectedAnswers[qId] ?? item.user_selected_option ?? item.last_chosen_option;
            const isSubmitting = submittingId === qId;

            // Support both List<string> and Dict options safely
            const optionEntries = Array.isArray(item.options)
              ? item.options.map((text, oIdx) => [String.fromCharCode(65 + oIdx), text])
              : Object.entries(item.options || {});

            return (
              <div
                key={qId || idx}
                className="card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem',
                  borderLeft: item.is_correct ? '4px solid var(--accent-green)' : '4px solid var(--accent-amber)'
                }}
              >
                {/* Header row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span className="badge badge-active" style={{ fontSize: '0.7rem' }}>
                      {item.subject || 'General Awareness'}
                    </span>
                    <span className="badge badge-outline" style={{ fontSize: '0.7rem' }}>
                      {item.topic || 'General'}
                    </span>

                    {item.exam_date && (
                      <span className="badge badge-outline" style={{ fontSize: '0.68rem' }}>
                        <Calendar size={10} /> {item.exam_date}
                      </span>
                    )}

                    {item.repetition_count > 1 && (
                      <span className="badge badge-outline" style={{ fontSize: '0.68rem' }}>
                        <Repeat size={10} /> Repeated {item.repetition_count}x
                      </span>
                    )}

                    <span className="badge badge-outline" style={{ fontSize: '0.65rem' }}>
                      Attempts: {item.attempt_count || 1}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {item.is_correct ? (
                      <span className="badge badge-success">
                        <CheckCircle2 size={12} /> Correct
                      </span>
                    ) : (
                      <span className="badge badge-warning">
                        <XCircle size={12} /> Needs Practice
                      </span>
                    )}

                    <button
                      onClick={() => handleClear(qId)}
                      title="Remove from revision list"
                      className="btn btn-outline btn-sm"
                      style={{ padding: '4px 8px' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {/* Question sentence */}
                <div style={{ fontSize: '0.95rem', fontWeight: 600, lineHeight: 1.5, color: 'var(--text-main)' }}>
                  {item.question_text || `Question ID: ${qId}`}
                </div>

                {/* Options Grid */}
                {optionEntries.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '8px' }}>
                    {optionEntries.map(([optLetter, optText]) => {
                      const isSelected = currentSelected === optText || currentSelected === optLetter;
                      const cleanOpt = normalizeOptText(optText);
                      const cleanCorrect = normalizeOptText(item.correct_option);
                      const isCorrectOpt = item.has_reevaluated && cleanCorrect && cleanOpt === cleanCorrect;
                      const isWrongOpt = item.has_reevaluated && isSelected && !item.is_correct;

                      let btnClass = 'option-button';
                      if (isCorrectOpt) btnClass += ' correct';
                      else if (isWrongOpt) btnClass += ' incorrect';
                      else if (isSelected) btnClass += ' selected';

                      return (
                        <button
                          key={optLetter}
                          type="button"
                          onClick={() => handleSelectOption(qId, optText)}
                          className={btnClass}
                        >
                          <span className="option-letter">{optLetter}</span>
                          <span style={{ flex: 1 }}>{optText}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Reattempt Action Bar */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginTop: '4px' }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {item.has_reevaluated ? (
                      <span style={{ color: item.is_correct ? 'var(--accent-green)' : 'var(--accent-red)', fontWeight: 700 }}>
                        {item.is_correct
                          ? '✓ Reattempt Correct!'
                          : `✗ Still Incorrect. Official Answer: ${item.correct_option}`}
                      </span>
                    ) : (
                      item.correct_option && item.correct_option !== 'N/A' && (
                        <span>Saved Answer Key: <strong>{item.correct_option}</strong></span>
                      )
                    )}
                  </div>

                  {optionEntries.length > 0 && (
                    <button
                      onClick={() => handleReattempt(item)}
                      disabled={isSubmitting || !selectedAnswers[qId]}
                      className="btn btn-primary btn-sm"
                    >
                      <RotateCcw size={12} className={isSubmitting ? 'spin' : ''} />
                      <span>{isSubmitting ? 'Checking...' : 'Submit Reattempt'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
