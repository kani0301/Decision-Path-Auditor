import React from 'react';
import { ShieldCheck, Plus, SlidersHorizontal, RefreshCw, Cpu, LogOut, User } from 'lucide-react';
import { PortalUser } from '../types';

interface NavbarProps {
  onOpenNewRun: () => void;
  onOpenPolicyModal: () => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
  currentUser?: PortalUser | null;
  onLogout?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onOpenNewRun,
  onOpenPolicyModal,
  onRefresh,
  isRefreshing = false,
  currentUser,
  onLogout,
}) => {
  return (
    <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shadow-sm shadow-blue-500/10">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-lg font-bold tracking-tight text-white">
                DECISION PATH AUDITOR
              </span>
              <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                AI GOVERNANCE v2.4
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Observable Agent Execution, PII Redaction & Decision Path Reconstruction
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <button
            id="btn-refresh-data"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors border border-slate-700/60"
            title="Refresh Audit Logs"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-blue-400' : ''}`} />
          </button>

          <button
            id="btn-policy-rules"
            onClick={onOpenPolicyModal}
            className="flex items-center space-x-2 px-3 py-2 text-xs font-medium rounded-lg text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
            <span>Policy Rules</span>
          </button>

          <button
            id="btn-new-agent-run"
            onClick={onOpenNewRun}
            className="flex items-center space-x-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white shadow-sm shadow-blue-600/30 transition-all active:scale-95"
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>Execute Agent Run</span>
          </button>

          {/* User profile & Logout */}
          {currentUser && (
            <div className="flex items-center space-x-2 pl-2 border-l border-slate-800">
              <div className="hidden md:flex flex-col text-right">
                <span className="text-xs font-medium text-slate-200 truncate max-w-[140px]">
                  {currentUser.name}
                </span>
                <span className="text-[10px] text-blue-400 font-mono">
                  {currentUser.role === 'AUDITOR' ? 'Auditor' : currentUser.role === 'COMPLIANCE_OFFICER' ? 'Compliance' : 'Admin'}
                </span>
              </div>
              <button
                id="btn-auth-logout"
                onClick={onLogout}
                className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors border border-slate-700/60"
                title="Log Out of Portal"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
