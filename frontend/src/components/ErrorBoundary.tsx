import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("CampusRider UI error", error, info);
  }

  reset = () => {
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return (
        <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center">
            <h1 className="text-xl font-bold">CampusRider ran into a problem</h1>
            <p className="mt-2 text-sm text-slate-400">
              {this.state.error.message || "Unexpected application error"}
            </p>
            <button onClick={this.reset} className="mt-5 rounded-lg bg-emerald-500 px-4 py-2 font-bold text-slate-950">
              Reset
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
