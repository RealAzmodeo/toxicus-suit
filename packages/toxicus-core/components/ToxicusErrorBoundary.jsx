import React, { Component } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

export default class ToxicusErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error(`[Toxicus Error Boundary] ${this.props.appName || 'App'}:`, error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 max-w-2xl mx-auto my-12 bg-[#181B14] border border-[#B84335] rounded-3xl text-center space-y-4 shadow-2xl animate-in fade-in duration-200">
          <div className="w-12 h-12 rounded-2xl bg-[#2A1515] border border-[#B84335] flex items-center justify-center mx-auto text-[#E56B5D]">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-base font-extrabold text-[#FAF6ED]">
            Se produjo un error al renderizar {this.props.appName || 'la vista'}
          </h2>
          <p className="text-xs text-[#787D6B] font-mono leading-relaxed max-w-md mx-auto">
            {this.state.error?.message || 'Error inesperado de ejecución'}
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.reload();
            }}
            className="px-4 py-2 rounded-xl bg-[#7FA028] text-[#0E1206] font-bold text-xs flex items-center gap-2 mx-auto hover:bg-[#8EB32D] transition-all cursor-pointer shadow-md"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Recargar Aplicación</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
