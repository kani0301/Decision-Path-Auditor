import React from 'react';
import { AuditStats } from '../types';
import { Layers, CheckCircle2, XCircle, Wrench, ShieldAlert, FileText } from 'lucide-react';

interface StatsOverviewProps {
  stats: AuditStats | null;
  loading: boolean;
}

export const StatsOverview: React.FC<StatsOverviewProps> = ({ stats, loading }) => {
  if (loading || !stats) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-24 bg-slate-900/60 rounded-xl border border-slate-800 animate-pulse" />
        ))}
      </div>
    );
  }

  const approvalRate = stats.totalDecisions > 0 
    ? Math.round((stats.approvedCount / stats.totalDecisions) * 100) 
    : 0;

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
      {/* Total Sessions */}
      <div id="stat-card-sessions" className="bg-slate-900/80 rounded-xl p-4 border border-slate-800 shadow-sm relative overflow-hidden">
        <div className="flex items-center justify-between text-slate-400 mb-1">
          <span className="text-xs font-medium">Total Sessions</span>
          <Layers className="w-4 h-4 text-blue-400" />
        </div>
        <div className="text-2xl font-bold text-white tracking-tight">{stats.totalSessions}</div>
        <div className="text-[11px] text-slate-400 mt-1">Audit runs tracked</div>
      </div>

      {/* Total Decisions */}
      <div id="stat-card-decisions" className="bg-slate-900/80 rounded-xl p-4 border border-slate-800 shadow-sm relative overflow-hidden">
        <div className="flex items-center justify-between text-slate-400 mb-1">
          <span className="text-xs font-medium">Total Decisions</span>
          <FileText className="w-4 h-4 text-purple-400" />
        </div>
        <div className="text-2xl font-bold text-white tracking-tight">{stats.totalDecisions}</div>
        <div className="text-[11px] text-slate-400 mt-1">{approvalRate}% approval rate</div>
      </div>

      {/* Approved Decisions */}
      <div id="stat-card-approved" className="bg-slate-900/80 rounded-xl p-4 border border-emerald-900/40 bg-emerald-950/10 shadow-sm relative overflow-hidden">
        <div className="flex items-center justify-between text-emerald-400 mb-1">
          <span className="text-xs font-medium">Approved</span>
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
        </div>
        <div className="text-2xl font-bold text-emerald-300 tracking-tight">{stats.approvedCount}</div>
        <div className="text-[11px] text-emerald-400/70 mt-1">Policy verified</div>
      </div>

      {/* Rejected Decisions */}
      <div id="stat-card-rejected" className="bg-slate-900/80 rounded-xl p-4 border border-rose-900/40 bg-rose-950/10 shadow-sm relative overflow-hidden">
        <div className="flex items-center justify-between text-rose-400 mb-1">
          <span className="text-xs font-medium">Rejected</span>
          <XCircle className="w-4 h-4 text-rose-400" />
        </div>
        <div className="text-2xl font-bold text-rose-300 tracking-tight">{stats.rejectedCount}</div>
        <div className="text-[11px] text-rose-400/70 mt-1">Criteria disqualified</div>
      </div>

      {/* Total Tool Calls */}
      <div id="stat-card-tool-calls" className="bg-slate-900/80 rounded-xl p-4 border border-slate-800 shadow-sm relative overflow-hidden">
        <div className="flex items-center justify-between text-slate-400 mb-1">
          <span className="text-xs font-medium">Total Tool Calls</span>
          <Wrench className="w-4 h-4 text-amber-400" />
        </div>
        <div className="text-2xl font-bold text-white tracking-tight">{stats.totalToolCalls}</div>
        <div className="text-[11px] text-slate-400 mt-1">Profile & bureau tools</div>
      </div>

      {/* PII Redaction Count */}
      <div id="stat-card-pii-redactions" className="bg-slate-900/80 rounded-xl p-4 border border-indigo-900/40 bg-indigo-950/10 shadow-sm relative overflow-hidden">
        <div className="flex items-center justify-between text-indigo-300 mb-1">
          <span className="text-xs font-medium">PII Redacted</span>
          <ShieldAlert className="w-4 h-4 text-indigo-400" />
        </div>
        <div className="text-2xl font-bold text-indigo-200 tracking-tight">{stats.totalPiiRedactions}</div>
        <div className="text-[11px] text-indigo-300/80 mt-1 font-medium">Zero raw PII logged</div>
      </div>
    </div>
  );
};
