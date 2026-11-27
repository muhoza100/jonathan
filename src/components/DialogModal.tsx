import React, { useEffect, useState } from 'react';

export type ModalConfig =
  | {
      kind: 'confirm';
      title: string;
      message: string;
      confirmLabel?: string;
      onConfirm: () => void;
    }
  | {
      kind: 'prompt';
      title: string;
      placeholder: string;
      initialValue?: string;
      confirmLabel?: string;
      onSubmit: (value: string) => void;
    }
  | {
      kind: 'messageOptions';
      isStarred: boolean;
      onToggleStar: () => void;
      onDelete: () => void;
    };

export function DialogModal({
  config,
  onClose,
}: {
  config: ModalConfig | null;
  onClose: () => void;
}) {
  const [val, setVal] = useState('');

  useEffect(() => {
    if (config?.kind === 'prompt') {
      setVal(config.initialValue || '');
    }
  }, [config]);

  if (!config) return null;

  return (
    <div
      className="avo-modal-bg"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="avo-modal">
        {config.kind === 'confirm' && (
          <>
            <h3>{config.title}</h3>
            <p>{config.message}</p>
            <div className="avo-modal-actions">
              <button type="button" className="avo-btn-ghost" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className="send"
                style={{ padding: '8px 16px' }}
                onClick={() => {
                  config.onConfirm();
                  onClose();
                }}
              >
                {config.confirmLabel || 'Confirm'}
              </button>
            </div>
          </>
        )}

        {config.kind === 'prompt' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const trimmed = val.trim();
              if (!trimmed) return;
              config.onSubmit(trimmed);
              onClose();
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <h3>{config.title}</h3>
            <input
              autoFocus
              value={val}
              onChange={(e) => setVal(e.target.value)}
              placeholder={config.placeholder}
              maxLength={60}
            />
            <div className="avo-modal-actions">
              <button type="button" className="avo-btn-ghost" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="send" style={{ padding: '8px 16px' }}>
                {config.confirmLabel || 'Create'}
              </button>
            </div>
          </form>
        )}

        {config.kind === 'messageOptions' && (
          <>
            <h3>Message options</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button
                type="button"
                className="avo-btn-ghost"
                style={{ textAlign: 'left', padding: '11px 14px' }}
                onClick={() => {
                  config.onToggleStar();
                  onClose();
                }}
              >
                {config.isStarred ? 'Unstar message' : 'Star message'}
              </button>
              <button
                type="button"
                className="avo-btn-ghost"
                style={{ textAlign: 'left', padding: '11px 14px', color: '#ff9bb0' }}
                onClick={() => {
                  config.onDelete();
                  onClose();
                }}
              >
                Delete message
              </button>
            </div>
            <div className="avo-modal-actions">
              <button type="button" className="avo-btn-ghost" onClick={onClose}>
                Close
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
