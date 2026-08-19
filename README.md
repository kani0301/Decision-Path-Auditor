# Decision Path Auditor

> **Observable AI Governance & Cryptographic Audit Trails for Autonomous Agent Decision Workflows**

Decision Path Auditor is an enterprise-grade AI governance and auditability platform designed to observe, record, reconstruct, and cryptographically verify multi-step autonomous agent decisions in high-stakes domains such as credit underwriting, compliance, and automated risk management.

---

## Architecture & Workflow

Decision Path Auditor instruments AI agents with a strict **`RETRIEVE → REASON → DECIDE`** cognitive pipeline, eliminating black-box opacity and establishing an immutable, tamper-evident record of all inputs, tool interactions, intermediate evaluations, and final determinations.

```
                  ┌─────────────────────────────────────────────────────────┐
                  │                 AUTONOMOUS AGENT RUN                    │
                  └───────────────────────────┬─────────────────────────────┘
                                              │
                                              ▼
┌──────────────────┐               ┌──────────────────────┐               ┌──────────────────┐
│  1. RETRIEVE     │               │   2. REASON & EVAL   │               │   3. DECIDE      │
│                  │               │                      │               │                  │
│ • Fetch Profile  │ ────────────> │ • Apply Policy Rules │ ────────────> │ • Determine Pass │
│ • Credit Bureau  │               │ • Compute DTI Ratios │               │   / Reject State │
│ • Debt Inquiries │               │ • Check Tenure/Flags │               │ • Adverse Action │
└─────────┬────────┘               └──────────┬───────────┘               └─────────┬────────┘
          │                                   │                                     │
          └───────────────────────────────────┼─────────────────────────────────────┘
                                              │
                                              ▼
                        ┌───────────────────────────────────────────┐
                        │          PII REDACTION FIREWALL           │
                        │ (Recursive Regex + Key-Level Sanitization)│
                        └─────────────────────┬─────────────────────┘
                                              │
                                              ▼
                        ┌───────────────────────────────────────────┐
                        │      CRYPTOGRAPHIC AUDIT EVENT CHAIN      │
                        │    SHA-256 Hash Chained & Timestamped     │
                        └─────────────────────┬─────────────────────┘
                                              │
                         ┌────────────────────┴────────────────────┐
                         ▼                                         ▼
             ┌─────────────────────────┐               ┌─────────────────────────┐
             │   Local JSON Storage    │               │  Google Cloud Firestore │
             │  (Zero-Config / Dev)    │               │  (Multi-Instance Cloud) │
             └─────────────────────────┘               └─────────────────────────┘
```

---

## Key Features

### 1. Observable Decision Path Reconstruction
Every agent execution sequence produces an ordered series of 7 structured, observable audit event types:
1. `INPUT_RECEIVED`: Initial applicant request, requested principal, and loan purpose.
2. `CONTEXT_RETRIEVED`: Base profile ingestion and metadata verification.
3. `TOOL_CALL`: Explicit tool invocations (`customer_profile_lookup`, `credit_bureau_verification`, `dti_calculator`).
4. `TOOL_RESPONSE`: Exact payload returned by external services and data providers.
5. `DECISION_EVALUATION`: Metric-by-metric rule matrix checks against compliance policy thresholds.
6. `DECISION`: Terminal outcome (`APPROVED`, `REJECTED`, or `FLAGGED`).
7. `FINAL_OUTPUT`: Synthesized applicant response and adverse action disclosures.

### 2. SHA-256 Cryptographic Hash Chaining & Tamper Detection
Each audit event is cryptographically linked to its predecessor using SHA-256 hash chaining:
$$\text{Hash}_n = \text{SHA256}(\text{Seq}_n \parallel \text{Timestamp}_n \parallel \text{Type}_n \parallel \text{Data}_n \parallel \text{Hash}_{n-1})$$
* **Genesis Anchor**: Anchored to root hash `0000000000000000`.
* **Instant Verification**: Recalculates the complete hash chain from genesis to head, pinpointing the exact event sequence number if any field or payload was mutated post-execution.

### 3. Multi-Layer PII Redaction
Confidential data is sanitized before reaching persistence layers and before LLM context generation:
* **Pattern Matching**: Automatically masks emails, phone numbers, credit card sequences, and national identification numbers (SSNs/PANs).
* **Key-Level Sanitization**: Recursively scrubs sensitive profile keys (`fullName`, `ssn`, `taxId`, `rawPhone`, `directIdentifiers`).

### 4. Deterministic Policy Rule Engine
Evaluates underwriting criteria against configurable enterprise policy boundaries:
* **Minimum Credit Score** (e.g., $\ge 700$)
* **Maximum Debt-to-Income (DTI) Ratio** (e.g., $\le 40\%$)
* **Minimum Monthly Income** (e.g., $\ge \$3,000$)
* **Maximum Active Loans** (e.g., $\le 2$)
* **Employment & Delinquency Constraints**

