import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "Kutilmagan xatolik yuz berdi.",
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ChaqmoqGo UI Error:', error, info.componentStack);
  }

  handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-3xl border border-neutral-200 shadow-xl p-6 sm:p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h1 className="text-lg sm:text-xl font-black text-neutral-900">
              Sahifani yuklashda xatolik
            </h1>
            <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
              Vaqtinchalik texnik nosozlik yuz berdi. Sahifani yangilab ko'ring — saqlangan ma'lumotlaringiz joyida qoladi.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#0C0D0E] hover:bg-neutral-800 text-white text-xs sm:text-sm font-bold rounded-2xl transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 text-amber-400" />
              <span>Sahifani yangilash</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
