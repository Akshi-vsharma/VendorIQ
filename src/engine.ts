import type {
  Decision,
  DocType,
  Finding,
  Risk,
  Run,
  Stage,
  Store,
  VendorInput,
} from "./types";
const suffixes =
  /\b(private limited|pvt\.? ltd\.?|limited|ltd\.?|llc|inc\.?|corporation|corp\.?)\b/g;
export const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/\bengg\b/g, "engineering")
    .replace(/&/g, "and")
    .replace(suffixes, "")
    .replace(/[^a-z0-9]/g, "");
const similarity = (a: string, b: string) => {
  const x = normalize(a),
    y = normalize(b);
  if (x === y) return 1;
  const big = (s: string) =>
    new Set(
      [...Array(Math.max(0, s.length - 1))].map((_, i) => s.slice(i, i + 2)),
    );
  const A = big(x),
    B = big(y);
  let n = 0;
  A.forEach((v) => {
    if (B.has(v)) n++;
  });
  return A.size + B.size ? (2 * n) / (A.size + B.size) : 0;
};
const required: [keyof VendorInput, string][] = [
  ["legalName", "Legal company name"],
  ["country", "Country"],
  ["registrationNumber", "Registration number"],
  ["taxId", "Tax ID"],
  ["email", "Vendor email"],
  ["bankHolder", "Bank account holder"],
  ["bankCountry", "Bank country"],
  ["bankAccount", "Bank details"],
  ["address", "Business address"],
];
const requiredDocs: DocType[] = [
  "Company registration certificate",
  "Tax registration certificate",
  "Bank proof",
  "Compliance certificate",
];
const taxValid = (country: string, id: string) =>
  country === "India"
    ? /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(id)
    : country === "United States"
      ? /^\d{2}-\d{7}$/.test(id)
      : country === "United Kingdom"
        ? /^(GB)?\d{9}$/.test(id)
        : /^[A-Z0-9-]{6,20}$/i.test(id);
