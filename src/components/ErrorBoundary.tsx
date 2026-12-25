import { Component, type ReactNode } from 'react';

/** Keeps a crash on one screen from leaving the student with a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="page container container--narrow stack-4">
        <h1>Something went wrong on this page</h1>
        <p className="lede">
          Your answers are still saved in this browser. Reload the page to carry on where you were.
        </p>
        <p>
          <button className="btn btn--primary" onClick={() => window.location.reload()}>
            Reload
          </button>
        </p>
        <p className="small muted">
          If it keeps happening and your start date is close, go straight to{' '}
          <a href="https://international.globallearning.cornell.edu/get-advice">
            International Services
          </a>
          .
        </p>
      </main>
    );
  }
}
