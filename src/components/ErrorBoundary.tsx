import React from 'react';

interface State {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (this.state.error) {
      let message = this.state.error.message;
      try {
        const parsed = JSON.parse(message);
        if (parsed && parsed.error) {
          message = `${parsed.error} (${parsed.operationType} on ${parsed.path})`;
        }
      } catch {
        // non-JSON error
      }
      return (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            background: '#0b1226',
            color: '#eaf2ff',
            zIndex: 999,
          }}
        >
          <div className="acard" style={{ maxWidth: 420 }}>
            <h1 style={{ fontSize: 20 }}>Something went wrong</h1>
            <p style={{ color: '#ff9bb0', wordBreak: 'break-word' }}>{message}</p>
            <button
              className="send"
              style={{ padding: '12px 18px', borderRadius: 999 }}
              onClick={() => window.location.reload()}
            >
              Reload AVO
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
