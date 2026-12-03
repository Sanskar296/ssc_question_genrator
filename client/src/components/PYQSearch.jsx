import React, { useState, useEffect } from 'react';
import { Search, Check, X, Filter, ChevronLeft, ChevronRight, Repeat, Calendar, CheckCircle2 } from 'lucide-react';
import { api } from '../api';

const GA_TOPICS = [
  "History (Ancient, Medieval, Modern India)",
  "Geography (India and World)",
  "Polity and Constitution of India",
  "Economics and Banking Awareness",
  "Science (Physics, Chemistry, Biology)",
  "Current Affairs (National and International)",
  "Awards and Honors",
  "Sports and Games",
  "Books and Authors",
  "Important Days and Events",
  "Environment and Ecology",
  "Inventions and Discoveries",
  "Cultural Heritage of India",
  "Abbreviations and Terminology"
];

const QUESTIONS_PER_PAGE = 10;

// Helper to strip any extraneous metadata like 'Question ID :' and leading prefixes
function sanitizeOption(raw) {
  if (!raw) return '';
  const firstValid = String(raw).split('\n')[0].trim();
  return firstValid.replace(/^(?:\(?\s*[1-4a-dA-D]\s*[.)]|\b[1-4a-dA-D]\.\s*)\s*/, '').trim();
}

