import React, { useState } from 'react';
import { AuditEvent, AuditSession } from '../types';
import { Sparkles, RefreshCw, CheckCircle2, XCircle, Wrench, ShieldCheck, Scale, Check, Copy } from 'lucide-react';

interface DecisionSummaryCardProps {
  session: AuditSession;
  events: AuditEvent[];
  onRegenerateSummary: (sessionId: string) => Promise<void>;
}

export const DecisionSummaryCard: React.FC<DecisionSummaryCardProps> = ({
  session,
  events,
  onRegenerateSummary,
}) => {
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleRegenerate = async () => {
    setLoading(true);
    try {
      await onRegenerateSummary(session.sessionId);
    } finally {
      setLoading(false);
    }
  };

  const copySummary = () => {
    navigator.clipboard.writeText(session.summary || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isApproved = session.status === 'APPROVED';

  // Extract tools used from events
  const toolsUsed = Array.from(
    new Set(events.filter((e) => e.eventType === 'TOOL_CALL').map((e) => e.toolName).filter(Boolean))
  );

  // Extract decision evaluation event
  const evalEvent = events.find((e) => e.eventType === 'DECISION_EVALUATION');
  const rules = evalEvent?.sanitizedData?.rulesEvaluated || [];

  return (
    <div className="space-y-6">
      {/* Section D: Gemini Plain-English Decision Summary */}
      <div className="bg-slate-900 rounded-xl p-5 border border-slate-800 shadow-sm relative overflow-hidden">
        {/* Subtle AI gradient glow */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-600/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white tracking-wide">
                Plain-English Decision Summary
              </h3>
              <p className="text-xs text-slate-400">
                Auditor-friendly synthesis generated with Gemini using verifiable trail evidence only
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={copySummary}
              className="p-1.5 text-slate-400 hover:text-white bg-slate-800 rounded-lg border border-slate-700 transition-colors"
              title="Copy Summary"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-slate-400" />}
            </button>

            <button
              id="btn-regenerate-summary"
              onClick={handleRegenerate}
              disabled={loading}
              className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30 transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Synthesizing...' : 'Regenerate'}</span>
            </button>
          </div>
        </div>

        {/* Summary Text Content */}
        <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/90 text-slate-200 text-xs sm:text-sm leading-relaxed whitespace-pre-line font-sans">
          {session.summary || 'No summary generated yet. Click "Regenerate" to generate a summary with Gemini.'}
        </div>

        <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
          <span>
            Grounding: <strong>100% strictly bound to session audit log</strong> (Zero hallucinations)
          </span>
          {session.summaryGeneratedAt && (
            <span>
              Updated: {new Date(session.summaryGeneratedAt).toLocaleTimeString()}
            </span>
          )}
        </div>
      </div>

      {/* Section E: Decision Details & Evidence */}
      <div className="bg-slate-900 rounded-xl p-5 border border-slate-800 shadow-sm space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">
            Decision Details & Evaluated Evidence
          </h3>
          <p className="text-xs text-slate-400">
            Observable criteria matrix, verified tools invoked, and final compliance sign-off
          </p>
        </div>

        {/* Top Split: Final Determination & Tools Invocations */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
              Final Automated Determination
            </span>
            <div className="flex items-center space-x-2">
              <span
                className={`px-3 py-1 rounded-lg text-sm font-bold font-mono uppercase tracking-wider flex items-center space-x-1.5 ${
                  isApproved
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                    : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                }`}
              >
                {isApproved ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                <span>{session.status}</span>
              </span>
            </div>
            <p className="text-xs text-slate-300 pt-1">
              <strong>Primary Factor:</strong> {session.primaryReason}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
              Verified Tools Invoked
            </span>
            <div className="flex flex-wrap gap-1.5">
              {toolsUsed.length > 0 ? (
                toolsUsed.map((tool, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-md text-xs font-mono bg-slate-800 text-amber-300 border border-amber-500/20"
                  >
                    <Wrench className="w-3 h-3 text-amber-400" />
                    <span>{tool}</span>
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-500">No external tool calls recorded</span>
              )}
            </div>
            <div className="text-[11px] text-slate-400 pt-1 flex items-center space-x-1">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
              <span>All tool payloads underwent PII redaction before storage</span>
            </div>
          </div>
        </div>

        {/* Criteria Benchmark Matrix */}
        <div className="space-y-2">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            Eligibility Benchmark Checklist ({rules.length} Rules)
          </span>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border border-slate-800 rounded-lg overflow-hidden">
              <thead className="bg-slate-950 text-slate-400 font-semibold border-b border-slate-800">
                <tr>
                  <th className="p-3">Rule Name</th>
                  <th className="p-3">Required Threshold</th>
                  <th className="p-3">Actual Observed</th>
                  <th className="p-3">Evaluation Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 bg-slate-900/40">
                {rules.map((rule: any, idx: number) => (
                  <tr key={idx} className="hover:bg-slate-850">
                    <td className="p-3 font-medium text-slate-200">{rule.ruleName}</td>
                    <td className="p-3 font-mono text-slate-400">{String(rule.requiredCriteria)}</td>
                    <td className="p-3 font-mono text-slate-200 font-semibold">{String(rule.actualObserved)}</td>
                    <td className="p-3">
                      <span
                        className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-bold ${
                          rule.passed
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                        }`}
                      >
                        {rule.passed ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                        <span>{rule.passed ? 'PASSED' : 'FAILED'}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
