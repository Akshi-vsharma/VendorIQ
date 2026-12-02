import type { Store, VendorInput } from "./types";
import { verify } from "./engine";
import { scenarioDocument as pdf } from "./pdf";
const docs = (name: string, tax: string, reg: string) => [
  pdf("Company registration certificate", "registration.pdf", [
    `LEGAL_NAME: ${name}`,
    `REGISTRATION_NUMBER: ${reg}`,
  ]),
  pdf("Tax registration certificate", "tax-certificate.pdf", [
    `LEGAL_NAME: ${name}`,
    `TAX_ID: ${tax}`,
    `REGISTRATION_NUMBER: ${reg}`,
  ]),
  pdf("Bank proof", "bank-letter.pdf", [`LEGAL_NAME: ${name}`]),
  pdf("Compliance certificate", "compliance.pdf", [
    `LEGAL_NAME: ${name}`,
    "EXPIRY: 2028-12-31",
  ]),
];
const base = (o: Partial<VendorInput>): VendorInput => ({
  legalName: "",
  tradingName: "",
  country: "India",
  registrationNumber: "",
  taxId: "",
  email: "",
  contactName: "",
  phone: "+91 80 5550 0101",
  bankHolder: "",
  bankName: "Synthetic Demo Bank",
  bankCountry: "India",
  bankAccount: "",
  swift: "DEMOINBB",
  address: "Synthetic Business Park, Bengaluru, Karnataka",
  documents: [],
  ...o,
});
const clean = base({
  legalName: "Northstar Analytics Private Limited",
  tradingName: "Northstar Analytics",
  registrationNumber: "U72900KA2022PTC100101",
  taxId: "29ABCDE1234F1Z5",
  email: "finance@northstar.example",
  contactName: "Priya Sharma",
  bankHolder: "Northstar Analytics Pvt Ltd",
  bankAccount: "DEMO-NS-440029",
  documents: docs(
    "Northstar Analytics Private Limited",
    "29ABCDE1234F1Z5",
    "U72900KA2022PTC100101",
  ),
});
const variation = base({
  legalName: "Meridian Precision Engineering Private Limited",
  tradingName: "Meridian Precision",
  registrationNumber: "U29100KA2020PTC440122",
  taxId: "29AABCM1234C1Z7",
  email: "finance@meridian.example",
  contactName: "Ananya Rao",
  bankHolder: "Meridian Precision Engg Pvt Ltd",
  bankAccount: "DEMO-MP-620044",
  documents: [
    pdf("Company registration certificate", "meridian-registration.pdf", [
      "LEGAL_NAME: Meridian Precision Engineering Pvt. Ltd.",
      "REGISTRATION_NUMBER: U29100KA2020PTC440122",
    ]),
    pdf("Tax registration certificate", "meridian-tax.pdf", [
      "LEGAL_NAME: MERIDIAN PRECISION ENGINEERING PRIVATE LIMITED",
      "TAX_ID: 29AABCM1234C1Z7",
      "REGISTRATION_NUMBER: U29100KA2020PTC440122",
    ]),
    pdf("Bank proof", "meridian-bank.pdf", [
      "LEGAL_NAME: Meridian Precision Engg Pvt Ltd",
    ]),
    pdf("Compliance certificate", "meridian-compliance.pdf", [
      "LEGAL_NAME: Meridian Precision Engineering Private Limited",
      "EXPIRY: 2028-06-30",
    ]),
  ],
});
const conflict = base({
  legalName: "Horizon Industrial Solutions Pvt Ltd",
  registrationNumber: "U29200MH2019PTC552211",
  taxId: "27AABCH5678D1Z3",
  email: "accounts@horizon-solutions.example",
  contactName: "Kabir Shah",
  bankHolder: "Horizon Industrial Services Pvt Ltd",
  bankAccount: "DEMO-HI-718203",
  documents: [
    pdf("Company registration certificate", "horizon-registration.pdf", [
      "LEGAL_NAME: Horizon Industrial Solutions Pvt Ltd",
      "REGISTRATION_NUMBER: U29200MH2019PTC552211",
    ]),
    pdf("Tax registration certificate", "horizon-tax.pdf", [
      "LEGAL_NAME: Horizon Industrial Services Pvt Ltd",
      "TAX_ID: 27AABCH5678D1Z3",
      "REGISTRATION_NUMBER: U74900MH2021PTC991144",
    ]),
    pdf("Bank proof", "horizon-bank.pdf", [
      "LEGAL_NAME: Horizon Industrial Services Pvt Ltd",
    ]),
    pdf("Compliance certificate", "horizon-compliance.pdf", [
      "LEGAL_NAME: Horizon Industrial Solutions Pvt Ltd",
      "EXPIRY: 2028-09-01",
    ]),
  ],
});
export const apexExisting = base({
  legalName: "Apex Industrial Components Pvt Ltd",
  registrationNumber: "U27100GJ2018PTC482100",
  taxId: "24AABCA4821E1Z9",
  email: "trusted@apex-components.example",
  contactName: "Neha Patel",
  bankHolder: "Apex Industrial Components Pvt Ltd",
  bankAccount: "DEMO-APEX-4821",
  documents: docs(
    "Apex Industrial Components Pvt Ltd",
    "24AABCA4821E1Z9",
    "U27100GJ2018PTC482100",
  ),
});
const bankChange = base({
  ...apexExisting,
  legalName: "Apex Industrial Components Private Limited",
  email: "new-payments@apex-update.example",
  contactName: "Accounts Update Team",
  bankAccount: "DEMO-APEX-9076",
  documents: docs(
    "Apex Industrial Components Private Limited",
    "24AABCA4821E1Z9",
    "U27100GJ2018PTC482100",
  ),
});
const incomplete = base({
  legalName: "Silverline Medical Systems Pvt Ltd",
  registrationNumber: "U33110KA2020PTC771204",
  taxId: "29AABCS7712F1Z8",
  email: "procurement@silverline.example",
  contactName: "Meera Nair",
  bankHolder: "Silverline Medical Systems Pvt Ltd",
  bankAccount: "DEMO-SM-7712",
  documents: [
    pdf("Company registration certificate", "silverline-registration.pdf", [
      "LEGAL_NAME: Silverline Medical Systems Pvt Ltd",
      "REGISTRATION_NUMBER: U33110KA2020PTC771204",
    ]),
    pdf("Tax registration certificate", "silverline-tax.pdf", [
      "LEGAL_NAME: Silverline Medical Systems Pvt Ltd",
      "TAX_ID: 29AABCS7712F1Z8",
      "REGISTRATION_NUMBER: U33110KA2020PTC771204",
    ]),
    pdf("Compliance certificate", "silverline-compliance-expired.pdf", [
      "LEGAL_NAME: Silverline Medical Systems Pvt Ltd",
      "EXPIRY: 2024-03-31",
    ]),
  ],
});
export const edgeScenarios = [
  {
    id: "clean",
    title: "Clean Vendor — Happy Path",
    context: "Complete, consistent evidence with no unresolved risk.",
    expected: "APPROVED",
    expectedRisk: "Low",
    input: clean,
  },
  {
    id: "variation",
    title: "Legitimate Name Variation",
    context:
      "Recognized abbreviations and legal suffixes should not cause a false positive.",
    expected: "APPROVED",
    expectedRisk: "Low",
    input: variation,
  },
  {
    id: "conflict",
    title: "Cross-Document Identity Conflict",
    context:
      "Individually readable documents collectively describe different legal entities.",
    expected: "PENDING REVIEW",
    expectedRisk: "High",
    input: conflict,
  },
  {
    id: "bank-change",
    title: "Duplicate Vendor with Changed Banking Details",
    context:
      "Stable identifiers match an approved vendor but the payment destination changed.",
    expected: "PENDING REVIEW",
    expectedRisk: "Critical",
    input: bankChange,
  },
  {
    id: "resubmission",
    title: "Incomplete Submission and Resubmission",
    context:
      "Missing bank proof and expired compliance evidence are corrected on the same record.",
    expected: "PENDING REVIEW → APPROVED",
    expectedRisk: "Low after resubmission",
    input: incomplete,
  },
];
export const scenarios = [
  {
    id: "clean",
    title: "Clean vendor",
    expected: "Approved · Low risk",
    description: edgeScenarios[0].context,
    input: clean,
  },
  {
    id: "missing",
    title: "Missing documents",
    expected: "Pending review",
    description: edgeScenarios[4].context,
    input: incomplete,
  },
  {
    id: "mismatch",
    title: "Identity conflict",
    expected: "Pending review",
    description: edgeScenarios[2].context,
    input: conflict,
  },
];
export const duplicateInput = bankChange;
export function seed(): Store {
  const store: Store = { vendors: [], runs: [] };
  for (const input of [apexExisting, clean, incomplete]) {
    const id = `VND-${(store.vendors.length + 1).toString().padStart(4, "0")}`;
    const run = verify(input, store, id);
    store.runs.push(run);
    store.vendors.push({
      id,
      input,
      createdAt: run.at,
      status: run.decision,
      riskScore: run.riskScore,
      risk: run.risk,
      issues:
        run.factors.filter((f) => f.contribution > 0).length +
        run.missingDocs.length,
      runs: [run.id],
      notes: [],
      audit: [
        {
          at: run.at,
          actor: "Verification engine",
          action: "Application processed",
          reason: run.decision,
          updatedStatus: run.decision,
        },
      ],
    });
  }
  return store;
}
