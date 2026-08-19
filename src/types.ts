export type EventType =
  | 'INPUT_RECEIVED'
  | 'CONTEXT_RETRIEVED'
  | 'TOOL_CALL'
  | 'TOOL_RESPONSE'
  | 'DECISION_EVALUATION'
  | 'DECISION'
  | 'FINAL_OUTPUT';

export type DecisionStatus = 'APPROVED' | 'REJECTED' | 'FLAGGED_FOR_MANUAL_REVIEW';

export interface AuditEvent {
  eventId: string;
  sessionId: string;
  userId: string;
  timestamp: string;
  sequenceNumber: number;
  eventType: EventType;
  toolName?: string;
  toolParameters?: Record<string, any>;
  sanitizedData: any;
  redactionCount: number;
  redactedFields: string[];
  integrityHash: string;
  previousHash: string;
}

export interface RuleEvaluationItem {
  ruleId: string;
  ruleName: string;
  requiredCriteria: string | number | boolean;
  actualObserved: string | number | boolean;
  passed: boolean;
  criticality: 'CRITICAL' | 'SECONDARY';
  notes?: string;
}

export interface DecisionEvaluationData {
  evaluationType: 'POLICY_RULE_ENGINE';
  rulesEvaluated: RuleEvaluationItem[];
  overallPassed: boolean;
  primaryReason: string;
  secondaryReasons?: string[];
  confidenceScore: number;
  observableRationale: string;
}

export interface PolicyRules {
  minCreditScore: number;
  maxExistingLoans: number;
  minMonthlyIncome: number;
  maxDebtToIncomeRatio: number;
  requireEmployed: boolean;
}

export interface AuditSession {
  sessionId: string;
  userId: string;
  applicantRefMasked: string;
  agentName: string;
  agentVersion: string;
  queryInput: string;
  requestedAmount: number;
  loanPurpose: string;
  startTime: string;
  endTime: string;
  status: DecisionStatus;
  primaryReason: string;
  eventsCount: number;
  toolCallsCount: number;
  piiRedactionsCount: number;
  policyRulesApplied: PolicyRules;
  summary?: string;
  summaryGeneratedAt?: string;
  regulatoryResponse?: string;
  regulatoryGeneratedAt?: string;
  events?: AuditEvent[];
}

export interface CustomerProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  nationalIdMasked?: string;
  creditScore: number;
  existingLoans: number;
  monthlyIncome: number;
  monthlyDebtPayments: number;
  employmentStatus: 'EMPLOYED' | 'SELF_EMPLOYED' | 'UNEMPLOYED' | 'RETIRED';
  employmentTenureMonths: number;
  recentDelinquencies: number;
}

export interface AuditStats {
  totalSessions: number;
  totalDecisions: number;
  approvedCount: number;
  rejectedCount: number;
  flaggedCount: number;
  totalToolCalls: number;
  totalPiiRedactions: number;
  complianceRate: number;
}

export interface SearchFilters {
  sessionId?: string;
  userId?: string;
  status?: string;
  dateRange?: string;
  startDate?: string;
  endDate?: string;
  searchTerm?: string;
}

export interface PortalUser {
  id: string;
  name: string;
  email: string;
  role: 'AUDITOR' | 'COMPLIANCE_OFFICER' | 'ADMIN';
  createdAt: string;
}