### 5. Grounded Intelligence & Regulatory Defense
* **Google Gemini Integration**: Uses `@google/genai` (`gemini-2.5-flash` with automatic fallback to `gemini-2.0-flash`) to generate human-readable decision narratives and statutory adverse-action defense notices strictly grounded in recorded audit evidence.
* **Deterministic Offline Fallback**: If LLM services are offline or credentials are not provided, an embedded rule-grounded generator synthesizes comprehensive audit summaries and regulatory notices without downtime.

### 6. Interactive Governance Dashboard
* **Real-time Analytics**: Tracks total sessions, approval/rejection rates, tool call volume, and cumulative PII redactions.
* **Multi-Facet Search & Filtering**: Instant lookup across session IDs, customer identifiers, decision states, and date ranges.
* **Policy Rule Simulator**: Live adjustment and simulation of underwriting policy criteria.

---

## Tech Stack

* **Frontend**: React 19, Tailwind CSS v4, Lucide Icons, Motion Animations
* **Backend**: Node.js, Express, TypeScript, `tsx`
* **AI & LLM**: Google Gemini API via `@google/genai`
* **Security & Crypto**: Node.js `crypto` (SHA-256 hash chains)
* **Storage Engines**:
  * Local File Storage (`LocalStorageAdapter` with atomic writes to `data/audit_store.json`)
  * Cloud Storage (`FirestoreStorageAdapter` with Google Cloud Firestore)
* **Build & Containerization**: Vite, esbuild, Docker (Alpine Multi-Stage)

---

## Getting Started

### Prerequisites
* Node.js 20+
* npm or yarn

### Installation
```bash
# Clone the repository
git clone https://github.com/your-username/decision-path-auditor.git
cd decision-path-auditor

# Install dependencies
npm install
```

### Environment Configuration
Copy the example environment file and configure optional credentials:
```bash
cp .env.example .env
```

| Variable | Description | Default |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | *(Optional)* Google Gemini API key for AI summaries. | `""` *(uses deterministic fallback)* |
| `PORT` | HTTP port for server binding. | `3000` |
| `APP_URL` | Base URL of the deployment. | `http://localhost:3000` |
| `STORAGE_MODE` | Persistence adapter: `local` or `firestore`. | `local` |
| `GOOGLE_CLOUD_PROJECT` | Google Cloud Project ID (when using Firestore). | `""` |
| `FIRESTORE_DATABASE_ID` | Firestore database identifier. | `(default)` |

---

## Running the Application

### Development Mode
Starts the full-stack application with Vite middleware and hot module loading:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### Type Checking & Linting
```bash
npm run lint
```

### Production Build
Compiles frontend assets into `dist/` and bundles the backend server into a standalone `dist/server.cjs` via `esbuild`:
```bash
npm run build
```

### Production Execution
```bash
npm start
```

---

## API Reference

### Health & Observability
* `GET /api/health`: Server status, active storage mode, and build version.
* `GET /api/stats`: Aggregate governance metrics and compliance statistics.

### Sessions & Audit Trails
* `GET /api/sessions`: List audit sessions with optional filtering (`status`, `searchTerm`, `startDate`).
* `GET /api/sessions/:sessionId`: Reconstruct complete decision path and event sequence for a session.
* `POST /api/sessions/:sessionId/verify`: Recalculate and cryptographically verify the SHA-256 hash chain.
* `POST /api/sessions/:sessionId/summary`: Generate an evidence-grounded decision explanation.
* `POST /api/sessions/:sessionId/regulatory-response`: Generate statutory adverse-action defense documentation.

### Agent Execution & Policy
* `POST /api/agent/run`: Execute a live instrumented loan underwriting run.
* `GET /api/policy-rules`: Retrieve active policy rule parameters.
* `POST /api/policy-rules`: Update policy rule thresholds in real time.
* `GET /api/customers`: Retrieve available applicant profiles for scenario testing.

---

## Deployment

### Docker Deployment
Build and run the containerized application:
```bash
# Build Docker image
docker build -t decision-path-auditor .

# Run container
docker run -p 3000:3000 \
  -e STORAGE_MODE=local \
  -e GEMINI_API_KEY="your_api_key_here" \
  decision-path-auditor
```

### Google Cloud Run Deployment
Decision Path Auditor is optimized for Google Cloud Run with dynamic `PORT` binding, container readiness probes, and graceful `SIGTERM` connection draining:
```bash
# Deploy to Google Cloud Run
gcloud run deploy decision-path-auditor \
  --source . \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars STORAGE_MODE=firestore,GOOGLE_CLOUD_PROJECT=your-project-id
```

---

## Security & Governance Principles

1. **Zero Secret Leakage**: API credentials and database configs are strictly server-side. No API keys are bundled into frontend assets.
2. **Pre-Persistence Scrubbing**: Personal Identifiable Information (PII) is removed before disk/cloud persistence and LLM prompt serialization.
3. **Immutable Sequence Invariant**: Sequences are monotonic ($1 \dots N$) and enforce strict predecessor hash matching.
4. **Deterministic Reproducibility**: Mathematical evaluations execute deterministically regardless of external LLM availability.

---

## License
MIT License.
