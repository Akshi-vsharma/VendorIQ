import type { Decision, Store } from './types';

export function reviewVendor(store: Store, vendorId: string, decision: Decision, reason: string, evidence: string, note = ''): Store {
  if (!reason.trim()) throw new Error('A decision reason is required.');
  const vendor = store.vendors.find(v => v.id === vendorId);
  if (!vendor) throw new Error('Vendor not found.');
  if (vendor.changeResolution) throw new Error('This change request has already been completed.');
  const run = store.runs.find(r => r.id === vendor.runs.at(-1));
  const bankChange = run?.factors.some(f => f.title === 'Existing vendor with changed payment destination');
  const existing = store.vendors.find(v => v.id !== vendor.id && v.status === 'APPROVED' && (v.input.taxId === vendor.input.taxId || v.input.registrationNumber === vendor.input.registrationNumber));
  if (decision === 'APPROVED' && bankChange && !evidence.trim()) throw new Error('Record independent verification through the previously trusted contact.');
  if (decision === 'APPROVED' && bankChange && !existing) throw new Error('The existing approved vendor must be present before applying a bank change.');
  const at = new Date().toISOString();
  const audit = { at, actor: 'Demo Manager', action: decision === 'APPROVED' ? 'Approved after manual review' : decision === 'REJECTED' ? 'Rejected after manual review' : 'Requested more information', reason: reason.trim(), evidence: evidence.trim() || undefined, previousStatus: vendor.status, updatedStatus: decision };
  if (decision === 'APPROVED' && existing) {
    if (!bankChange) throw new Error('An approved vendor already exists for this identity.');
    const changeAudit = { ...audit, action: 'Independently verified bank change applied', reason: `${reason.trim()}. Previous bank ending ${existing.input.bankAccount.slice(-4)}; new ending ${vendor.input.bankAccount.slice(-4)}. Trusted contact retained.` };
    return { ...store, vendors: store.vendors.map(v => v.id === existing.id ? { ...v, input: { ...v.input, bankAccount: vendor.input.bankAccount, bankName: vendor.input.bankName, bankCountry: vendor.input.bankCountry, bankHolder: vendor.input.bankHolder, swift: vendor.input.swift }, audit: [...v.audit, { ...changeAudit, previousStatus: existing.status, updatedStatus: existing.status }] } : v.id === vendorId ? { ...v, changeResolution: { targetVendorId: existing.id, at, outcome: 'APPLIED', evidence: evidence.trim() }, notes: note.trim() ? [...v.notes, note.trim()] : v.notes, audit: [...v.audit, { ...changeAudit, updatedStatus: v.status }] } : v) };
  }
  return { ...store, vendors: store.vendors.map(v => v.id === vendorId ? { ...v, status: decision, notes: note.trim() ? [...v.notes, note.trim()] : v.notes, audit: [...v.audit, audit] } : v) };
}
