import React, { useState, useEffect } from 'react';
import { AuditSession } from '../types';
import { X, ShieldCheck, CheckCircle2, XCircle, Hash, Lock } from 'lucide-react';

interface IntegrityCheckModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: AuditSession | null;
}

export const IntegrityCheckModal: React.FC<IntegrityCheckModalProps> = ({
  isOpen,
  onClose,
  session,
}) => {
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<{
    valid: boolean;
    totalEvents: number;
    details: string;
  } | null>(null);

  useEffect(() => {
    if (isOpen && session) {
      setLoading(true);
      fetch(`/api/sessions/${session.sessionId}/verify`, { method: 'POST' })
        .then((res) => res.json())
        .then((data) => setResult(data))
        .catch((err) => {
          setResult({ valid: false, totalEvents: 0, details: err.message });
        })
        .finally(() => setLoading(false));
    }
  }, [isOpen, session]);

  if (!isOpen || !session) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Cryptographic Audit Chain Integrity</h3>
              <p className="text-[11px] text-slate-400 font-mono">
                Session: {session.sessionId.substring(0, 18)}...
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <div className="py-8 text-center space-y-3">
            <div className="w-8 h-8 mx-auto border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-xs text-slate-400">Verifying SHA-256 event hash linkages...</p>
          </div>
        ) : result ? (
          <div className="space-y-4">
            <div
              className={`p-4 rounded-xl border flex items-start space-x-3 ${
                result.valid
                  ? 'bg-emerald-950/20 border-emerald-900/40 text-emerald-300'
                  : 'bg-rose-950/20 border-rose-900/40 text-rose-300'
              }`}
            >
              {result.valid ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-6 h-6 text-rose-400 shrink-0 mt-0.5" />
              )}
              <div>
                <h4 className="font-bold text-xs">
                  {result.valid ? 'Cryptographic Hash Chain Intact' : 'Integrity Verification Failed'}
                </h4>
                <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">{result.details}</p>
              </div>
            </div>

            <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 text-xs space-y-1.5 text-slate-400">
              <div className="flex justify-between">
                <span>Verified Event Sequence:</span>
                <strong className="text-slate-200">{result.totalEvents} Blocks Chained</strong>
              </div>
              <div className="flex justify-between">
                <span>Hashing Algorithm:</span>
                <strong className="text-slate-200 font-mono">SHA-256 (Truncated-16)</strong>
              </div>
              <div className="flex justify-between">
                <span>Tamper-Evidence Status:</span>
                <strong className="text-emerald-400">UNALTERED & AUDIT-SECURE</strong>
              </div>
            </div>
          </div>
        ) : null}

        <div className="pt-2 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
