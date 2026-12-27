import React from 'react';
import { extractFriendlyErrorMessage } from '../lib/firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: extractFriendlyErrorMessage(error),
    };
  }

  componentDidCatch(error: Error) {
    console.error('Unhandled application error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-pastel-grid p-6">
          <div className="max-w-md w-full bg-white border-2 border-[#E86F9A]/60 rounded-2xl p-8 text-center shadow-sm">
            <h1 className="font-display text-xl font-bold text-[#2A1F26] mb-2">
              Algo salió mal en el cuaderno
            </h1>
            <p className="text-sm text-[#6E5A65] mb-6 leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#E86F9A] hover:bg-[#D95C88] rounded-xl transition-colors cursor-pointer"
            >
              Recargar nuestro pequeño nido
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
