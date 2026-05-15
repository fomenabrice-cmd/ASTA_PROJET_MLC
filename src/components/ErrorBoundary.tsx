import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCcw } from 'lucide-react';
import { Button } from './ui/Button';

interface Props {
  children: ReactNode;
  fallbackMessage?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in component:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    } else {
      window.location.reload();
    }
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[400px] w-full flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50 p-8 text-center text-red-900 shadow-sm">
          <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-red-600 shadow-inner">
            <AlertTriangle size={32} />
          </div>
          <h2 className="mb-2 text-2xl font-black">Oups ! Une erreur est survenue</h2>
          <p className="mb-6 max-w-md text-sm font-medium text-red-700/80">
            {this.props.fallbackMessage || 
              "Un problème technique inattendu a empêché l'affichage de ce composant. L'équipe technique a été notifiée."}
          </p>
          <div className="flex gap-4">
            <Button
              onClick={this.handleReset}
              className="flex items-center gap-2 rounded-xl bg-red-600 px-6 py-2.5 font-bold uppercase tracking-widest text-white shadow-lg shadow-red-600/30 hover:bg-red-700 transition-colors"
            >
              <RefreshCcw size={16} /> Recharger la vue
            </Button>
          </div>
          {process.env.NODE_ENV === 'development' && this.state.error && (
            <div className="mt-8 w-full max-w-2xl overflow-auto rounded-xl bg-red-950 p-4 text-left text-xs font-mono text-red-200">
              {this.state.error.toString()}
            </div>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}
