import React, { useState } from 'react';
import { AuditEvent } from '../types';
import {
  LogIn,
  Layers,
  Wrench,
  Server,
  Scale,
  CheckCircle2,
  XCircle,
  Send,
  ShieldCheck,
  Hash,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
} from 'lucide-react';

interface TimelineEventCardProps {
  event: AuditEvent;
  isLast: boolean;
}

export const TimelineEventCard: React.FC<TimelineEventCardProps> = ({ event, isLast }) => {
  const [expanded, setExpanded] = useState(true);
  const [copied, setCopied] = useState(false);

  const copyPayload = () => {
    navigator.clipboard.writeText(JSON.stringify(event.sanitizedData, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getEventBadge = () => {
    switch (event.eventType) {
      case 'INPUT_RECEIVED':
        return {
          icon: LogIn,
          color: 'text-sky-400',
          bg: 'bg-sky-500/10 border-sky-500/30',
          title: 'Input Received',
          desc: 'Applicant query ingested via API Gateway',
        };
      case 'CONTEXT_RETRIEVED':
        return {
          icon: Layers,
          color: 'text-purple-400',
          bg: 'bg-purple-500/10 border-purple-500/30',
          title: 'Context Retrieved',
          desc: 'Active lending policy rules and governance constraints loaded',
        };
      case 'TOOL_CALL':
        return {
          icon: Wrench,
          color: 'text-amber-400',
          bg: 'bg-amber-500/10 border-amber-500/30',
          title: `Tool Call: ${event.toolName || 'agent_tool'}`,
          desc: 'Agent invoked microservice with verified parameters',
        };
      case 'TOOL_RESPONSE':
        return {
          icon: Server,
          color: 'text-teal-400',
          bg: 'bg-teal-500/10 border-teal-500/30',
          title: `Tool Response: ${event.toolName || 'agent_tool'}`,
          desc: 'External data received — PII sanitized before immutable persistence',
        };
      case 'DECISION_EVALUATION':
        return {
          icon: Scale,
          color: 'text-cyan-400',
          bg: 'bg-cyan-500/10 border-cyan-500/30',
          title: 'Decision Evaluation',
          desc: 'Structured benchmark comparison of retrieved facts vs policy criteria',
        };
      case 'DECISION':
        const isApproved = event.sanitizedData?.decision === 'APPROVED';
        return {
          icon: isApproved ? CheckCircle2 : XCircle,
          color: isApproved ? 'text-emerald-400' : 'text-rose-400',
          bg: isApproved ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-rose-500/10 border-rose-500/30',
          title: `Final Decision: ${event.sanitizedData?.decision || 'DETERMINATION'}`,
          desc: 'Explicit determination formulated with observable rationale',
        };
      case 'FINAL_OUTPUT':
        return {
          icon: Send,
          color: 'text-blue-400',
          bg: 'bg-blue-500/10 border-blue-500/30',
          title: 'Final Output Dispatched',
          desc: 'Formal notification payload returned to applicant/system',
        };
      default:
        return {
          icon: Layers,
          color: 'text-slate-400',
          bg: 'bg-slate-800 border-slate-700',
          title: event.eventType,
          desc: 'Recorded lifecycle event',
        };
    }
  };

  const badge = getEventBadge();
  const IconComponent = badge.icon;
  const formattedTime = new Date(event.timestamp).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    fractionalSecondDigits: 3,
  });

  return (
    <div className="relative pl-8 pb-6 last:pb-2">
      {/* Vertical Timeline Track Line */}
      {!isLast && (
        <div className="absolute left-3.5 top-8 bottom-0 w-0.5 bg-slate-800" />
      )}

      {/* Sequence Node Dot */}
      <div
        className={`absolute left-0 top-1 w-7 h-7 rounded-lg border flex items-center justify-center ${badge.bg} ${badge.color} shadow-sm z-10`}
      >
        <IconComponent className="w-3.5 h-3.5" />
      </div>

      {/* Event Container Card */}
      <div
        id={`event-card-${event.eventId}`}
        className="bg-slate-900/90 rounded-xl border border-slate-800/90 shadow-sm overflow-hidden hover:border-slate-700/80 transition-colors"
      >
        {/* Event Header */}
        <div className="p-3.5 flex items-center justify-between border-b border-slate-800/60 bg-slate-950/40">
          <div className="flex items-center space-x-2.5">
            <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-slate-800 text-slate-300 border border-slate-700">
              #{event.sequenceNumber}
            </span>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-xs font-semibold text-slate-200">{badge.title}</h3>
                {event.toolName && (
                  <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-slate-800 text-amber-300 border border-amber-500/20">
                    tool: {event.toolName}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400">{badge.desc}</p>
            </div>
          </div>

          <div className="flex items-center space-x-2 text-[11px] text-slate-400">
            <span className="font-mono text-slate-400">{formattedTime}</span>
            <button
              onClick={() => setExpanded(!expanded)}
              className="p-1 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded transition-colors"
            >
              {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* PII Redaction Warning Banner (if event had redactions) */}
        {event.redactionCount > 0 && (
          <div className="px-3.5 py-1.5 bg-indigo-950/40 border-b border-indigo-900/30 flex items-center justify-between text-[11px] text-indigo-300">
            <div className="flex items-center space-x-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
              <span>
                <strong>{event.redactionCount} PII entity</strong> redacted before persistence:
              </span>
              <span className="font-mono text-[10px] text-indigo-200">
                {event.redactedFields.join(', ')}
              </span>
            </div>
            <span className="text-[10px] text-indigo-400/80 font-mono">Zero-leakage policy applied</span>
          </div>
        )}

        {/* Event Body Content */}
        {expanded && (
          <div className="p-3.5 space-y-3">
            {/* Special Structured View for Decision Evaluation */}
            {event.eventType === 'DECISION_EVALUATION' && event.sanitizedData?.rulesEvaluated && (
              <div className="space-y-2">
                <div className="text-[11px] font-medium text-slate-300 flex items-center justify-between">
                  <span>Policy Rule Evaluation Matrix:</span>
                  <span className="text-slate-400 text-[10px]">Observable deterministic evaluation</span>
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {event.sanitizedData.rulesEvaluated.map((rule: any, idx: number) => (
                    <div
                      key={idx}
                      className={`p-2.5 rounded-lg border text-xs flex items-start justify-between ${
                        rule.passed
                          ? 'bg-emerald-950/20 border-emerald-900/30 text-emerald-300'
                          : 'bg-rose-950/20 border-rose-900/30 text-rose-300'
                      }`}
                    >
                      <div className="space-y-0.5 pr-2">
                        <div className="font-semibold flex items-center space-x-1.5">
                          {rule.passed ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                          )}
                          <span>{rule.ruleName}</span>
                        </div>
                        <div className="text-[11px] text-slate-400">{rule.notes}</div>
                      </div>
                      <div className="text-right shrink-0 font-mono text-[11px]">
                        <div>
                          Observed: <strong className="text-slate-200">{String(rule.actualObserved)}</strong>
                        </div>
                        <div className="text-slate-400 text-[10px]">
                          Required: {String(rule.requiredCriteria)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {event.sanitizedData.observableRationale && (
                  <div className="mt-2 p-2.5 rounded-lg bg-slate-950/60 border border-slate-800 text-xs">
                    <span className="text-slate-400 text-[10px] block uppercase tracking-wider font-semibold mb-0.5">
                      Observable Evaluation Rationale:
                    </span>
                    <p className="text-slate-300 leading-relaxed">
                      {event.sanitizedData.observableRationale}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Special Structured View for Final Decision */}
            {event.eventType === 'DECISION' && (
              <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400">Formal Determination:</span>
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-bold font-mono tracking-wider ${
                      event.sanitizedData.decision === 'APPROVED'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    }`}
                  >
                    {event.sanitizedData.decision}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center justify-between">
                  <span>Confidence Score:</span>
                  <span className="font-mono text-slate-200 font-semibold">
                    {Math.round((event.sanitizedData.confidence || 1) * 100)}%
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center justify-between">
                  <span>Compliance Engine:</span>
                  <span className="font-mono text-slate-300">
                    {event.sanitizedData.complianceSignOff || 'POLICY_V2'}
                  </span>
                </div>
              </div>
            )}

            {/* Raw Sanitized JSON Payload Viewer */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span className="font-mono">Sanitized Audit Payload (PII Redacted)</span>
                <button
                  onClick={copyPayload}
                  className="flex items-center space-x-1 text-slate-400 hover:text-slate-200 transition-colors"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="p-2.5 rounded-lg bg-slate-950 border border-slate-800/80 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-48 leading-tight">
                {JSON.stringify(event.sanitizedData, null, 2)}
              </pre>
            </div>

            {/* Cryptographic Hash Chaining Metadata */}
            <div className="pt-2 border-t border-slate-800/60 flex items-center justify-between text-[10px] font-mono text-slate-500">
              <div className="flex items-center space-x-1">
                <Hash className="w-3 h-3 text-slate-500" />
                <span>Hash: <strong className="text-slate-400">{event.integrityHash}</strong></span>
              </div>
              <div>
                <span>Prev: <span className="text-slate-500">{event.previousHash}</span></span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
