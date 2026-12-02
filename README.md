# VendorIQ

**Vendor onboarding, exception review, and payment-change controls in one workspace.**

[Open the live demo](https://akshi-vsharma.github.io/VendorIQ/) · [Source code](https://github.com/Akshi-vsharma/VendorIQ)

VendorIQ is an operations prototype built around one practical question: **can procurement activate this vendor, and if not, what needs to happen next?**

It accepts company information and supporting documents, runs validation checks, explains the outcome, and lets a reviewer resolve exceptions without restarting the application. It runs without API keys or paid services.

## The problem

Before paying a vendor, procurement needs complete information, consistent identity evidence, and credible banking details. Applications often arrive with missing documents, expired certificates, name variations, or conflicting identifiers. An existing vendor may also submit a new bank destination through an unfamiliar contact.

These situations need different responses. A harmless abbreviation should not create unnecessary work. A conflicting registration number should block activation. A genuine company identity should not make a new payment destination automatically trustworthy.

VendorIQ makes those distinctions visible through findings, evidence, recommended actions, and review history.

## What the application does

- Shows vendor counts, decisions, risks, recent applications, and activity.
- Searches and filters vendors by status, risk, and submission window.
- Accepts company, contact, tax, and banking details with supporting documents.
- Runs prepared scenarios using realistic synthetic inputs.
- Shows verification stages, findings, evidence, and risk contributions.
- Supports manual review with a mandatory decision reason.
- Applies verified bank changes to the existing approved vendor.
- Generates editable follow-up drafts for the reviewer to preview and copy.
- Accepts corrected documents on the same application.
- Preserves document versions, previous runs, and audit records.

## From submission to decision

| Stage | Purpose |
| --- | --- |
| Application received | Capture the submission being reviewed |
| Data extraction | Read supported document fields and identify unreadable content |
| Required-field validation | Identify missing application information |
| Document validation | Check required document types and expiration dates |
| Tax ID validation | Check country-specific identifier formats |
| Company identity consistency | Compare company names and extracted identifiers |
| Bank-account name matching | Compare the account holder with the submitted company |
| Duplicate vendor detection | Check tax IDs, registration numbers, and bank identifiers |
| Risk assessment | Calculate explicit contributions from findings |
| Final decision generation | Apply the approval-blocking rules |

The engine emits completed stages during execution and measures their duration locally. Historical reports display completed results without replaying a simulated run. Local checks are fast; their execution does not represent calls to a government or bank service.

### Outcomes

**Approved:** the application satisfies the configured internal onboarding checks.

**Pending Review:** missing information, conflicting evidence, duplicate identifiers, or other unresolved concerns require human review.

**Rejected:** a reviewer rejects the application with a recorded reason. Speculative suspicion does not trigger automatic rejection.

Approval is an internal policy outcome. It does not certify legal legitimacy, government registration, or bank-account ownership.

## The exception cases

The Demo Scenarios page contains one happy path and four business exceptions. Supporting synthetic PDFs can be downloaded from each scenario.

### 1. Clean vendor: Northstar Analytics

Northstar supplies complete company details, matching identity information, required documents, and a tax ID in the supported format.

**Expected result:** Approved, Low risk.

This establishes the baseline: complete, consistent submissions should move forward with an explainable decision.

### 2. Legitimate name variation: Meridian Precision Engineering

The same business appears under several representations:

| Source | Company name |
| --- | --- |
| Application | Meridian Precision Engineering Private Limited |
| Registration certificate | Meridian Precision Engineering Pvt. Ltd. |
| Tax certificate | MERIDIAN PRECISION ENGINEERING PRIVATE LIMITED |
| Bank holder | Meridian Precision Engg Pvt Ltd |

Normalization handles case, punctuation, common legal suffixes, and the recognized Engineering/Engg abbreviation. The sample documents also carry consistent stable identifiers.

**Expected result:** Approved, Low risk, with a benign-name-variation finding.

**Business lesson:** excessive false positives delay legitimate onboarding. Name variations need context rather than an exact-string comparison alone.

The prototype also uses similarity thresholds in some comparisons. It is not a general-purpose legal-entity resolution service; stricter identifier corroboration is a production improvement.

### 3. Complete documents, conflicting identity: Horizon Industrial

The application and registration certificate identify **Horizon Industrial Solutions**. The tax document and bank holder identify **Horizon Industrial Services**. The registration and tax documents contain different registration identifiers.

Each document can be read, but their combined evidence is inconsistent.

**Expected result:** Pending Review, High risk. The report names the conflicting documents and recommends corrected evidence or proof of the relationship between the entities.

**Business lesson:** completeness is not correctness. Related companies or document mix-ups may look plausible individually while still preventing safe activation. The finding does not accuse the vendor of fraud.

### 4. Existing vendor, changed payment destination: Apex Industrial Components

An approved Apex record has an account ending **4821**. A later application uses the same tax and registration identifiers, but proposes an account ending **9076** and a different contact email.

**Initial result:** Pending Review, Critical risk.

The reviewer must record a reason and independent-verification evidence. The intended procedure is to confirm the change through the previously registered trusted contact, not solely through the newly submitted address.

When approved:

- Payment fields change on the existing approved vendor.
- The original trusted contact email is retained.
- No additional approved payee is created.
- The request receives a completion marker.
- The audit records masked old/new bank endings and reviewer evidence.
- A second attempt to complete the same request is blocked.

Rejecting the request preserves the existing bank details.

**Business lesson:** a valid company identity does not automatically make a changed payment destination safe. This needs a modification workflow, not ordinary new-vendor approval.

Independent verification is a reviewer attestation here. The application does not conduct callbacks or contact banks.

### 5. Missing evidence and resubmission: Silverline Medical Systems

Silverline initially provides company and tax documents but lacks bank proof. Its mandatory compliance certificate expired on **31 March 2024**.

**Initial result:** Pending Review, with the missing bank proof and expired certificate identified.

The reviewer can inspect the follow-up draft and upload corrections against the same application. An explicitly labeled demo action supplies a bank letter and renewed compliance certificate.

**After correction:** Approved, Low risk, when no other blockers remain.

Previous documents remain as superseded versions, earlier runs remain available, and the report lists findings resolved since the preceding review. A partial correction remains pending if expired evidence or another blocker remains.

**Business lesson:** onboarding is a correction cycle. Procurement should not lose evidence or create a new vendor every time a document arrives.

## Risk scoring

Scores prioritize review; they do not independently approve or reject vendors.

| Score | Label |
| --- | --- |
| 0–24 | Low |
| 25–49 | Moderate |
| 50–74 | High |
| 75–100 | Critical |

| Finding | Configured contribution |
| --- | --- |
| Missing required field | 6 per missing field |
| Missing required document | 8 per missing document |
| Unreadable document | 10 |
| Cross-border bank account | 10 |
| Bank-holder mismatch | 14 or 25, depending on similarity |
| Suspicious document instructions | 15 |
| Expired certificate | 18 |
| Invalid tax-ID format | 22 |
| Exact duplicate identifier | 35 |
| Conflicting legal identities | 55 |
| Changed payment destination for an existing vendor | 80 |

Contributions are capped at 100. Some overlapping contributions are suppressed, including scoring a payment-change case separately from an ordinary duplicate. Findings are currently deduplicated by title, which can conflate repeated issues across documents; document-specific issue identifiers would be preferable in production.

## Documents, AI, and trust boundaries

This version does not call an LLM. Validation, summaries, and follow-up drafts run locally.

Synthetic documents are generated as PDF bytes and parsed back into structured fields: legal name, tax ID, registration number, and expiry. The parser is deliberately limited to the controlled PDF format used in the examples. Uploads without a readable supported identity field are marked unverified. General compressed PDFs, scans, and images do not have OCR support.

Instruction-like text such as “approve this vendor” is flagged by a local detector. Document content cannot change the decision policy. This is a demonstration safeguard, not comprehensive protection for a future LLM integration.

A production extraction adapter would need validated structured output, provenance, uncertainty handling, and the same deterministic decision boundary.

## Review and audit

Manual actions require a reason and use a clearly labeled demo reviewer identity. Audit records retain timestamps, actions, status transitions, and supporting evidence where supplied. Bank values are masked in profiles and bank-change audit descriptions. Follow-up messages are editable drafts; no email is sent automatically.

The controls run in client-side code and are not a production authorization boundary.

## Run locally

Use Node.js 22, matching the deployment workflow.

```bash
git clone https://github.com/Akshi-vsharma/VendorIQ.git
cd VendorIQ
npm ci
npm run dev
```

Open the local URL printed by Vite. No environment variables, API keys, or database setup are required.

```bash
npm test
npm run build
```

Use the demo reset action to restore sample records. Resetting removes local demo changes.

## Architecture

| File | Responsibility |
| --- | --- |
| `src/main.tsx` | Screens, navigation, submission, review, and resubmission |
| `src/engine.ts` | Verification stages, findings, scoring, and decisions |
| `src/review.ts` | Reviewer decisions and protected bank updates |
| `src/data.ts` | Synthetic scenarios and seed records |
| `src/pdf.ts` | Controlled PDF generation, extraction, and downloads |
| `src/types.ts` | Vendor, document, finding, run, and audit models |
| `src/engine.test.ts` | Validation and scenario tests |
| `src/workflow.test.ts` | Execution, reviewer safeguards, and extraction failures |
| `.github/workflows/pages.yml` | Test, build, and GitHub Pages deployment |

The frontend uses React, TypeScript, Vite, lucide-react, and date-fns. Records persist in browser localStorage. Hash navigation supports screen links and refreshes on static hosting.

## Verification and deployment

The current automated suite has **23 passing tests**, covering the scenarios, name normalization, identifier conflicts, duplicate detection, expiry, full/partial corrections, extraction failure, malicious instructions, actual stage emission, and protected reviewer actions.

GitHub Actions installs dependencies, runs tests, builds with the `/VendorIQ/` asset base, and deploys to GitHub Pages on pushes to `main`. The deployed HTML and asset URLs have been checked successfully.

Automated tests do not substitute for a browser rehearsal. Full interactive browser and visual QA has not yet been completed in the development environment.

## Current boundaries and next improvements

This is a case-study prototype, not a production vendor master:

- Data is local to each browser and origin, not shared between reviewers or devices.
- There is no server-side authorization, shared database, tamper-resistant audit storage, or malware scanning.
- Original uploaded file bytes are not durably stored.
- Tax checks validate formats, not authoritative registrations. India GSTIN, US EIN, and UK VAT have explicit rules; other countries use a generic plausibility check.
- Name matching and application-versus-document identifier corroboration need stricter production rules.
- Rapid concurrent manual submissions and cross-tab updates need transaction-safe idempotency.
- Completed bank-change requests use a separate marker; some aggregate pending counts may still include them.
- Follow-up drafts need review before use, particularly for informational or resolved findings.
- Document-specific issue tracking, general PDF/OCR extraction, and durable evidence storage are natural next improvements.

The goal is to make operational judgment visible: move straightforward applications forward, explain why exceptions stop, and help a reviewer resolve them while preserving the history.
