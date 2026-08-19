import React from 'react';
import { AuditSession, SearchFilters } from '../types';
import { Search, Filter, ShieldCheck, CheckCircle, XCircle, ArrowRight, Clock, UserCheck } from 'lucide-react';

interface SessionListProps {
  sessions: AuditSession[];
  selectedSessionId: string | null;
  onSelectSession: (sessionId: string) => void;
  filters: SearchFilters;
  onFilterChange: (filters: SearchFilters) => void;
  loading: boolean;
}

export const SessionList: React.FC<SessionListProps> = ({
  sessions,
  selectedSessionId,
  onSelectSession,
  filters,
  onFilterChange,
  loading,
}) => {
  return (
    <div className="bg-slate-900 rounded-xl border border-slate-800 flex flex-col h-[calc(100vh-230px)] min-h-[540px]">
      {/* Header & Search Controls */}
      <div className="p-4 border-b border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <h2 className="text-sm font-semibold text-slate-200 uppercase tracking-wider">
              Audit Records ({sessions.length})
            </h2>
          </div>
          <span className="text-xs text-slate-400">
            Chronological log
          </span>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            id="input-search-sessions"
            type="text"
            placeholder="Search by Session ID, User ID, or loan..."
            value={filters.searchTerm || ''}
            onChange={(e) => onFilterChange({ ...filters, searchTerm: e.target.value })}
            className="w-full pl-9 pr-3 py-2 bg-slate-950/60 border border-slate-800 rounded-lg text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
          />
        </div>

        {/* Filter Dropdowns */}
        <div className="grid grid-cols-2 gap-2">
          <select
            id="select-filter-status"
            value={filters.status || 'ALL'}
            onChange={(e) => onFilterChange({ ...filters, status: e.target.value })}
            className="w-full px-2.5 py-1.5 bg-slate-950/60 border border-slate-800 rounded-lg text-xs text-slate-300 focus:outline-none focus:border-blue-500"
          >
            <option value="ALL">All Outcomes</option>
            <option value="APPROVED">Approved Only</option>
            <option value="REJECTED">Rejected Only</option>
          </select>

          <select
            id="select-filter-date"
            value={filters.dateRange || 'ALL'}
            onChange={(e) => {
              const range = e.target.value;
              let startDate = '';
              const now = Date.now();
              if (range === 'TODAY') {
                startDate = new Date(now - 24 * 3600 * 1000).toISOString();
              } else if (range === '7D') {
                startDate = new Date(now - 7 * 24 * 3600 * 1000).toISOString();
              } else if (range === '30D') {
                startDate = new Date(now - 30 * 24 * 3600 * 1000).toISOString();
              }
              onFilterChange({ ...filters, dateRange: range, startDate });
            }}
            className="w-full px-2.5 py-1.5 bg-slate-950/60 border border-slate-800 rounded-lg text-xs text-slate-300 focus:outline-none focus:border-blue-500"
          >
            <option value="ALL">All Time</option>
            <option value="TODAY">Last 24 Hours</option>
            <option value="7D">Last 7 Days</option>
            <option value="30D">Last 30 Days</option>
          </select>
        </div>
      </div>

      {/* Sessions Scrollable List */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        {loading ? (
          <div className="p-8 text-center text-slate-500 text-xs animate-pulse">
            Loading decision audit paths...
          </div>
        ) : sessions.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-xs">
            No audit records matching criteria.
          </div>
        ) : (
          sessions.map((session) => {
            const isSelected = session.sessionId === selectedSessionId;
            const isApproved = session.status === 'APPROVED';
            const formattedDate = new Date(session.startTime).toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={session.sessionId}
                id={`session-card-${session.sessionId}`}
                onClick={() => onSelectSession(session.sessionId)}
                className={`p-3 rounded-lg border transition-all cursor-pointer relative group ${
                  isSelected
                    ? 'bg-slate-800/90 border-blue-500/70 shadow-md shadow-blue-500/10'
                    : 'bg-slate-950/40 border-slate-800/80 hover:bg-slate-800/50 hover:border-slate-700'
                }`}
              >
                {/* Top Row: Session ID & Status */}
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center space-x-1.5">
                    <span className="font-mono text-xs font-semibold text-slate-200">
                      {session.sessionId.substring(0, 16)}...
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold tracking-wide uppercase ${
                      isApproved
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                        : 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                    }`}
                  >
                    {isApproved ? (
                      <CheckCircle className="w-3 h-3 mr-1" />
                    ) : (
                      <XCircle className="w-3 h-3 mr-1" />
                    )}
                    {session.status}
                  </span>
                </div>

                {/* Second Row: Applicant & Purpose */}
                <div className="text-xs text-slate-300 font-medium truncate mb-1">
                  {session.applicantRefMasked} • ${session.requestedAmount?.toLocaleString()}{' '}
                  <span className="text-slate-400 font-normal">({session.loanPurpose})</span>
                </div>

                {/* Third Row: Reason Snippet */}
                <p className="text-[11px] text-slate-400 line-clamp-1 mb-2">
                  {session.primaryReason}
                </p>

                {/* Footer Badges */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-800/60 text-[10px] text-slate-400">
                  <div className="flex items-center space-x-2">
                    <span className="flex items-center text-slate-400">
                      <Clock className="w-3 h-3 mr-1" />
                      {formattedDate}
                    </span>
                    <span className="bg-slate-800 px-1.5 py-0.5 rounded text-slate-300 font-mono">
                      {session.eventsCount} evts
                    </span>
                  </div>

                  <div className="flex items-center space-x-1 text-indigo-400">
                    <ShieldCheck className="w-3 h-3" />
                    <span>{session.piiRedactionsCount} PII Redacted</span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
