import React, { useState } from 'react';
import { AuditEvent, AuditSession } from '../types';
import { TimelineEventCard } from './TimelineEventCard';
import {
  ShieldCheck,
  CheckCircle,
  XCircle,
  FileCode,
  Download,
  Check,
  Cpu,
  Layers,
  ArrowRight,
  Fingerprint,
} from 'lucide-react';

interface DecisionTimelineProps {
  session: AuditSession;
  events: AuditEvent[];
  onVerifyIntegrity: () => void;
}

export const DecisionTimeline: React.FC<DecisionTimelineProps> = ({
  session,
  events,
  onVerifyIntegrity,
}) => {
  const [copiedAudit, setCopiedAudit] = useState(false);

  const exportJson = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify({ session, events }, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `audit_trail_${session.sessionId}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const copyAuditTrail = () => {
    navigator.clipboard.writeText(JSON.stringify({ session, events }, null, 2));
    setCopiedAudit(true);
    setTimeout(() => setCopiedAudit(false), 2000);
  };

  const isApproved = session.status === 'APPROVED';

  // Standard 7-step observable path definition
  const pathSteps = [
    { label: 'INPUT', active: events.some((e) => e.eventType === 'INPUT_RECEIVED') },
    { label: 'CONTEXT', active: events.some((e) => e.eventType === 'CONTEXT_RETRIEVED') },
    { label: 'TOOL CALL', active: events.some((e) => e.eventType === 'TOOL_CALL') },
    { label: 'TOOL RESPONSE', active: events.some((e) => e.eventType === 'TOOL_RESPONSE') },
    { label: 'EVALUATION', active: events.some((e) => e.eventType === 'DECISION_EVALUATION') },
    { label: 'DECISION', active: events.some((e) => e.eventType === 'DECISION') },
    { label: 'FINAL OUTPUT', active: events.some((e) => e.eventType === 'FINAL_OUTPUT') },
  ];

  return (
    <div className="space-y-6">
      {/* Session Overview Banner */}
      <div className="bg-slate-900 rounded-xl p-5 border border-slate-800 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-mono text-sm font-bold text-white">
                {session.sessionId}
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-bold font-mono uppercase tracking-wide ${
                  isApproved
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                    : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                }`}
              >
                {isApproved ? (
                  <CheckCircle className="w-3.5 h-3.5 mr-1" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 mr-1" />
                )}
                {session.status}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Applicant: <strong className="text-slate-300">{session.applicantRefMasked}</strong> • Requested ${session.requestedAmount?.toLocaleString()} for {session.loanPurpose}
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              id="btn-verify-integrity"
              onClick={onVerifyIntegrity}
              className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-indigo-300 bg-indigo-950/60 hover:bg-indigo-900/60 border border-indigo-800/60 transition-colors"
            >
              <Fingerprint className="w-3.5 h-3.5" />
              <span>Verify Hashes</span>
            </button>

            <button
              id="btn-export-audit-json"
              onClick={exportJson}
              className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>

            <button
              id="btn-copy-audit"
              onClick={copyAuditTrail}
              className="p-1.5 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors"
              title="Copy Full Audit Payload"
            >
              {copiedAudit ? <Check className="w-4 h-4 text-emerald-400" /> : <FileCode className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Observable Execution Path Visual Pipeline */}
        <div className="pt-4">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-2">
            Reconstructed Observable Path Flow:
          </span>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {pathSteps.map((step, idx) => (
              <React.Fragment key={idx}>
                <div
                  className={`px-2.5 py-1 rounded-md font-mono text-[11px] font-semibold border flex items-center space-x-1 ${
                    step.active
                      ? 'bg-blue-950/60 border-blue-600/40 text-blue-300'
                      : 'bg-slate-950/40 border-slate-800 text-slate-500'
                  }`}
                >
                  <span className="text-[9px] text-blue-400 font-bold">0{idx + 1}</span>
                  <span>{step.label}</span>
                </div>
                {idx < pathSteps.length - 1 && (
                  <ArrowRight className="w-3 h-3 text-slate-600 shrink-0" />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>

      {/* Reconstructed Event Stream */}
      <div className="bg-slate-900 rounded-xl p-5 border border-slate-800 shadow-sm">
        <div className="flex items-center justify-between mb-6 pb-3 border-b border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              Chronological Audit Trail ({events.length} Events)
            </h3>
            <p className="text-xs text-slate-400">
              Immutable sequence with client/server-side PII sanitization applied prior to persistence
            </p>
          </div>

          <div className="flex items-center space-x-3 text-xs text-slate-400">
            <span className="flex items-center space-x-1 text-indigo-400">
              <ShieldCheck className="w-4 h-4" />
              <span>{session.piiRedactionsCount} PII Redacted</span>
            </span>
          </div>
        </div>

        <div className="space-y-1">
          {events.map((evt, idx) => (
            <TimelineEventCard
              key={evt.eventId}
              event={evt}
              isLast={idx === events.length - 1}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
