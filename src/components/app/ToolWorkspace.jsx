import { Component, Suspense } from 'react';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.error('Tool crashed:', error, info);
  }
  render() {
    if (this.state.error) {
      return (
        <div className="panel">
          <h2 className="panel-title">This tool hit an error</h2>
          <p className="muted">{String(this.state.error.message || this.state.error)}</p>
          <button type="button" className="btn" onClick={() => this.setState({ error: null })}>
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function ToolWorkspace({ tool, Component: ToolComponent, onBack }) {
  return (
    <section className="workspace">
      <div className="workspace-bar">
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          ← Back to All Tools
        </button>
      </div>
      <header className="workspace-header">
        <span className="workspace-icon" aria-hidden="true">
          {tool.icon}
        </span>
        <div>
          <h1 className="workspace-title">{tool.name}</h1>
          <p className="muted">{tool.description}</p>
        </div>
      </header>
      <ErrorBoundary key={tool.id}>
        <Suspense fallback={<div className="panel muted">Loading tool…</div>}>
          <ToolComponent />
        </Suspense>
      </ErrorBoundary>
    </section>
  );
}
