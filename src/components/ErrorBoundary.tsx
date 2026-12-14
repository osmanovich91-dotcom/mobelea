import { Component, type ErrorInfo, type ReactNode } from 'react';

/** Last-resort boundary so a rendering error shows a message instead of a blank page. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 560, margin: '15vh auto', padding: 24, textAlign: 'center', color: '#343434' }}>
        <h1 style={{ color: '#d9534f', fontSize: 22 }}>Something went wrong / حدث خطأ</h1>
        <p>Please refresh the page. / من فضلك حدّث الصفحة.</p>
        <button onClick={() => window.location.reload()} style={{ padding: '10px 20px', borderRadius: 999, border: 0, background: '#d9534f', color: '#fff', fontWeight: 600 }}>Reload</button>
        <pre style={{ textAlign: 'start', whiteSpace: 'pre-wrap', fontSize: 12, color: '#6d6a64', marginTop: 20 }}>{String(this.state.error.message)}</pre>
      </div>
    );
  }
}
