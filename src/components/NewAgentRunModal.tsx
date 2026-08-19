import React, { useState, useEffect } from 'react';
import { CustomerProfile, PolicyRules } from '../types';
import {
  X,
  Cpu,
  User,
  DollarSign,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Play,
  Layers,
  Sparkles,
} from 'lucide-react';

interface NewAgentRunModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRunAgent: (payload: {
    customerId?: string;
    customerData?: Partial<CustomerProfile>;
    requestedAmount: number;
    loanPurpose: string;
    customRules?: Partial<PolicyRules>;
  }) => Promise<void>;
  customers: CustomerProfile[];
}

export const NewAgentRunModal: React.FC<NewAgentRunModalProps> = ({
  isOpen,
  onClose,
  onRunAgent,
  customers,
}) => {
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('cust_rahul');
  const [isCustomApplicant, setIsCustomApplicant] = useState<boolean>(false);
  const [requestedAmount, setRequestedAmount] = useState<number>(20000);
  const [loanPurpose, setLoanPurpose] = useState<string>('Home Improvement');

  // Custom Applicant State
  const [customData, setCustomData] = useState<Partial<CustomerProfile>>({
    fullName: 'Jordan Lee',
    email: 'jordan.lee@example.com',
    phone: '555-0199',
    creditScore: 685,
    existingLoans: 1,
    monthlyIncome: 5500,
    monthlyDebtPayments: 1800,
    employmentStatus: 'EMPLOYED',
  });

  const [executing, setExecuting] = useState(false);
  const [executionStep, setExecutionStep] = useState<string>('');

  useEffect(() => {
    if (customers.length > 0 && !selectedCustomerId) {
      setSelectedCustomerId(customers[0].id);
    }
  }, [customers]);

  if (!isOpen) return null;

  const currentCustomer = customers.find((c) => c.id === selectedCustomerId) || customers[0];

  const handleExecute = async () => {
    setExecuting(true);
    setExecutionStep('1/5 Ingesting input query & policy context...');

    setTimeout(() => setExecutionStep('2/5 Invoking customer_profile_lookup tool...'), 400);
    setTimeout(() => setExecutionStep('3/5 Redacting PII & calling credit_bureau_verification...'), 800);
    setTimeout(() => setExecutionStep('4/5 Evaluating observable policy criteria matrix...'), 1200);
    setTimeout(() => setExecutionStep('5/5 Formulating final decision & synthesizing Gemini summary...'), 1600);

    try {
      await onRunAgent({
        customerId: isCustomApplicant ? undefined : selectedCustomerId,
        customerData: isCustomApplicant ? customData : undefined,
        requestedAmount,
        loanPurpose,
      });
      onClose();
    } catch (err) {
      console.error('Execution failed:', err);
    } finally {
      setExecuting(false);
      setExecutionStep('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150 relative">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <Cpu className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Execute Instrumented Agent Run</h3>
              <p className="text-xs text-slate-400">
                Simulates real-time Loan Eligibility Agent execution with automated PII redaction
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={executing}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Applicant Selection Tabs */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Select Applicant Scenario
            </label>
            <div className="flex space-x-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setIsCustomApplicant(false)}
                className={`px-3 py-1 rounded-md font-medium transition-colors ${
                  !isCustomApplicant ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Sample Profiles
              </button>
              <button
                type="button"
                onClick={() => setIsCustomApplicant(true)}
                className={`px-3 py-1 rounded-md font-medium transition-colors ${
                  isCustomApplicant ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Custom Data
              </button>
            </div>
          </div>

          {!isCustomApplicant ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {customers.map((c) => {
                const isSelected = c.id === selectedCustomerId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCustomerId(c.id)}
                    className={`p-3 text-left rounded-xl border transition-all ${
                      isSelected
                        ? 'bg-blue-950/40 border-blue-500 text-blue-200 shadow-sm'
                        : 'bg-slate-950/40 border-slate-800 hover:bg-slate-800/40 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-xs text-white">{c.fullName}</span>
                      <span
                        className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                          c.creditScore >= 700
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        Score: {c.creditScore}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Loans: <strong>{c.existingLoans}</strong> • Income: ${c.monthlyIncome.toLocaleString()}/mo
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 p-3.5 bg-slate-950/60 rounded-xl border border-slate-800 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Full Name (Will be PII-redacted)</label>
                <input
                  type="text"
                  value={customData.fullName || ''}
                  onChange={(e) => setCustomData({ ...customData, fullName: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Email (Will be PII-redacted)</label>
                <input
                  type="email"
                  value={customData.email || ''}
                  onChange={(e) => setCustomData({ ...customData, email: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Credit Score</label>
                <input
                  type="number"
                  value={customData.creditScore || 650}
                  onChange={(e) => setCustomData({ ...customData, creditScore: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Existing Active Loans</label>
                <input
                  type="number"
                  value={customData.existingLoans || 0}
                  onChange={(e) => setCustomData({ ...customData, existingLoans: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Monthly Income ($)</label>
                <input
                  type="number"
                  value={customData.monthlyIncome || 4000}
                  onChange={(e) => setCustomData({ ...customData, monthlyIncome: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Monthly Debt Obligations ($)</label>
                <input
                  type="number"
                  value={customData.monthlyDebtPayments || 1000}
                  onChange={(e) => setCustomData({ ...customData, monthlyDebtPayments: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-white"
                />
              </div>
            </div>
          )}
        </div>

        {/* Loan Request Details */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">Requested Loan Amount ($)</label>
            <input
              type="number"
              value={requestedAmount}
              onChange={(e) => setRequestedAmount(Number(e.target.value))}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">Loan Purpose</label>
            <select
              value={loanPurpose}
              onChange={(e) => setLoanPurpose(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-blue-500"
            >
              <option value="Home Improvement">Home Improvement</option>
              <option value="Debt Consolidation">Debt Consolidation</option>
              <option value="Vehicle Purchase">Vehicle Purchase</option>
              <option value="Small Business Working Capital">Small Business Capital</option>
              <option value="Medical Expenses">Medical Expenses</option>
              <option value="Education Loan">Education Loan</option>
            </select>
          </div>
        </div>

        {/* Governance Assurance Notice */}
        <div className="p-3 bg-indigo-950/30 border border-indigo-900/30 rounded-xl flex items-start space-x-2 text-[11px] text-indigo-300">
          <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
          <span>
            <strong>Instrumented Wrapper Active:</strong> All raw PII (names, emails, phone numbers) will be intercepted and sanitized before persistence. Only observable evaluation steps will be captured.
          </span>
        </div>

        {/* Action Button & Live Progress */}
        <div className="pt-2">
          {executing && (
            <div className="mb-3 p-3 bg-blue-950/40 border border-blue-900/40 rounded-xl flex items-center space-x-2.5 text-xs text-blue-300 animate-pulse">
              <Sparkles className="w-4 h-4 text-blue-400 animate-spin" />
              <span>{executionStep}</span>
            </div>
          )}

          <div className="flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              disabled={executing}
              className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              id="btn-confirm-agent-run"
              type="button"
              onClick={handleExecute}
              disabled={executing}
              className="flex items-center space-x-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/30 transition-all disabled:opacity-50 active:scale-95"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{executing ? 'Executing Run...' : 'Launch Agent Execution'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
