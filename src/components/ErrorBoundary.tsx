import React, { Component, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
  isPermissionError: boolean;
}

export default class ErrorBoundary extends Component<Props, State> {
  declare readonly props: Readonly<Props>;

  state: State = {
    hasError: false,
    errorMessage: '',
    isPermissionError: false,
  };

  static getDerivedStateFromError(error: Error): State {
    let parsedMessage = error.message || 'Terjadi kesalahan pada aplikasi.';
    let isPermissionError = false;

    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        parsedMessage = parsed.error;
        isPermissionError = parsed.error.toLowerCase().includes('permission');
      }
    } catch {
      isPermissionError = parsedMessage.toLowerCase().includes('permission');
    }

    return {
      hasError: true,
      errorMessage: parsedMessage,
      isPermissionError,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-red-200 max-w-md w-full p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <AlertTriangle size={24} />
            </div>
            <h2 className="text-lg font-bold text-slate-800">
              {this.state.isPermissionError
                ? 'Akses Database Memerlukan Verifikasi'
                : 'Terjadi Kendala Sementara'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {this.state.isPermissionError
                ? 'Pastikan Anda masuk menggunakan akun Google yang aktif dan terverifikasi untuk menyinkronkan data cloud.'
                : this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 text-sm"
            >
              <RotateCcw size={16} />
              <span>Muat Ulang Aplikasi</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
