import React, { useState, useEffect } from 'react';
import { PolicyRules } from '../types';
import { X, SlidersHorizontal, CheckCircle2, RotateCcw } from 'lucide-react';

interface PolicyRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  rules: PolicyRules;
  onSaveRules: (newRules: PolicyRules) => Promise<void>;
}

export const PolicyRulesModal: React.FC<PolicyRulesModalProps> = ({
  isOpen,
  onClose,
  rules,
  onSaveRules,
}) => {
  const [formData, setFormData] = useState<PolicyRules>(rules);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFormData(rules);
  }, [rules, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveRules(formData);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setFormData({
      minCreditScore: 700,
      maxExistingLoans: 2,
      minMonthlyIncome: 3000,
      maxDebtToIncomeRatio: 40,
      requireEmployed: true,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Configurable Policy Rules</h3>
              <p className="text-xs text-slate-400">
                Explicit observable criteria evaluated during automated agent decisioning
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-3">
            {/* Rule 1: Min Credit Score */}
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Minimum Credit Score Threshold
              </label>
              <input
                type="number"
                min="300"
                max="850"
                value={formData.minCreditScore}
                onChange={(e) => setFormData({ ...formData, minCreditScore: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white font-mono"
              />
              <span className="text-[11px] text-slate-500 mt-0.5 block">
                Applicants with credit score below this threshold will fail mandatory qualification. (e.g. 700)
              </span>
            </div>

            {/* Rule 2: Max Existing Loans */}
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Maximum Active Concurrent Loans
              </label>
              <input
                type="number"
                min="0"
                max="10"
                value={formData.maxExistingLoans}
                onChange={(e) => setFormData({ ...formData, maxExistingLoans: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white font-mono"
              />
              <span className="text-[11px] text-slate-500 mt-0.5 block">
                Maximum acceptable open credit trade lines (e.g. 2 loans max).
              </span>
            </div>

            {/* Rule 3: Min Monthly Income */}
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Minimum Monthly Income ($)
              </label>
              <input
                type="number"
                min="500"
                step="500"
                value={formData.minMonthlyIncome}
                onChange={(e) => setFormData({ ...formData, minMonthlyIncome: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white font-mono"
              />
              <span className="text-[11px] text-slate-500 mt-0.5 block">
                Baseline stated monthly income required for debt service (e.g. $3,000).
              </span>
            </div>

            {/* Rule 4: Max Debt to Income Ratio */}
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Maximum Debt-to-Income (DTI) Ratio (%)
              </label>
              <input
                type="number"
                min="10"
                max="80"
                value={formData.maxDebtToIncomeRatio}
                onChange={(e) => setFormData({ ...formData, maxDebtToIncomeRatio: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white font-mono"
              />
              <span className="text-[11px] text-slate-500 mt-0.5 block">
                Maximum percentage of monthly gross income committed to debt (e.g. 40%).
              </span>
            </div>

            {/* Rule 5: Require Employment */}
            <div className="flex items-center space-x-2 pt-1">
              <input
                type="checkbox"
                id="check-employment"
                checked={formData.requireEmployed}
                onChange={(e) => setFormData({ ...formData, requireEmployed: e.target.checked })}
                className="rounded border-slate-800 text-blue-600 focus:ring-0 w-4 h-4 bg-slate-950"
              />
              <label htmlFor="check-employment" className="text-xs font-medium text-slate-300">
                Require Active Employment or Verified Continuous Income
              </label>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="flex items-center space-x-1 px-3 py-2 text-xs font-medium text-slate-400 hover:text-slate-200"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>

            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                id="btn-save-policy-rules"
                type="submit"
                disabled={saving}
                className="flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white shadow-md transition-all"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{saving ? 'Updating...' : 'Save Policy Changes'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
