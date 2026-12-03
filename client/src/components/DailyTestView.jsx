import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Clock,
  ChevronLeft,
  ChevronRight,
  Flag,
  Send,
  Trophy,
  Check,
  X,
  Zap,
  Grid,
  ArrowLeft
} from 'lucide-react';
import { api } from '../api';

const TEST_DURATION_SECONDS = 1800; // 30 minutes
const SECTIONS = ['All', 'English', 'General Awareness', 'Lucent Generator'];

export default function DailyTestView({
  onTestCompleted,
  onTestSubmitted,
  onBackToDashboard,
  onNavigateDashboard
}) {
  const [testData, setTestData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeSection, setActiveSection] = useState('All');
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [flaggedIds, setFlaggedIds] = useState(new Set());
  const [timeLeft, setTimeLeft] = useState(TEST_DURATION_SECONDS);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [showMobilePalette, setShowMobilePalette] = useState(false);
  const [timedOut, setTimedOut] = useState(false);

  // Refs to avoid stale closures inside interval/auto-submit
  const answersRef = useRef(answers);
  const testDataRef = useRef(testData);
  const timeLeftRef = useRef(timeLeft);
  const isSubmittingRef = useRef(isSubmitting);

  useEffect(() => { answersRef.current = answers; }, [answers]);
  useEffect(() => { testDataRef.current = testData; }, [testData]);
  useEffect(() => { timeLeftRef.current = timeLeft; }, [timeLeft]);
  useEffect(() => { isSubmittingRef.current = isSubmitting; }, [isSubmitting]);

  const draftKey = testData?._id ? `daily_test_draft_${testData._id}` : null;

  // Save in-progress draft answers & flagged markers locally
  useEffect(() => {
    if (draftKey && !result && testData?.status !== 'completed') {
      try {
        localStorage.setItem(draftKey, JSON.stringify({
          answers,
          flagged: Array.from(flaggedIds)
        }));
      } catch (e) {
        // Ignore storage quota errors
      }
    }
  }, [answers, flaggedIds, draftKey, result, testData?.status]);

  useEffect(() => {
    loadTodayTest();
  }, []);

  // Stable 1-second timer interval (does not recreate every second)
  useEffect(() => {
    if (result || !testData || testData.status === 'completed') return;

    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          setTimedOut(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [result, testData]);

  const submitTestInternal = useCallback(async (forceAutoSubmit = false) => {
    const activeTest = testDataRef.current;
    const currentAnswers = answersRef.current;
    if (!activeTest || isSubmittingRef.current) return;

    if (!forceAutoSubmit) {
      const unansweredCount = (activeTest.questions || []).length - Object.keys(currentAnswers).length;
      if (unansweredCount > 0) {
        const confirmSubmit = window.confirm(
          `You have ${unansweredCount} unanswered question(s). Are you sure you want to finalize and submit?`
        );
        if (!confirmSubmit) return;
      }
    }

    setIsSubmitting(true);
    try {
      const durationSeconds = Math.max(0, TEST_DURATION_SECONDS - timeLeftRef.current);
      const res = await api.submitDailyTest(activeTest._id, currentAnswers, durationSeconds);
      if (activeTest._id) {
        localStorage.removeItem(`daily_test_draft_${activeTest._id}`);
      }
      setResult(res);
      if (onTestSubmitted) onTestSubmitted(res);
      if (onTestCompleted) onTestCompleted(res);
    } catch (err) {
      setError(err.message || 'Error submitting daily test');
    } finally {
      setIsSubmitting(false);
    }
  }, [onTestCompleted, onTestSubmitted]);

  // Trigger clean auto-submit when timer expires
  useEffect(() => {
    if (timedOut && !result && testData && testData.status !== 'completed') {
      submitTestInternal(true);
    }
  }, [timedOut, result, testData, submitTestInternal]);

  const loadTodayTest = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getTodayDailyTest();
      setTestData(data);

      if (data.status === 'completed') {
        const history = await api.getDailyTestHistory();
        const existingAttempt = (history.attempts || []).find(a => a.daily_test_id === data._id);
        if (existingAttempt) {
          setResult(existingAttempt);
        }
      } else {
        // Restore local draft if any
        try {
          const rawDraft = localStorage.getItem(`daily_test_draft_${data._id}`);
          if (rawDraft) {
            const parsed = JSON.parse(rawDraft);
            if (parsed.answers) setAnswers(parsed.answers);
            if (Array.isArray(parsed.flagged)) setFlaggedIds(new Set(parsed.flagged));
          }
        } catch (e) {
          // Ignore malformed draft
        }

        // Calculate remaining time if already started earlier
        if (data.status === 'in_progress' && data.started_at) {
          const startedMs = new Date(data.started_at).getTime();
          if (!Number.isNaN(startedMs)) {
            const elapsedSec = Math.floor((Date.now() - startedMs) / 1000);
            const remaining = Math.max(5, TEST_DURATION_SECONDS - elapsedSec);
            setTimeLeft(remaining);
          }
        } else if (data.status === 'available') {
          await api.startDailyTest();
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to load today\'s daily test.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOption = (qid, optionText) => {
    if (result || !qid) return;
    setAnswers(prev => ({ ...prev, [qid]: optionText }));
  };

  const handleClearChoice = (qid) => {
    if (result || !qid) return;
    setAnswers(prev => {
      const next = { ...prev };
      delete next[qid];
      return next;
    });
  };

  const toggleFlag = (qid) => {
    if (!qid) return;
    setFlaggedIds(prev => {
      const next = new Set(prev);
      if (next.has(qid)) next.delete(qid);
      else next.add(qid);
      return next;
    });
  };

  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${rem.toString().padStart(2, '0')}`;
  };

  const handleBack = () => {
    if (onBackToDashboard) onBackToDashboard();
    else if (onNavigateDashboard) onNavigateDashboard();
  };

  if (loading) {
    return (
      <div className="card" style={{ padding: '3.5rem', textAlign: 'center' }}>
        <div className="spinner" style={{ marginBottom: '14px' }}></div>
        <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Preparing today's structured 30-question test...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card" style={{ padding: '2rem', textAlign: 'center' }}>
        <div className="error-banner" style={{ marginBottom: '1rem', display: 'inline-block' }}>{error}</div>
        <div>
          <button onClick={loadTodayTest} className="btn btn-primary btn-sm">Try Again</button>
        </div>
      </div>
    );
  }

  const questions = testData?.questions || [];
  const currentQ = questions[currentQIndex] || questions[0];

  // If Test Completed, Show Results View
  if (result) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {/* Dialogue Banner */}
        <div className="card" style={{ padding: '1.5rem', border: '2px solid var(--primary-blue-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--primary-blue)', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Trophy size={20} />
              </div>
              <div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>Daily Challenge Completed</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Test Date: {result.test_date}</div>
              </div>
            </div>

            {(onBackToDashboard || onNavigateDashboard) && (
              <button onClick={handleBack} className="btn btn-secondary btn-sm">
                <ArrowLeft size={14} />
                <span>Back to Dashboard</span>
              </button>
            )}
          </div>

          <p style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--text-main)', lineHeight: 1.6, padding: '12px 14px', background: 'var(--bg-subtle)', borderRadius: '8px', borderLeft: '4px solid var(--primary-blue)' }}>
            "{result.dialogue}"
          </p>

          <div style={{ display: 'flex', gap: '10px', marginTop: '14px', flexWrap: 'wrap' }}>
            <div className="badge badge-active" style={{ fontSize: '0.75rem', padding: '6px 12px' }}>
              <Zap size={13} style={{ marginRight: 4 }} /> +{result.points_earned} Total Points Added
            </div>
            {result.bonus_reasons && result.bonus_reasons.map((b, i) => (
              <span key={i} className="badge badge-success" style={{ fontSize: '0.75rem', padding: '6px 12px' }}>
                ★ {b}
              </span>
            ))}
          </div>
        </div>

        {/* Score & Accuracy Breakdown */}
        <div className="metrics-grid">
          <div className="card" style={{ padding: '1.25rem', textAlign: 'center' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Accuracy</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, marginTop: 4, color: 'var(--primary-blue)' }} className="mono">{result.accuracy_pct}%</div>
          </div>
          <div className="card" style={{ padding: '1.25rem', textAlign: 'center' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Correct Answers</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, marginTop: 4, color: 'var(--accent-green)' }} className="mono">{result.correct_answers} / {result.total_questions}</div>
          </div>
          <div className="card" style={{ padding: '1.25rem', textAlign: 'center' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Incorrect</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, marginTop: 4, color: 'var(--accent-red)' }} className="mono">{result.incorrect_answers}</div>
          </div>
          <div className="card" style={{ padding: '1.25rem', textAlign: 'center' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Skipped</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, marginTop: 4 }} className="mono">{result.skipped_answers}</div>
          </div>
        </div>

        {/* Section-wise breakdown */}
        <div className="card" style={{ padding: '1.25rem' }}>
          <h3 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '10px' }}>Section Breakdown</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '10px' }}>
            {Object.entries(result.section_breakdown || {}).map(([secName, secStats]) => (
              <div key={secName} style={{ padding: '12px', background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', borderRadius: '8px' }}>
                <div style={{ fontWeight: 700, fontSize: '0.85rem', marginBottom: '6px' }}>{secName}</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                  <span>Correct: <strong style={{ color: 'var(--accent-green)' }}>{secStats.correct}</strong></span>
                  <span>Incorrect: <strong style={{ color: 'var(--accent-red)' }}>{secStats.incorrect}</strong></span>
                  <span>Skipped: <strong>{secStats.skipped}</strong></span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Detailed Solutions Review */}
        <div className="card" style={{ padding: '1.5rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '1rem' }}>Answer Explanations &amp; Solutions</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {(result.evaluation || []).map((item, idx) => (
              <div key={item.id || idx} className="question-card" style={{ marginBottom: 0 }}>
                <div className="question-header">
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className="badge badge-active" style={{ fontSize: '0.68rem' }}>Q{idx + 1}</span>
                    <span className="badge badge-outline" style={{ fontSize: '0.68rem' }}>{item.section}</span>
                    <span className="badge badge-outline" style={{ fontSize: '0.68rem' }}>{item.topic}</span>
                  </div>
                  <div>
                    {item.is_correct ? (
                      <span className="badge badge-success">
                        <Check size={12} /> Correct
                      </span>
                    ) : item.is_skipped ? (
                      <span className="badge badge-outline">Skipped</span>
                    ) : (
                      <span className="badge badge-warning">
                        <X size={12} /> Incorrect
                      </span>
                    )}
                  </div>
                </div>

                <div className="question-title">{item.question}</div>

                <div className="options-list">
                  {(item.options || []).map((opt, oIdx) => {
                    const isUserPick = item.user_selected === opt;
                    const isCorrectAnswer = opt.trim().toLowerCase() === (item.correct_answer || '').trim().toLowerCase();

                    let btnClass = 'option-button';
                    if (isCorrectAnswer) btnClass += ' correct';
                    else if (isUserPick && !item.is_correct) btnClass += ' incorrect';

                    return (
                      <div key={oIdx} className={btnClass} style={{ cursor: 'default' }}>
                        <span className="option-letter">{String.fromCharCode(65 + oIdx)}</span>
                        <span style={{ flex: 1 }}>{opt}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="explanation-box">
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-main)', fontWeight: 700 }}>
                    Official Answer: {item.correct_answer}
                  </div>
                  {item.explanation && (
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                      {item.explanation}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const handleJumpSection = (sec) => {
    setActiveSection(sec);
    if (sec !== 'All') {
      const firstMatchIdx = questions.findIndex(q => q.section === sec);
      if (firstMatchIdx !== -1) setCurrentQIndex(firstMatchIdx);
    }
  };

  // Active Test Runner Interface
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Test Header Bar */}
      <div className="card" style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <div style={{ fontSize: '1rem', fontWeight: 800 }}>SSC CHSL Daily Challenge ({questions.length} Qs)</div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            Date: <strong>{testData?.test_date}</strong> • 10 English + 10 GA + 10 Lucent
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          {/* Countdown Clock */}
          <div className="badge badge-outline" style={{ padding: '6px 12px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Clock size={14} style={{ color: timeLeft < 300 ? 'var(--accent-red)' : 'var(--primary-blue)' }} />
            <span className="mono" style={{ fontWeight: 800, color: timeLeft < 300 ? 'var(--accent-red)' : 'var(--text-main)' }}>
              {formatTime(timeLeft)}
            </span>
          </div>

          <button
            onClick={() => submitTestInternal(false)}
            disabled={isSubmitting}
            className="btn btn-primary btn-sm"
            style={{ padding: '7px 16px', fontSize: '0.8rem' }}
          >
            <Send size={13} />
            <span>{isSubmitting ? 'Evaluating...' : 'Submit Test'}</span>
          </button>
        </div>
      </div>

      {/* Section Quick Filter Bar */}
      <div className="tab-group" style={{ overflowX: 'auto' }}>
        {SECTIONS.map(sec => (
          <button
            key={sec}
            type="button"
            onClick={() => handleJumpSection(sec)}
            className={`tab-btn ${activeSection === sec ? 'active' : ''}`}
          >
            {sec === 'Lucent Generator' ? 'Lucent GK' : sec}
          </button>
        ))}
      </div>

      {/* Main Runner Layout: Question Area + Question Palette */}
      <div className="daily-test-runner-grid">
        {/* Left: Active Question */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', minWidth: 0 }}>
          <div className="question-card" style={{ minHeight: '340px', display: 'flex', flexDirection: 'column', marginBottom: 0 }}>
            <div className="question-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span className="badge badge-active" style={{ fontSize: '0.72rem' }}>
                  Question {currentQIndex + 1} of {questions.length}
                </span>
                <span className="badge badge-outline" style={{ fontSize: '0.68rem' }}>
                  {currentQ?.section}
                </span>
                <span className="badge badge-outline" style={{ fontSize: '0.68rem' }}>
                  {currentQ?.topic}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setShowMobilePalette(prev => !prev)}
                  className="btn btn-outline btn-sm mobile-palette-toggle"
                  title="View Question Grid"
                >
                  <Grid size={13} />
                  <span>{showMobilePalette ? 'Close' : 'Palette'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleFlag(currentQ?.id)}
                  className={`btn btn-sm ${flaggedIds.has(currentQ?.id) ? 'btn-primary' : 'btn-outline'}`}
                  style={{ fontSize: '0.72rem', padding: '4px 10px' }}
                  title="Mark for Review"
                >
                  <Flag size={12} />
                  <span>{flaggedIds.has(currentQ?.id) ? 'Flagged' : 'Mark Review'}</span>
                </button>
              </div>
            </div>

            {/* Question Stem */}
            <div className="question-title" style={{ fontSize: '1rem', marginTop: '6px' }}>
              {currentQ?.question}
            </div>

            {/* 4 Choices */}
            <div className="options-list" style={{ marginTop: 'auto' }}>
              {(currentQ?.options || []).map((opt, idx) => {
                const isSelected = answers[currentQ?.id] === opt;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectOption(currentQ?.id, opt)}
                    className={`option-button ${isSelected ? 'selected' : ''}`}
                  >
                    <span className="option-letter">{String.fromCharCode(65 + idx)}</span>
                    <span style={{ flex: 1 }}>{opt}</span>
                  </button>
                );
              })}
            </div>

            {answers[currentQ?.id] && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px' }}>
                <button
                  type="button"
                  onClick={() => handleClearChoice(currentQ?.id)}
                  className="btn btn-outline btn-sm"
                  style={{ fontSize: '0.72rem', padding: '3px 10px' }}
                >
                  Clear Response
                </button>
              </div>
            )}
          </div>

          {/* Navigation Controls */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              disabled={currentQIndex === 0}
              onClick={() => setCurrentQIndex(prev => Math.max(0, prev - 1))}
              className="btn btn-secondary btn-sm"
            >
              <ChevronLeft size={14} />
              <span>Previous</span>
            </button>

            <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              {Object.keys(answers).length} / {questions.length} Answered
            </span>

            <button
              type="button"
              disabled={currentQIndex === questions.length - 1}
              onClick={() => setCurrentQIndex(prev => Math.min(questions.length - 1, prev + 1))}
              className="btn btn-primary btn-sm"
            >
              <span>Next</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>

        {/* Right: Question Number Palette */}
        <div className={`card test-palette-panel ${showMobilePalette ? 'mobile-visible' : ''}`}>
          <div style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Question Palette</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span className="badge badge-outline" style={{ fontSize: '0.62rem' }}>{questions.length} Qs</span>
              {showMobilePalette && (
                <button
                  type="button"
                  onClick={() => setShowMobilePalette(false)}
                  className="sidebar-collapse-btn mobile-palette-close"
                  aria-label="Close Palette"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Palette Legend */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: '12px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: '#2563eb' }}></span>
              <span>Answered</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)' }}></span>
              <span>Unanswered</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '2px', border: '2px solid #2563eb' }}></span>
              <span>Current</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: '#f59e0b' }}></span>
              <span>Flagged</span>
            </div>
          </div>

          {/* 30 Number Buttons */}
          <div className="question-palette-grid">
            {questions.map((q, idx) => {
              if (activeSection !== 'All' && q.section !== activeSection) return null;

              const isAnswered = !!answers[q.id];
              const isCurrent = idx === currentQIndex;
              const isFlagged = flaggedIds.has(q.id);

              let paletteClass = 'palette-btn';
              if (isAnswered) paletteClass += ' answered';
              if (isCurrent) paletteClass += ' current';
              if (isFlagged) paletteClass += ' flagged';

              return (
                <button
                  key={q.id || idx}
                  type="button"
                  onClick={() => {
                    setCurrentQIndex(idx);
                    setShowMobilePalette(false);
                  }}
                  className={`${paletteClass} mono`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
