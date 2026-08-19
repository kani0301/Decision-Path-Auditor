import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  SAMPLE_CUSTOMERS,
  executeInstrumentedLoanAgent,
  generateDecisionSummaryWithGemini,
  generateRegulatoryResponseWithGemini,
} from './server/agentRunner';
import { getActivePolicyRules, updatePolicyRules } from './server/policyRules';
import {
  getAuditStats,
  getSessionWithEvents,
  getStorageMode,
  initializeStorage,
  saveSessionAndEvents,
  searchSessions,
  updateSessionRegulatoryResponse,
  updateSessionSummary,
  verifySessionIntegrity,
} from './server/storage';
import {
  initializeAuthService,
  registerPortalUser,
  loginPortalUser,
  validateSessionToken,
  logoutPortalUser,
} from './server/authService';

async function startServer() {
  const app = express();
  const PORT = process.env.NODE_ENV === 'production' ? (Number(process.env.PORT) || 3000) : 3000;
  let isShuttingDown = false;

  // Middleware to reject incoming requests during graceful shutdown
  app.use((req, res, next) => {
    if (isShuttingDown && req.path.startsWith('/api/') && req.path !== '/api/health') {
      res.setHeader('Connection', 'close');
      return res.status(503).json({ error: 'Server is shutting down' });
    }
    next();
  });

  app.use(express.json());

  // Initialize storage & seed data
  await initializeStorage();
  await initializeAuthService();

  // Authentication Endpoints for Portal Users (Auditors / Compliance Officers)
  app.post('/api/auth/register', async (req, res) => {
    try {
      const { name, email, password, confirmPassword, role } = req.body;
      const result = await registerPortalUser({ name, email, password, confirmPassword, role });
      res.status(201).json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Registration failed' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const { email, password } = req.body;
      const result = await loginPortalUser({ email, password });
      res.json(result);
    } catch (err: any) {
      res.status(401).json({ error: err.message || 'Invalid credentials' });
    }
  });

  app.get('/api/auth/me', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : (req.query.token as string);

      if (!token) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const user = await validateSessionToken(token);
      if (!user) {
        return res.status(401).json({ error: 'Invalid or expired session' });
      }

      res.json({ user });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/auth/logout', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : (req.body.token as string);

      if (token) {
        await logoutPortalUser(token);
      }
      res.json({ success: true, message: 'Logged out successfully' });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // API Routes
  app.get('/api/health', (req, res) => {
    res.json({
      status: isShuttingDown ? 'shutting_down' : 'ok',
      service: 'decision-path-auditor',
      version: '2.4.0-governance',
      storageMode: getStorageMode(),
      timestamp: new Date().toISOString(),
    });
  });

  // Overview Stats
  app.get('/api/stats', async (req, res) => {
    try {
      const stats = await getAuditStats();
      res.json(stats);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Sample customers for testing
  app.get('/api/customers', (req, res) => {
    res.json(SAMPLE_CUSTOMERS);
  });

  // Policy rules
  app.get('/api/policy-rules', (req, res) => {
    res.json(getActivePolicyRules());
  });

  app.put('/api/policy-rules', (req, res) => {
    try {
      const updated = updatePolicyRules(req.body);
      res.json(updated);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // Search audit records
  app.get('/api/sessions', async (req, res) => {
    try {
      const filters = {
        sessionId: req.query.sessionId as string,
        userId: req.query.userId as string,
        status: req.query.status as string,
        searchTerm: req.query.searchTerm as string,
        startDate: req.query.startDate as string,
        endDate: req.query.endDate as string,
      };
      const sessions = await searchSessions(filters);
      res.json(sessions);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Get specific session with full reconstructed decision path (events)
  app.get('/api/sessions/:sessionId', async (req, res) => {
    try {
      const result = await getSessionWithEvents(req.params.sessionId);
      if (!result) {
        return res.status(404).json({ error: 'Audit session not found' });
      }
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Verify cryptographic integrity of decision path
  app.post('/api/sessions/:sessionId/verify', async (req, res) => {
    try {
      const result = await verifySessionIntegrity(req.params.sessionId);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Generate / Regenerate Gemini Summary
  app.post('/api/sessions/:sessionId/summary', async (req, res) => {
    try {
      const data = await getSessionWithEvents(req.params.sessionId);
      if (!data) {
        return res.status(404).json({ error: 'Audit session not found' });
      }

      const summary = await generateDecisionSummaryWithGemini(data.session, data.events);
      await updateSessionSummary(req.params.sessionId, summary);

      res.json({
        sessionId: req.params.sessionId,
        summary,
        generatedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Generate / Regenerate Gemini Regulatory Defense Response
  app.post('/api/sessions/:sessionId/regulatory-response', async (req, res) => {
    try {
      const data = await getSessionWithEvents(req.params.sessionId);
      if (!data) {
        return res.status(404).json({ error: 'Audit session not found' });
      }

      const regulatoryResponse = await generateRegulatoryResponseWithGemini(data.session, data.events);
      await updateSessionRegulatoryResponse(req.params.sessionId, regulatoryResponse);

      res.json({
        sessionId: req.params.sessionId,
        regulatoryResponse,
        generatedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Execute Live Instrumented Agent Run
  app.post('/api/agent/run', async (req, res) => {
    try {
      const { customerId, customerData, requestedAmount, loanPurpose, queryText, customRules } = req.body;

      let targetCustomer = SAMPLE_CUSTOMERS.find((c) => c.id === customerId);
      if (!targetCustomer && customerData) {
        targetCustomer = {
          id: `cust_${Date.now()}`,
          fullName: customerData.fullName || 'Test Applicant',
          email: customerData.email || 'applicant@test.org',
          phone: customerData.phone || '555-0100',
          creditScore: Number(customerData.creditScore) || 680,
          existingLoans: Number(customerData.existingLoans) || 1,
          monthlyIncome: Number(customerData.monthlyIncome) || 5000,
          monthlyDebtPayments: Number(customerData.monthlyDebtPayments) || 1200,
          employmentStatus: customerData.employmentStatus || 'EMPLOYED',
          employmentTenureMonths: Number(customerData.employmentTenureMonths) || 12,
          recentDelinquencies: Number(customerData.recentDelinquencies) || 0,
        };
      }

      if (!targetCustomer) {
        return res.status(400).json({ error: 'Invalid customer profile specified' });
      }

      const loanAmount = Number(requestedAmount) || 20000;
      const purpose = loanPurpose || 'General Personal Loan';

      const { session, events } = await executeInstrumentedLoanAgent({
        customerProfile: targetCustomer,
        requestedAmount: loanAmount,
        loanPurpose: purpose,
        queryText,
        customRules,
      });

      await saveSessionAndEvents(session, events);

      res.json({
        session,
        events,
      });
    } catch (err: any) {
      console.error('Agent execution error:', err);
      res.status(500).json({ error: err.message || 'Failed to execute agent run' });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Safe production error handling middleware
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Unhandled server error:', err?.message || err);
    if (res.headersSent) {
      return next(err);
    }
    res.status(500).json({
      error: 'An internal server error occurred',
      timestamp: new Date().toISOString(),
    });
  });

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Decision Path Auditor server running on http://0.0.0.0:${PORT}`);
  });

  // Graceful shutdown handling for Cloud Run & container environments
  const handleShutdown = (signal: string) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`[${signal}] Initiating graceful server shutdown...`);

    // Stop accepting new connections
    server.close((err) => {
      if (err) {
        console.error('Error during HTTP server close:', err);
        process.exit(1);
      }
      console.log('HTTP server closed cleanly. All active connections drained.');
      process.exit(0);
    });

    // Fallback safety timeout (10 seconds) to prevent hanging
    setTimeout(() => {
      console.error('Forced shutdown: Timed out waiting for active connections to drain.');
      process.exit(1);
    }, 10000).unref();
  };

  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
  process.on('SIGINT', () => handleShutdown('SIGINT'));
}

startServer();
