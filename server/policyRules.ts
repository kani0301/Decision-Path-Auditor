import { CustomerProfile, DecisionEvaluationData, PolicyRules, RuleEvaluationItem } from '../src/types';

export const DEFAULT_POLICY_RULES: PolicyRules = {
  minCreditScore: 700,
  maxExistingLoans: 2,
  minMonthlyIncome: 3000,
  maxDebtToIncomeRatio: 40, // percentage
  requireEmployed: true,
};

let currentPolicyRules: PolicyRules = { ...DEFAULT_POLICY_RULES };

export function getActivePolicyRules(): PolicyRules {
  return { ...currentPolicyRules };
}

export function updatePolicyRules(newRules: Partial<PolicyRules>): PolicyRules {
  currentPolicyRules = {
    ...currentPolicyRules,
    ...newRules,
  };
  return { ...currentPolicyRules };
}

/**
 * Evaluates a customer profile against explicit observable policy rules.
 * Produces structured, auditable criteria and observable rationale without hidden chain-of-thought.
 */
export function evaluateLoanEligibility(
  profile: Partial<CustomerProfile>,
  requestedAmount: number,
  policy: PolicyRules = currentPolicyRules
): DecisionEvaluationData {
  const rulesEvaluated: RuleEvaluationItem[] = [];
  const secondaryReasons: string[] = [];

  const creditScore = profile.creditScore ?? 0;
  const existingLoans = profile.existingLoans ?? 0;
  const monthlyIncome = profile.monthlyIncome ?? 0;
  const monthlyDebt = profile.monthlyDebtPayments ?? 0;
  const employmentStatus = profile.employmentStatus ?? 'UNEMPLOYED';

  // Rule 1: Minimum Credit Score
  const creditScorePassed = creditScore >= policy.minCreditScore;
  rulesEvaluated.push({
    ruleId: 'RULE_CREDIT_SCORE',
    ruleName: 'Minimum Credit Score Requirement',
    requiredCriteria: `>= ${policy.minCreditScore}`,
    actualObserved: creditScore,
    passed: creditScorePassed,
    criticality: 'CRITICAL',
    notes: creditScorePassed
      ? `Credit score of ${creditScore} meets or exceeds required threshold of ${policy.minCreditScore}.`
      : `Credit score of ${creditScore} is ${policy.minCreditScore - creditScore} points below mandatory threshold of ${policy.minCreditScore}.`,
  });

  // Rule 2: Maximum Existing Active Loans
  const existingLoansPassed = existingLoans <= policy.maxExistingLoans;
  rulesEvaluated.push({
    ruleId: 'RULE_MAX_ACTIVE_LOANS',
    ruleName: 'Maximum Concurrent Active Loans',
    requiredCriteria: `<= ${policy.maxExistingLoans}`,
    actualObserved: existingLoans,
    passed: existingLoansPassed,
    criticality: 'CRITICAL',
    notes: existingLoansPassed
      ? `Current loan count (${existingLoans}) is within acceptable exposure limit of ${policy.maxExistingLoans}.`
      : `Applicant has ${existingLoans} active loans, exceeding maximum allowable concurrent loans (${policy.maxExistingLoans}).`,
  });

  // Rule 3: Minimum Monthly Income
  const incomePassed = monthlyIncome >= policy.minMonthlyIncome;
  rulesEvaluated.push({
    ruleId: 'RULE_MIN_MONTHLY_INCOME',
    ruleName: 'Minimum Stated Monthly Income',
    requiredCriteria: `>= $${policy.minMonthlyIncome.toLocaleString()}`,
    actualObserved: `$${monthlyIncome.toLocaleString()}`,
    passed: incomePassed,
    criticality: 'CRITICAL',
    notes: incomePassed
      ? `Monthly income of $${monthlyIncome.toLocaleString()} satisfies baseline threshold ($${policy.minMonthlyIncome.toLocaleString()}).`
      : `Monthly income of $${monthlyIncome.toLocaleString()} is below required minimum of $${policy.minMonthlyIncome.toLocaleString()}.`,
  });

  // Rule 4: Debt to Income (DTI) Ratio
  const calculatedDti = monthlyIncome > 0 ? Math.round((monthlyDebt / monthlyIncome) * 100) : 100;
  const dtiPassed = calculatedDti <= policy.maxDebtToIncomeRatio;
  rulesEvaluated.push({
    ruleId: 'RULE_MAX_DEBT_TO_INCOME',
    ruleName: 'Debt-to-Income (DTI) Capacity',
    requiredCriteria: `<= ${policy.maxDebtToIncomeRatio}%`,
    actualObserved: `${calculatedDti}%`,
    passed: dtiPassed,
    criticality: 'CRITICAL',
    notes: dtiPassed
      ? `Debt-to-income ratio of ${calculatedDti}% is below maximum cap of ${policy.maxDebtToIncomeRatio}%.`
      : `Debt-to-income ratio of ${calculatedDti}% exceeds maximum allowable threshold of ${policy.maxDebtToIncomeRatio}%.`,
  });

  // Rule 5: Employment Status
  const isEmployed = employmentStatus === 'EMPLOYED' || employmentStatus === 'SELF_EMPLOYED' || employmentStatus === 'RETIRED';
  const employmentPassed = !policy.requireEmployed || isEmployed;
  rulesEvaluated.push({
    ruleId: 'RULE_EMPLOYMENT_VERIFICATION',
    ruleName: 'Employment Status Verification',
    requiredCriteria: policy.requireEmployed ? 'EMPLOYED / SELF_EMPLOYED / RETIRED' : 'ANY',
    actualObserved: employmentStatus,
    passed: employmentPassed,
    criticality: 'SECONDARY',
    notes: employmentPassed
      ? `Employment verification satisfied (${employmentStatus}).`
      : `Employment status (${employmentStatus}) does not meet continuous income verification requirement.`,
  });

  // Calculate overall determination
  const failedCritical = rulesEvaluated.filter((r) => !r.passed && r.criticality === 'CRITICAL');
  const failedSecondary = rulesEvaluated.filter((r) => !r.passed && r.criticality === 'SECONDARY');

  const overallPassed = failedCritical.length === 0 && failedSecondary.length === 0;

  let primaryReason = '';
  let observableRationale = '';
  let confidenceScore = 1.0;

  if (overallPassed) {
    primaryReason = 'All mandatory creditworthiness, debt-to-income, and employment thresholds successfully satisfied.';
    observableRationale = `Applicant satisfies all ${rulesEvaluated.length} evaluated policy rules. Credit score (${creditScore} >= ${policy.minCreditScore}) and DTI (${calculatedDti}% <= ${policy.maxDebtToIncomeRatio}%) confirm eligibility for requested $${requestedAmount.toLocaleString()} loan.`;
    confidenceScore = 0.98;
  } else {
    const failedDescriptions = [...failedCritical, ...failedSecondary].map((r) => `${r.ruleName} (${r.notes})`);
    primaryReason = failedCritical.length > 0 ? failedCritical[0].notes || failedCritical[0].ruleName : failedSecondary[0].notes || failedSecondary[0].ruleName;
    secondaryReasons.push(...failedDescriptions.slice(1));
    observableRationale = `Application failed ${failedCritical.length + failedSecondary.length} policy criteria. Primary disqualifier: ${primaryReason}`;
    confidenceScore = 0.96;
  }

  return {
    evaluationType: 'POLICY_RULE_ENGINE',
    rulesEvaluated,
    overallPassed,
    primaryReason,
    secondaryReasons,
    confidenceScore,
    observableRationale,
  };
}
