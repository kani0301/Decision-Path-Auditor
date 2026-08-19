import React, { useState, useEffect, useCallback } from 'react';
import {
  AuditEvent,
  AuditSession,
  AuditStats,
  CustomerProfile,
  PolicyRules,
  PortalUser,
  SearchFilters,
} from './types';
import { Navbar } from './components/Navbar';
import { StatsOverview } from './components/StatsOverview';
import { SessionList } from './components/SessionList';
import { DecisionTimeline } from './components/DecisionTimeline';
import { DecisionSummaryCard } from './components/DecisionSummaryCard';
import { RegulatoryDefenseCard } from './components/RegulatoryDefenseCard';
import { NewAgentRunModal } from './components/NewAgentRunModal';
import { PolicyRulesModal } from './components/PolicyRulesModal';
import { IntegrityCheckModal } from './components/IntegrityCheckModal';
import { AuthView } from './components/AuthView';
import {
  Clock,
  Sparkles,
  Landmark,
  ShieldCheck,
  Cpu,
  Layers,
  AlertCircle,
} from 'lucide-react';

export default function App() {
  // Authentication State for Portal Users
  const [currentUser, setCurrentUser] = useState<PortalUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(() => {
    return localStorage.getItem('decision_path_auth_token');
  });
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  const [stats, setStats] = useState<AuditStats | null>(null);
  const [sessions, setSessions] = useState<AuditSession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<AuditSession | null>(null);
  const [activeEvents, setActiveEvents] = useState<AuditEvent[]>([]);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [policyRules, setPolicyRules] = useState<PolicyRules>({
    minCreditScore: 700,
    maxExistingLoans: 2,
    minMonthlyIncome: 3000,
    maxDebtToIncomeRatio: 40,
    requireEmployed: true,
  });

  const [filters, setFilters] = useState<SearchFilters>({
    status: 'ALL',
    dateRange: 'ALL',
  });

  const [activeTab, setActiveTab] = useState<'timeline' | 'summary' | 'regulatory'>('timeline');
  const [loading, setLoading] = useState<boolean>(true);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Modals state
  const [isNewRunOpen, setIsNewRunOpen] = useState<boolean>(false);
  const [isPolicyModalOpen, setIsPolicyModalOpen] = useState<boolean>(false);
  const [isIntegrityModalOpen, setIsIntegrityModalOpen] = useState<boolean>(false);

  // Validate session token on mount
  useEffect(() => {
    const checkAuth = async () => {
      const storedToken = localStorage.getItem('decision_path_auth_token');
      if (!storedToken) {
        setAuthLoading(false);
        return;
      }

      try {
        const res = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${storedToken}` },
        });

        if (res.ok) {
          const data = await res.json();
          if (data.user) {
            setCurrentUser(data.user);
            setAuthToken(storedToken);
          } else {
            localStorage.removeItem('decision_path_auth_token');
            setCurrentUser(null);
            setAuthToken(null);
          }
        } else {
          localStorage.removeItem('decision_path_auth_token');
          setCurrentUser(null);
          setAuthToken(null);
        }
      } catch (err) {
        console.error('Session validation error:', err);
        localStorage.removeItem('decision_path_auth_token');
        setCurrentUser(null);
        setAuthToken(null);
      } finally {
        setAuthLoading(false);
      }
    };

    checkAuth();
  }, []);

  // Fetch stats and sessions
  const fetchOverviewData = useCallback(async (selectFirst = false) => {
    if (!currentUser) return;
    setIsRefreshing(true);
    try {
      // 1. Fetch stats
      const statsRes = await fetch('/api/stats');
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData);
      }

      // 2. Fetch policy rules
      const rulesRes = await fetch('/api/policy-rules');
      if (rulesRes.ok) {
        const rulesData = await rulesRes.json();
        setPolicyRules(rulesData);
      }

      // 3. Fetch customers
      const custRes = await fetch('/api/customers');
      if (custRes.ok) {
        const custData = await custRes.json();
        setCustomers(custData);
      }

      // 4. Fetch filtered sessions
      const params = new URLSearchParams();
      if (filters.searchTerm) params.append('searchTerm', filters.searchTerm);
      if (filters.status && filters.status !== 'ALL') params.append('status', filters.status);
      if (filters.startDate) params.append('startDate', filters.startDate);

      const sessRes = await fetch(`/api/sessions?${params.toString()}`);
      if (sessRes.ok) {
        const sessData: AuditSession[] = await sessRes.json();
        setSessions(sessData);

        if (sessData.length > 0) {
          if (selectFirst || !selectedSessionId || !sessData.some((s) => s.sessionId === selectedSessionId)) {
            setSelectedSessionId(sessData[0].sessionId);
          }
        } else {
          setActiveSession(null);
          setActiveEvents([]);
        }
      }
    } catch (err) {
      console.error('Failed to load audit overview data:', err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [filters, selectedSessionId, currentUser]);

  // Initial load when authenticated
  useEffect(() => {
    if (currentUser) {
      fetchOverviewData(true);
    }
  }, [currentUser]);

  // Filter change trigger
  useEffect(() => {
    if (currentUser) {
      fetchOverviewData(false);
    }
  }, [filters.searchTerm, filters.status, filters.dateRange, filters.startDate, currentUser]);

  // Handle successful login or registration
  const handleAuthenticated = (user: PortalUser, token: string) => {
    localStorage.setItem('decision_path_auth_token', token);
    setAuthToken(token);
    setCurrentUser(user);
    setLoading(true);
  };

  // Handle logout
  const handleLogout = async () => {
    try {
      if (authToken) {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ token: authToken }),
        });
      }
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      localStorage.removeItem('decision_path_auth_token');
      setCurrentUser(null);
      setAuthToken(null);
      setSelectedSessionId(null);
      setActiveSession(null);
      setActiveEvents([]);
    }
  };

  // Fetch full reconstructed decision path for selected session
  useEffect(() => {
    if (!selectedSessionId) {
      setActiveSession(null);
      setActiveEvents([]);
      return;
    }

    setDetailLoading(true);
    fetch(`/api/sessions/${selectedSessionId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.session) {
          setActiveSession(data.session);
          setActiveEvents(data.events || []);
        }
      })
      .catch((err) => console.error('Failed to fetch session details:', err))
      .finally(() => setDetailLoading(false));
  }, [selectedSessionId]);

  // Handle live agent run submission
  const handleRunAgent = async (payload: {
    customerId?: string;
    customerData?: Partial<CustomerProfile>;
    requestedAmount: number;
    loanPurpose: string;
    customRules?: Partial<PolicyRules>;
  }) => {
    try {
      const res = await fetch('/api/agent/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error('Agent execution failed');
      }

      const data = await res.json();
      if (data.session) {
        // Refresh session list and select new session
        await fetchOverviewData(false);
        setSelectedSessionId(data.session.sessionId);
        setActiveTab('timeline');
      }
    } catch (err) {
      console.error('Error during agent execution:', err);
    }
  };

  // Handle regenerating summary
  const handleRegenerateSummary = async (sessionId: string) => {
    try {
      const res = await fetch(`/api/sessions/${sessionId}/summary`, { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        if (activeSession) {
          setActiveSession({
            ...activeSession,
            summary: data.summary,
            summaryGeneratedAt: data.generatedAt,
          });
        }
      }
    } catch (err) {
      console.error('Failed to regenerate summary:', err);
    }
  };

  // Handle generating regulatory response
  const handleGenerateRegulatoryResponse = async (sessionId: string) => {
    try {
      const res = await fetch(`/api/sessions/${sessionId}/regulatory-response`, { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        if (activeSession) {
          setActiveSession({
            ...activeSession,
            regulatoryResponse: data.regulatoryResponse,
            regulatoryGeneratedAt: data.generatedAt,
          });
        }
      }
    } catch (err) {
      console.error('Failed to generate regulatory response:', err);
    }
  };

  // Handle updating policy rules
  const handleSavePolicyRules = async (newRules: PolicyRules) => {
    try {
      const res = await fetch('/api/policy-rules', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRules),
      });
      if (res.ok) {
        const updated = await res.json();
        setPolicyRules(updated);
      }
    } catch (err) {
      console.error('Failed to save policy rules:', err);
    }
  };

  // If checking authentication session on first load
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center font-sans space-y-4">
        <div className="w-10 h-10 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-slate-400 font-mono">Authenticating Governance Session...</p>
      </div>
    );
  }

  // If unauthenticated, show professional Login / Sign Up portal
  if (!currentUser) {
    return <AuthView onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans antialiased selection:bg-blue-600 selection:text-white">
      {/* Top Navigation */}
      <Navbar
        onOpenNewRun={() => setIsNewRunOpen(true)}
        onOpenPolicyModal={() => setIsPolicyModalOpen(true)}
        onRefresh={() => fetchOverviewData(false)}
        isRefreshing={isRefreshing}
        currentUser={currentUser}
        onLogout={handleLogout}
      />

      {/* Main Workspace Body */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 w-full space-y-6">
        {/* Section A: Overview Stats */}
        <StatsOverview stats={stats} loading={loading} />

        {/* Two-Column Master/Detail Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Search & Session List (4 cols) */}
          <div className="lg:col-span-4">
            <SessionList
              sessions={sessions}
              selectedSessionId={selectedSessionId}
              onSelectSession={(id) => setSelectedSessionId(id)}
              filters={filters}
              onFilterChange={setFilters}
              loading={loading}
            />
          </div>

          {/* Right Column: Reconstructed Decision Path & Audit Review (8 cols) */}
          <div className="lg:col-span-8 space-y-4">
            {detailLoading ? (
              <div className="bg-slate-900 rounded-xl p-12 border border-slate-800 text-center space-y-3 animate-pulse">
                <div className="w-10 h-10 mx-auto border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                <p className="text-xs text-slate-400">Reconstructing observable decision path...</p>
              </div>
            ) : activeSession ? (
              <div className="space-y-4">
                {/* View Tabs */}
                <div className="flex items-center justify-between bg-slate-900 p-1.5 rounded-xl border border-slate-800">
                  <div className="flex items-center space-x-1">
                    <button
                      id="tab-btn-timeline"
                      onClick={() => setActiveTab('timeline')}
                      className={`flex items-center space-x-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                        activeTab === 'timeline'
                          ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>Decision Path Timeline</span>
                    </button>

                    <button
                      id="tab-btn-summary"
                      onClick={() => setActiveTab('summary')}
                      className={`flex items-center space-x-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                        activeTab === 'summary'
                          ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-blue-300" />
                      <span>Summary & Details</span>
                    </button>

                    <button
                      id="tab-btn-regulatory"
                      onClick={() => setActiveTab('regulatory')}
                      className={`flex items-center space-x-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                        activeTab === 'regulatory'
                          ? 'bg-purple-600 text-white shadow-sm shadow-purple-600/30'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      <Landmark className="w-3.5 h-3.5 text-purple-300" />
                      <span>Regulatory Defense</span>
                    </button>
                  </div>

                  <div className="hidden sm:flex items-center space-x-2 text-[11px] text-slate-400 pr-2">
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Observable Trail Chained</span>
                  </div>
                </div>

                {/* Tab Content Panes */}
                {activeTab === 'timeline' && (
                  <DecisionTimeline
                    session={activeSession}
                    events={activeEvents}
                    onVerifyIntegrity={() => setIsIntegrityModalOpen(true)}
                  />
                )}

                {activeTab === 'summary' && (
                  <DecisionSummaryCard
                    session={activeSession}
                    events={activeEvents}
                    onRegenerateSummary={handleRegenerateSummary}
                  />
                )}

                {activeTab === 'regulatory' && (
                  <RegulatoryDefenseCard
                    session={activeSession}
                    events={activeEvents}
                    onGenerateRegulatoryResponse={handleGenerateRegulatoryResponse}
                  />
                )}
              </div>
            ) : (
              <div className="bg-slate-900 rounded-xl p-12 border border-slate-800 text-center space-y-3">
                <AlertCircle className="w-8 h-8 text-slate-500 mx-auto" />
                <h3 className="text-sm font-semibold text-slate-300">No Session Selected</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Select an audit record from the left list or launch a new agent run to reconstruct the decision path.
                </p>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Modals */}
      <NewAgentRunModal
        isOpen={isNewRunOpen}
        onClose={() => setIsNewRunOpen(false)}
        onRunAgent={handleRunAgent}
        customers={customers}
      />

      <PolicyRulesModal
        isOpen={isPolicyModalOpen}
        onClose={() => setIsPolicyModalOpen(false)}
        rules={policyRules}
        onSaveRules={handleSavePolicyRules}
      />

      <IntegrityCheckModal
        isOpen={isIntegrityModalOpen}
        onClose={() => setIsIntegrityModalOpen(false)}
        session={activeSession}
      />
    </div>
  );
}
