import { Component } from "react";
import { ByteMascot } from "../ui/ByteMascot.jsx";

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--background)] text-[var(--ink)] flex items-center justify-center p-6">
          <div className="brutalist-card max-w-md w-full p-6 text-center">
            <div className="flex justify-center mb-3">
              <ByteMascot pose="confused" size={84} />
            </div>
            <h1 className="font-display text-xl">Something tripped a wire</h1>
            <p className="text-sm text-[var(--muted)] mt-2">
              {this.state.error?.message || "An unexpected UI error occurred."}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="brutalist-btn bg-[var(--brand-orange)] text-[var(--ink)] font-semibold text-sm px-4 py-2 mt-5"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