const stage = (
  id: string,
  name: string,
  status: Stage["status"],
  explanation: string,
  findings: Finding[] = [],
  evidence: string[] = [],
): Stage => ({
  id,
  name,
  status,
  explanation,
  findings,
  duration: 0,
  evidence,
});
export function* verificationSteps(
  input: VendorInput,
  store: Store,
  vendorId: string,
): Generator<Stage, Run, void> {
  const stages: Stage[] = [];
  let started = performance.now();
  function* record(result: Stage): Generator<Stage, void, void> {
    result.duration = Math.round((performance.now() - started) * 100) / 100;
    stages.push(result);
    yield result;
    started = performance.now();
  }
  const factors: Finding[] = [];
  const add = (f: Finding) => {
    if (!factors.some((x) => x.title === f.title)) factors.push(f);
  };
  yield* record(
    stage(
      "received",
      "Application received",
      "Passed",
      "Submission captured and assigned a verification run.",
      [],
      [input.legalName, input.country],
    ),
  );
  const unread = input.documents.filter((d) => !d.readable);
  unread.forEach((d) =>
    add({
      title: "Unreadable document",
      detail: `${d.name} could not be extracted and requires manual inspection.`,
      evidence: d.name,
      severity: "warning",
      contribution: 10,
      action: "Review or request a readable copy",
    }),
  );
  const injections = input.documents.filter((d) => d.injectionDetected);
  injections.forEach((d) =>
    add({
      title: "Suspicious document instructions",
      detail: `${d.name} contains instruction-like text. It was treated as untrusted data and did not affect policy.`,
      evidence: d.name,
      severity: "warning",
      contribution: 15,
      action: "Manually inspect the document source",
    }),
  );
  yield* record(
    stage(
      "extract",
      "Data extraction",
      unread.length || injections.length ? "Warning" : "Passed",
      unread.length
        ? "Some files could not be read; no content claims were made."
        : injections.length
          ? "Structured fields were extracted; instruction-like content was isolated and flagged."
          : input.documents.length
            ? "Structured fields were parsed from document contents with provenance."
            : "No documents were supplied.",
      [
        ...unread.map((d) => ({
          title: "Extraction unavailable",
          detail: d.name,
          severity: "warning" as const,
          contribution: 0,
        })),
        ...injections.map((d) => ({
          title: "Prompt injection isolated",
          detail: d.name,
          severity: "warning" as const,
          contribution: 0,
        })),
      ],
    ),
  );
  const missing = required.filter(([k]) => !String(input[k] || "").trim());
  missing.forEach(([, label]) =>
    add({
      title: `Missing ${label}`,
      detail: `${label} is required.`,
      severity: "warning",
      contribution: 6,
      action: `Provide ${label.toLowerCase()}`,
    }),
  );
  yield* record(
    stage(
      "fields",
      "Required-field validation",
      missing.length ? "Warning" : "Passed",
      missing.length
        ? `${missing.length} required field(s) missing.`
        : "All required fields are present.",
      missing.map(([, l]) => ({
        title: l,
        detail: "Required value not supplied",
        severity: "warning",
        contribution: 0,
      })),
    ),
  );
  const missingDocs = requiredDocs.filter(
    (t) => !input.documents.some((d) => d.type === t),
  );
  missingDocs.forEach((d) =>
    add({
      title: `Missing ${d}`,
      detail: `Required document not supplied.`,
      severity: "warning",
      contribution: 8,
      action: `Request ${d.toLowerCase()}`,
    }),
  );
  const expired = input.documents.filter(
    (d) => d.expires && new Date(d.expires) < new Date(),
  );
  expired.forEach((d) =>
    add({
      title: "Expired certificate",
      detail: `${d.name} expired on ${d.expires}.`,
      evidence: d.expires,
      severity: "failure",
      contribution: 18,
      action: "Request a current certificate",
    }),
  );
  yield* record(
    stage(
      "docs",
      "Document validation",
      expired.length
        ? "Failed"
        : missingDocs.length || unread.length
          ? "Warning"
          : "Passed",
      expired.length
        ? "One or more documents are expired."
        : missingDocs.length
          ? "Mandatory documents are missing."
          : "Required documents are present.",
      [
        ...missingDocs.map((d) => ({
          title: "Missing document",
          detail: d,
          severity: "warning" as const,
          contribution: 0,
        })),
        ...expired.map((d) => ({
          title: "Expired",
          detail: `${d.name}: ${d.expires}`,
          severity: "failure" as const,
          contribution: 0,
        })),
      ],
    ),
  );
  const validTax =
    !!input.taxId && taxValid(input.country, input.taxId.toUpperCase());
  if (input.taxId && !validTax)
    add({
      title: "Tax ID format invalid",
      detail: `The value does not match the supported ${input.country} format.`,
      evidence: input.taxId,
      severity: "failure",
      contribution: 22,
      action: "Confirm and correct the tax ID",
    });
  yield* record(
    stage(
      "tax",
      "Tax ID validation",
      !input.taxId ? "Warning" : validTax ? "Passed" : "Failed",
      validTax
        ? "Format is valid. Registration was not checked against an authority."
        : !input.taxId
          ? "Tax ID was not supplied."
          : "Tax ID format is invalid.",
      [],
      [input.taxId || "Not supplied"],
    ),
  );
  const namedDocs = input.documents.filter((d) => d.extractedName);
  const docMismatch = namedDocs.find(
    (d) => similarity(d.extractedName!, input.legalName) < 0.72,
  );
  const ids = [
      ...new Set(
        input.documents
          .map((d) => d.extractedRegistrationNumber)
          .filter(Boolean),
      ),
    ],
    taxIds = [
      ...new Set(input.documents.map((d) => d.extractedTaxId).filter(Boolean)),
    ];
  const identityConflict = ids.length > 1 || taxIds.length > 1;
  if (docMismatch || identityConflict)
    add({
      title: "Conflicting legal identities",
      detail:
        "Supporting documents resolve to materially different legal identities or stable identifiers.",
      evidence: [
        ...namedDocs.map((d) => `${d.name}: ${d.extractedName}`),
        ...input.documents
          .filter((d) => d.extractedRegistrationNumber)
          .map((d) => `${d.name}: ${d.extractedRegistrationNumber}`),
      ].join(" | "),
      severity: "failure",
      contribution: 55,
      action:
        "Request corrected documents or proof of the relationship between the entities",
    });
  const benign =
    namedDocs.length > 0 &&
    !docMismatch &&
    !identityConflict &&
    namedDocs.some((d) => d.extractedName !== input.legalName);
  if (benign)
    add({
      title: "Benign company name variation resolved",
      detail:
        "Capitalization, punctuation, legal suffixes, and recognized “Engg” abbreviation normalize to the same entity; independent identifiers are consistent.",
      evidence: [input.legalName, ...namedDocs.map((d) => d.extractedName!)]
        .map((x) => `${x} → ${normalize(x)}`)
        .join(" | "),
      severity: "info",
      contribution: 0,
      action: "No follow-up required",
    });
  yield* record(
    stage(
      "identity",
      "Company identity consistency",
      docMismatch || identityConflict ? "Failed" : "Passed",
      docMismatch || identityConflict
        ? "Conflicting legal identity evidence requires human review."
        : benign
          ? "Harmless variations were accepted after normalization and identifier cross-checking."
          : "No material conflict found in readable evidence.",
      [],
      [
        `${input.legalName} → ${normalize(input.legalName)}`,
        ...namedDocs.map(
          (d) =>
            `${d.name}: ${d.extractedName} → ${normalize(d.extractedName!)}`,
        ),
      ],
    ),
  );
  const sim = similarity(input.legalName, input.bankHolder);
  if (input.bankHolder && sim < 0.88 && !identityConflict)
    add({
      title: "Bank holder mismatch",
      detail:
        sim < 0.55
          ? "Bank holder differs materially from the legal company name."
          : "Names are similar but not equivalent after suffix normalization.",
      evidence: `${input.legalName} ↔ ${input.bankHolder}`,
      severity: "warning",
      contribution: sim < 0.55 ? 25 : 14,
      action: "Review bank proof and confirm account ownership",
    });
  yield* record(
    stage(
      "bank",
      "Bank-account name matching",
      !input.bankHolder ? "Warning" : sim >= 0.88 ? "Passed" : "Warning",
      sim >= 0.88
        ? "Names match after normalization."
        : "The account-holder name needs manual review.",
      [],
      [input.legalName, input.bankHolder],
    ),
  );
  const dup = store.vendors
    .filter((v) => v.id !== vendorId)
    .map((v) => ({
      v,
      reasons: [
        v.input.taxId && v.input.taxId === input.taxId ? "Tax ID" : null,
        v.input.registrationNumber &&
        v.input.registrationNumber === input.registrationNumber
          ? "Registration number"
          : null,
        v.input.bankAccount && v.input.bankAccount === input.bankAccount
          ? "Bank identifier"
          : null,
      ].filter(Boolean) as string[],
    }))
    .filter((x) => x.reasons.length);
  const bankChange = dup.find(
    (x) =>
      x.reasons.some((r) => r !== "Bank identifier") &&
      x.v.input.bankAccount !== input.bankAccount,
  );
  if (bankChange)
    add({
      title: "Existing vendor with changed payment destination",
      detail: `Stable identifiers match ${bankChange.v.input.legalName}, but bank and/or contact details changed. Existing approved values remain unchanged.`,
      evidence: `Bank: ••••${bankChange.v.input.bankAccount.slice(-4)} → ••••${input.bankAccount.slice(-4)}; email: ${bankChange.v.input.email} → ${input.email}`,
      severity: "failure",
      contribution: 80,
      action:
        "Independently verify the bank change using the previously registered trusted contact",
    });
  else if (dup.length)
    add({
      title: "Exact duplicate identifier",
      detail: `Matches ${dup[0].v.input.legalName} (${dup[0].v.id}) on ${dup[0].reasons.join(", ")}.`,
      evidence: dup[0].reasons.join(", "),
      severity: "failure",
      contribution: 35,
      action: "Investigate the existing vendor record",
    });
  yield* record(
    stage(
      "duplicate",
      "Duplicate vendor detection",
      dup.length ? "Failed" : "Passed",
      bankChange
        ? "Existing identity found with a new payment destination; high-risk change workflow required."
        : dup.length
          ? "Critical identifiers match an existing vendor; automatic approval is blocked."
          : "No exact critical-identifier duplicates found.",
      dup.map((x) => ({
        title: x.v.input.legalName,
        detail: `${x.v.id}: ${x.reasons.join(", ")}; bank ••••${x.v.input.bankAccount.slice(-4)} vs ••••${input.bankAccount.slice(-4)}`,
        severity: "failure",
        contribution: 0,
      })),
    ),
  );
  if (input.country && input.bankCountry && input.country !== input.bankCountry)
    add({
      title: "Cross-border bank account",
      detail:
        "Bank country differs from registration country; this may be legitimate but needs review.",
      evidence: `${input.country} / ${input.bankCountry}`,
      severity: "warning",
      contribution: 10,
      action: "Confirm the reason for the foreign bank account",
    });
  yield* record(
    stage(
      "risk",
      "Risk assessment",
      factors.length ? "Warning" : "Passed",
      factors.length
        ? `${factors.length} explainable risk factor(s) identified.`
        : "No scored risk factors identified.",
      factors,
    ),
  );
  const score = Math.min(
    100,
    factors.reduce((n, f) => n + f.contribution, 0),
  );
  const risk: Risk =
    score < 25
      ? "Low"
      : score < 50
        ? "Moderate"
        : score < 75
          ? "High"
          : "Critical";
  const pending =
    missing.length ||
    missingDocs.length ||
    unread.length ||
    injections.length ||
    expired.length ||
    !validTax ||
    sim < 0.88 ||
    dup.length ||
    docMismatch ||
    identityConflict ||
    input.country !== input.bankCountry;
  const decision: Decision = pending ? "PENDING REVIEW" : "APPROVED";
  const next = [
    ...new Set(factors.map((f) => f.action).filter(Boolean) as string[]),
  ];
  if (!next.length)
    next.push("Proceed with standard vendor activation controls");
  const summary =
    decision === "APPROVED"
      ? `${input.legalName} passed all deterministic onboarding checks with no unresolved concerns.`
      : `${input.legalName} requires human review before activation. ${factors.length} risk factor(s) and ${missingDocs.length} missing document(s) were identified.`;
  yield* record(
    stage(
      "decision",
      "Final decision generation",
      decision === "APPROVED" ? "Passed" : "Warning",
      decision === "APPROVED"
        ? "Approval criteria satisfied."
        : "Automatic approval is blocked until the listed concerns are resolved.",
      [],
      [decision],
    ),
  );
  return {
    id: `RUN-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    vendorId,
    at: new Date().toISOString(),
    decision,
    riskScore: score,
    risk,
    summary,
    stages,
    factors,
    missingDocs,
    nextActions: next,
  };
}
export function verify(input: VendorInput, store: Store, vendorId: string): Run {
 const iterator = verificationSteps(input, store, vendorId);
 let result = iterator.next();
 while (!result.done) result = iterator.next();
 return result.value;
}
export async function executeVerification(input: VendorInput, store: Store, vendorId: string, progress: (stage: Stage) => void): Promise<Run> {
 const iterator = verificationSteps(input, store, vendorId);
 let result = iterator.next();
 while (!result.done) {
 progress(result.value);
 await new Promise<void>(resolve => setTimeout(resolve, 0));
 result = iterator.next();
 }
 return result.value;
}
