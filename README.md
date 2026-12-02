# VendorIQ

VendorIQ is a local-first vendor onboarding and risk-review workspace. It runs without API keys or external services and stores demo records in browser `localStorage`.

## Run locally

```bash
npm install
npm run dev
```

Production check/build: `npm run build`. Open the URL printed by Vite. To reset the demo, use **Settings → Reset seeded demo data**.

## Architecture

- React + TypeScript + Vite single-page application
- Browser-persistent store for vendors, immutable verification runs, notes, and audit events
- Deterministic verification engine in `src/engine.ts`
- Seed/scenario definitions in `src/data.ts`
- Hash routes make every product area refresh-safe without a backend

Uploaded files are represented as local metadata only in demo mode. The browser does not upload or inspect their content; consequently they are clearly marked unverified. Seeded sample documents include explicitly labeled mock extraction data.

## Verification and decisions

The engine executes ten visible stages. It checks required fields/documents, supported tax-ID formats (India GSTIN, US EIN, UK VAT), normalized company names, exact duplicate identifiers, bank/registration country consistency, readability, and expiration dates. It never claims official tax registration verification.

Risk factors have explicit weights, evidence, and actions. Contributions are de-duplicated and capped at 100. Bands: Low 0–24, Moderate 25–49, High 50–74, Critical 75–100. A score never makes a decision by itself. Automatic approval requires complete data, required documents, supported tax format, matching identity, no duplicate critical identifiers, and no unresolved concern. Uncertainty produces Pending Review. Rejection is only a reasoned reviewer action in this demo.

## Demo scenarios

The New Submission page loads four reproducible cases into the normal form and runs the real engine:

1. Clean vendor → Approved / Low risk
2. Missing tax and bank documents → Pending Review
3. Ambiguous bank-holder mismatch → Pending Review
4. Duplicate tax or bank identifier → Pending Review, approval blocked

Seed data includes prior runs so the dashboard, queue, and history are populated from stored records rather than hardcoded metrics.

## AI integration

No AI API is required or currently called. A production integration can replace document extraction with a structured extraction adapter, but extracted values must retain provenance and pass through the same deterministic rules. The final decision engine must remain authoritative.

## Known limitations

- Browser storage is suitable for an interview demo, not multi-user production use.
- Real file bytes and OCR are intentionally not persisted or processed.
- Tax checks validate formats only; they do not contact government authorities.
- Authentication, server-side encryption, malware scanning, and email delivery require production infrastructure.
