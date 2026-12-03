import React, { useState } from 'react';
import { BookOpen, Check, X } from 'lucide-react';
import { api } from '../api';

const QUICK_PAGES = [
  { page: 6, label: "Indus Valley (P. 6)" },
  { page: 12, label: "Vedic Culture (P. 12)" },
  { page: 24, label: "Buddhism & Jainism (P. 24)" },
  { page: 55, label: "Delhi Sultanate (P. 55)" },
  { page: 85, label: "Mughal Empire (P. 85)" },
  { page: 140, label: "Geography of India (P. 140)" },
  { page: 210, label: "Constitution of India (P. 210)" }
];

export default function LucentQuestionGen({ onAttemptRecorded }) {
  const [pageNumber, setPageNumber] = useState(6);
  const [questionCount, setQuestionCount] = useState(3);
  const [loading, setLoading] = useState(false);
  const [pagePreview, setPagePreview] = useState(null);
  const [generatedData, setGeneratedData] = useState(null);
  const [error, setError] = useState('');
  const [userAnswers, setUserAnswers] = useState({});

  const handleGenerate = async (targetPage = null) => {
    const page = targetPage !== null ? targetPage : parseInt(pageNumber, 10);
    if (isNaN(page) || page < 1 || page > 672) {
      setError("Please specify a valid page number between 1 and 672.");
      return;
    }

    setLoading(true);
    setError('');
    setUserAnswers({});

    try {
      const preview = await api.getLucentPage(page);
      setPagePreview(preview);

      const res = await api.generateLucentQuestions(page, questionCount);
      setGeneratedData(res);
    } catch (err) {
      setError(err.message || 'Failed to generate questions from Lucent page.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOption = async (q, optionText) => {
    if (userAnswers[q.id]) return;

    const isCorrect = optionText.trim().toLowerCase() === (q.correct_answer || '').trim().toLowerCase();

    setUserAnswers(prev => ({
      ...prev,
      [q.id]: { selected: optionText, isCorrect }
    }));

    try {
      await api.recordAttempt({
        question_id: q.id,
        question_type: "lucent_generated",
        subject: "General Awareness",
        topic: q.topic || "General Awareness",
        user_selected_option: optionText,
        correct_option: q.correct_answer,
        is_correct: isCorrect,
        question_text: q.question,
        options: q.options,
        time_spent_seconds: 20.0
      });
      if (onAttemptRecorded) onAttemptRecorded();
    } catch (err) {
      console.error("Attempt log notice:", err);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Control Panel */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
          <h2 style={{ fontSize: '1.05rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <BookOpen size={18} style={{ color: 'var(--primary-blue)' }} /> Lucent GK Question Generator
          </h2>
          <span className="badge badge-outline">672 Total Pages</span>
        </div>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
          Specify any page number from the Lucent GK English Edition. The engine extracts factual knowledge and generates shuffled multiple-choice questions.
        </p>

        {/* Input Bar */}
        <div className="input-group" style={{ marginBottom: '14px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600, whiteSpace: 'nowrap' }}>Page Number:</span>
            <input
              type="number"
              min={1}
              max={672}
              value={pageNumber}
              onChange={(e) => setPageNumber(e.target.value)}
              className="input mono"
              style={{ width: '90px', textAlign: 'center' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>Count:</span>
            <select
              value={questionCount}
              onChange={(e) => setQuestionCount(parseInt(e.target.value, 10))}
              className="select"
              style={{ width: 'auto', minWidth: '130px' }}
            >
              <option value={2}>2 Questions</option>
              <option value={3}>3 Questions</option>
              <option value={5}>5 Questions</option>
            </select>
          </div>

          <button onClick={() => handleGenerate()} disabled={loading} className="btn btn-primary">
            {loading ? 'Synthesizing...' : 'Generate Questions'}
          </button>
        </div>

        {/* Quick Page Jump Chips */}
        <div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '6px' }}>Curated Pages:</div>
          <div className="chip-container">
            {QUICK_PAGES.map((qp) => (
              <button
                key={qp.page}
                onClick={() => { setPageNumber(qp.page); handleGenerate(qp.page); }}
                className={`chip ${parseInt(pageNumber, 10) === qp.page ? 'active' : ''}`}
              >
                {qp.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Error */}
      {error && <div className="error-banner">{error}</div>}

      {/* Page Preview Box */}
      {pagePreview && (
        <div className="card" style={{ padding: '1rem', background: 'var(--bg-subtle)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '6px', marginBottom: '8px' }}>
            <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>Lucent GK Book — Page {pagePreview.page_number}</span>
            <span className="mono" style={{ color: 'var(--text-muted)' }}>{pagePreview.text ? pagePreview.text.length : 0} chars</span>
          </div>
          {pagePreview.relative_headings && pagePreview.relative_headings.length > 0 && (
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Headings:</span>
              {pagePreview.relative_headings.map((h, i) => (
                <span key={i} className="badge badge-outline" style={{ fontSize: '0.68rem' }}>{h}</span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Loading Spinner */}
      {loading && (
        <div className="card" style={{ padding: '3rem', textAlign: 'center' }}>
          <div className="spinner" style={{ marginBottom: '12px' }}></div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Reading Page {pageNumber} &amp; synthesizing MCQs...</div>
        </div>
      )}

      {/* Generated Questions List */}
      {!loading && generatedData && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '12px', flexWrap: 'wrap', gap: '6px' }}>
            <span>Generated <strong>{generatedData.questions?.length || 0}</strong> questions from Page {generatedData.page_number}</span>
            <span>Topic: <strong>{generatedData.topic}</strong></span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {generatedData.questions?.map((q, idx) => {
              const answerState = userAnswers[q.id];

              return (
                <div key={q.id || idx} className="question-card">
                  <div className="question-header">
                    <span className="badge badge-active">{q.topic || 'General Awareness'}</span>
                    <span className="badge badge-outline mono" style={{ fontSize: '0.7rem' }}>Page {q.page_number}</span>
                  </div>

                  <div className="question-title">
                    <span style={{ fontWeight: 800, marginRight: '8px' }}>Q{idx + 1}.</span>
                    {q.question}
                  </div>

                  <div className="options-list">
                    {q.options.map((opt, oIdx) => {
                      const isCorrectOpt = opt.trim().toLowerCase() === (q.correct_answer || '').trim().toLowerCase();
                      let btnClass = "option-button";
                      if (answerState) {
                        if (isCorrectOpt) {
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

                  {answerState && (
                    <div className="explanation-box">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, marginBottom: '4px', color: answerState.isCorrect ? 'var(--accent-green)' : 'var(--accent-red)' }}>
                        {answerState.isCorrect ? <Check size={14} /> : <X size={14} />}
                        <span>{answerState.isCorrect ? "Correct!" : "Incorrect"}</span>
                      </div>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                        {q.explanation}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
