import React from 'react';
import { X, LogOut } from 'lucide-react';

export default function UserProfileModal({ isOpen, onClose, user, onLogout }) {
  if (!isOpen || !user) return null;

  const analytics = user.analytics || {};
  const breakdown = analytics.subject_breakdown || {};

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="modal-close" aria-label="Close profile">
          <X size={18} />
        </button>

        {/* User Card Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '14px', marginBottom: '16px' }}>
          <div style={{
            width: '44px',
            height: '44px',
            background: 'var(--primary-blue)',
            color: '#ffffff',
            borderRadius: '10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 800,
            fontSize: '1.2rem',
            flexShrink: 0
          }}>
            {user.username ? user.username[0].toUpperCase() : 'U'}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)' }}>{user.full_name || user.username}</h3>
              <span className="badge badge-success" style={{ fontSize: '0.62rem' }}>MongoDB Synced</span>
            </div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'flex', gap: '10px', marginTop: '2px', flexWrap: 'wrap' }}>
              <span>@{user.username}</span>
              <span className="mono">IP: {user.client_ip || '127.0.0.1'}</span>
            </div>
          </div>
        </div>

        {/* Security & Target info */}
        <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', padding: '10px 14px', borderRadius: '10px', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Session Status</div>
            <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>JWT Authenticated • 7-Day Persistence</div>
          </div>
          <span className="badge badge-active">Active</span>
        </div>

        {/* Analytics Numbers */}
        <div className="stats-grid">
          <div className="stat-item">
            <div className="stat-number mono">{analytics.total_questions_attempted || 0}</div>
            <div className="stat-label">Attempted</div>
          </div>
          <div className="stat-item">
            <div className="stat-number mono">{analytics.total_correct || 0}</div>
            <div className="stat-label">Correct</div>
          </div>
          <div className="stat-item">
            <div className="stat-number mono">{analytics.overall_accuracy_pct || 0}%</div>
            <div className="stat-label">Accuracy</div>
          </div>
        </div>

        {/* Subject Breakdown */}
        {Object.keys(breakdown).length > 0 && (
          <div style={{ margin: '14px 0', borderTop: '1px solid var(--border-subtle)', paddingTop: '12px' }}>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700 }}>
              Subject Performance
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {Object.entries(breakdown).map(([subject, stats]) => (
                <div key={subject} style={{ display: 'flex', justifyContent: 'space-between', background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', padding: '8px 12px', borderRadius: '8px', fontSize: '0.78rem' }}>
                  <span style={{ fontWeight: 600 }}>{subject}</span>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <span className="mono" style={{ color: 'var(--text-muted)' }}>{stats.correct || 0}/{stats.attempted || 0} Qs</span>
                    <strong className="mono" style={{ color: 'var(--primary-blue)' }}>{stats.accuracy_pct || 0}%</strong>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Sign Out Button */}
        <div style={{ marginTop: '16px', borderTop: '1px solid var(--border-subtle)', paddingTop: '14px' }}>
          <button
            onClick={() => { onLogout(); onClose(); }}
            className="btn btn-secondary"
            style={{ width: '100%', padding: '10px' }}
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}
