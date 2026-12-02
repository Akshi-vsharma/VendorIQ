export type Decision = "APPROVED" | "PENDING REVIEW" | "REJECTED";
export type Risk = "Low" | "Moderate" | "High" | "Critical";
export type DocType =
  | "Company registration certificate"
  | "Tax registration certificate"
  | "Bank proof"
  | "Compliance certificate"
  | "Other";
export interface DocumentRecord {
  id: string;
  name: string;
  type: DocType;
  size: number;
  extractedName?: string;
  extractedTaxId?: string;
  extractedRegistrationNumber?: string;
  expires?: string;
  readable: boolean;
  mock?: boolean;
  version?: number;
  supersedes?: string;
  content?: string;
  injectionDetected?: boolean;
}
export interface VendorInput {
  legalName: string;
  tradingName: string;
  country: string;
  registrationNumber: string;
  taxId: string;
  email: string;
  contactName: string;
  phone: string;
  bankHolder: string;
  bankName: string;
  bankCountry: string;
  bankAccount: string;
  swift: string;
  address: string;
  documents: DocumentRecord[];
}
export interface Finding {
  title: string;
  detail: string;
  evidence?: string;
  severity: "info" | "warning" | "failure";
  contribution: number;
  action?: string;
}
export interface Stage {
  id: string;
  name: string;
  status: "Passed" | "Warning" | "Failed";
  explanation: string;
  findings: Finding[];
  duration: number;
  evidence?: string[];
}
export interface Audit {
  at: string;
  actor: string;
  action: string;
  reason: string;
  previousStatus?: Decision;
  updatedStatus?: Decision;
  evidence?: string;
}
export interface Run {
  id: string;
  vendorId: string;
  at: string;
  decision: Decision;
  riskScore: number;
  risk: Risk;
  summary: string;
  stages: Stage[];
  factors: Finding[];
  missingDocs: string[];
  nextActions: string[];
}
export interface Vendor {
  changeResolution?: { targetVendorId: string; at: string; outcome: "APPLIED"; evidence: string };
  id: string;
  input: VendorInput;
  createdAt: string;
  status: Decision;
  riskScore: number;
  risk: Risk;
  issues: number;
  runs: string[];
  notes: string[];
  audit: Audit[];
}
export interface Store {
  vendors: Vendor[];
  runs: Run[];
}