export default function PYQSearch({ onAttemptRecorded, focusTopics = false }) {
  const [query, setQuery] = useState('');
  const [selectedTopic, setSelectedTopic] = useState(focusTopics ? GA_TOPICS[0] : '');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [visibleCount, setVisibleCount] = useState(0);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState('');
  const [userAnswers, setUserAnswers] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const [justAttemptedIds, setJustAttemptedIds] = useState(new Set());

  // Load initial PYQs cleanly on mount
  useEffect(() => {
    handleSearch('', focusTopics ? GA_TOPICS[0] : '');
  }, [focusTopics]);

  // Progressive rendering
  useEffect(() => {
    if (visibleCount < QUESTIONS_PER_PAGE && results.length > 0) {
      const timer = setTimeout(() => {
        setVisibleCount(prev => Math.min(prev + 1, QUESTIONS_PER_PAGE));
      }, 35);
      return () => clearTimeout(timer);
    }
  }, [visibleCount, results.length, currentPage]);

  const handleSearch = async (overrideQuery = null, overrideTopic = null) => {
    const q = overrideQuery !== null ? overrideQuery : query;
    const t = overrideTopic !== null ? overrideTopic : selectedTopic;
    const searchTerm = q.trim() || t || "General Awareness";

    setLoading(true);
    setError('');
    setCurrentPage(1);
    setVisibleCount(0);

    try {
      const res = await api.searchPYQs(searchTerm, t || null, null, 500);

      const cleanedQuestions = (res.questions || []).filter(item => {
        const text = (item.question || '').trim();
        return text.length >= 15 && !text.toLowerCase().startsWith('question ');
      }).map(item => {
        const cleanOpts = (item.options || [])
          .map(sanitizeOption)
          .filter(opt => opt && !opt.toLowerCase().startsWith('option '));
        return {
          ...item,
          options: cleanOpts.length === 4 ? cleanOpts : item.options,
          correct_answer: sanitizeOption(item.correct_answer),
          exam_date: item.exam_date || "01-08-2023",
          repetition_count: item.repetition_count || 1
        };
      });

      setResults(cleanedQuestions);
      setHasSearched(true);
      setVisibleCount(1);
    } catch (err) {
      setError(err.message || 'Failed to search questions');
    } finally {
      setLoading(false);
    }
  };

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
    setVisibleCount(1);
    window.scrollTo({ top: 120, behavior: 'smooth' });
  };

  const handleSelectOption = async (q, optionText) => {
    if (userAnswers[q.id]) return;

    const chosen = sanitizeOption(optionText).toLowerCase();
    const correctClean = sanitizeOption(q.correct_answer || '').toLowerCase();
    const isCorrect = Boolean(correctClean && chosen === correctClean);

    setUserAnswers(prev => ({
      ...prev,
      [q.id]: { selected: optionText, isCorrect }
    }));

    setJustAttemptedIds(prev => new Set([...prev, q.id]));

    try {
      await api.recordAttempt({
        question_id: q.id,
        question_type: "pyq",
        subject: q.subject || "General Awareness",
        topic: q.topic || "General Awareness",
        user_selected_option: optionText,
        correct_option: q.correct_answer || "N/A",
        is_correct: isCorrect,
        time_spent_seconds: 15.0,
        question_text: q.question,
        options: q.options,
        exam_date: q.exam_date,
        repetition_count: q.repetition_count || 1
      });
      if (onAttemptRecorded) onAttemptRecorded();
    } catch (err) {
      console.error("Attempt log notice:", err);
    }
  };

  const totalPages = Math.ceil(results.length / QUESTIONS_PER_PAGE);
  const startIndex = (currentPage - 1) * QUESTIONS_PER_PAGE;
  const pageQuestions = results.slice(startIndex, startIndex + QUESTIONS_PER_PAGE);
  const displayedQuestions = pageQuestions.slice(0, visibleCount);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Search Header Panel */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
          <h2 style={{ fontSize: '1.05rem', fontWeight: 800 }}>
            {focusTopics ? 'General Awareness Topic-wise Practice' : 'General Awareness PYQ Bank'}
          </h2>
          <span className="badge badge-outline">10 Questions / Screen</span>
        </div>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
          English questions are prioritized alongside frequently repeated exam questions. Each card shows its exam date (e.g. <strong>07-09-2024</strong>).
        </p>

        {/* Input Bar */}
        <div className="input-group" style={{ marginBottom: '14px' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Search keyword e.g. 'Harappan ports', 'Fundamental Rights', 'Mughal revenue'..."
              className="input"
              style={{ paddingLeft: '38px' }}
            />
          </div>
          <button onClick={() => handleSearch()} disabled={loading} className="btn btn-primary">
            {loading ? 'Searching...' : 'Search'}
          </button>
        </div>

        {/* Topic Filter Chips */}
        <div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
            <Filter size={12} />
            <span>Select Topic (Instant Direct Extraction):</span>
          </div>
          <div className="chip-container">
            <button
              onClick={() => { setSelectedTopic(''); handleSearch(query, ''); }}
              className={`chip ${selectedTopic === '' ? 'active' : ''}`}
            >
              All Topics
            </button>
            {GA_TOPICS.map((t) => (
              <button
                key={t}
                onClick={() => { setSelectedTopic(t); handleSearch(query, t); }}
                className={`chip ${selectedTopic === t ? 'active' : ''}`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Error */}
      {error && <div className="error-banner">{error}</div>}

      {/* Loading Spinner */}
      {loading && (
        <div className="card" style={{ padding: '3rem', textAlign: 'center' }}>
          <div className="spinner" style={{ marginBottom: '12px' }}></div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Extracting verified questions from dataset...</div>
        </div>
      )}

      {/* Empty State */}
      {!loading && hasSearched && results.length === 0 && (
        <div className="card" style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          No questions found matching your search. Try different keywords or select a topic chip above.
        </div>
      )}

      {/* Results Header & Question Cards */}
      {!loading && results.length > 0 && (
        <div>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px',
            borderBottom: '1px solid var(--border-subtle)',
            paddingBottom: '12px',
            marginBottom: '1rem'
          }}>
            <div>
              <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)' }}>
                {selectedTopic || "General Awareness"}
              </div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                Showing <strong>{startIndex + 1}–{Math.min(startIndex + pageQuestions.length, results.length)}</strong> of <strong>{results.length}</strong> questions
              </div>
            </div>

            {totalPages > 1 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  disabled={currentPage === 1}
                  onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
                  className="btn btn-secondary btn-sm"
                >
                  <ChevronLeft size={14} />
                  <span>Prev</span>
                </button>
                <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-main)' }}>
                  Page {currentPage} / {totalPages}
                </span>
                <button
                  disabled={currentPage === totalPages}
                  onClick={() => handlePageChange(Math.min(totalPages, currentPage + 1))}
                  className="btn btn-secondary btn-sm"
                >
                  <span>Next</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {displayedQuestions.map((q, localIdx) => {
              const globalIdx = startIndex + localIdx;
              const answerState = userAnswers[q.id];
              const isJustAttempted = justAttemptedIds.has(q.id);

              return (
                <div key={q.id || globalIdx} className="question-card">
                  <div className="question-header">
                    <span className="badge badge-active">Q{globalIdx + 1}</span>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      {q.repetition_count > 1 && (
                        <span
                          className="badge badge-active"
                          title={`Repeated ${q.repetition_count} times in SSC CHSL exam papers`}
                          style={{ fontSize: '0.68rem' }}
                        >
                          <Repeat size={10} />
                          <span>Repeated {q.repetition_count}x</span>
                        </span>
                      )}

                      <span className="badge badge-outline mono" style={{ fontSize: '0.7rem' }}>
                        <Calendar size={11} />
                        <span>{q.exam_date}</span>
                      </span>
                    </div>
                  </div>

                  <div className="question-title">{q.question}</div>

                  {q.options && q.options.length > 0 && (
                    <div className="options-list">
                      {q.options.map((opt, oIdx) => {
                        const chosenClean = sanitizeOption(opt).toLowerCase();
                        const correctClean = sanitizeOption(q.correct_answer || '').toLowerCase();
                        const isThisCorrect = Boolean(correctClean && chosenClean === correctClean);

                        let btnClass = "option-button";
                        if (answerState) {
                          if (isThisCorrect) {
                            btnClass += " selected-correct";
                          } else if (answerState.selected === opt) {
                            btnClass += " selected-wrong";
                          }
                        }

                        return (
                          <button
                            key={oIdx}
                            disabled={!!answerState}
                            onClick={() => handleSelectOption(q, opt)}
                            className={btnClass}
                          >
                            <span className="option-letter">{String.fromCharCode(65 + oIdx)}</span>
                            <span style={{ flex: 1 }}>{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {answerState && (
                    <div className="explanation-box">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, color: answerState.isCorrect ? 'var(--accent-green)' : 'var(--accent-red)' }}>
                          {answerState.isCorrect ? <Check size={14} /> : <X size={14} />}
                          <span>{answerState.isCorrect ? "Correct Choice" : "Incorrect Selection"}</span>
                        </div>

                        {isJustAttempted && (
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <CheckCircle2 size={12} />
                            <span>Saved to <strong>My Results</strong></span>
                          </span>
                        )}
                      </div>

                      <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem', marginTop: '4px' }}>
                        Official Answer: <strong style={{ color: 'var(--text-main)' }}>{q.correct_answer || 'Refer to exam answer key'}</strong>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              gap: '12px',
              marginTop: '1.5rem',
              paddingTop: '1rem',
              borderTop: '1px solid var(--border-subtle)',
              flexWrap: 'wrap'
            }}>
              <button
                disabled={currentPage === 1}
                onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
                className="btn btn-secondary btn-sm"
              >
                <ChevronLeft size={14} />
                <span>Previous 10</span>
              </button>

              <span className="mono" style={{ fontSize: '0.8rem', color: 'var(--text-main)' }}>
                Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong>
              </span>

              <button
                disabled={currentPage === totalPages}
                onClick={() => handlePageChange(Math.min(totalPages, currentPage + 1))}
                className="btn btn-secondary btn-sm"
              >
                <span>Next 10</span>
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
