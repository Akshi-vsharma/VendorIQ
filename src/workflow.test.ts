import { describe, expect, it } from 'vitest';
import { edgeScenarios, seed } from './data';
import { executeVerification, verify, verificationSteps } from './engine';
import { reviewVendor } from './review';
import type { Store, Vendor } from './types';
import { createSyntheticPdf, extractSyntheticPdf } from './pdf';

function bankRequest(): Store {
 const store = seed(); const input = structuredClone(edgeScenarios[3].input);
 const run = verify(input, store, 'VND-CHANGE');
 const v: Vendor = { id: run.vendorId, input, createdAt: run.at, status: run.decision, riskScore: run.riskScore, risk: run.risk, issues: run.factors.length, runs: [run.id], notes: [], audit: [] };
 return { vendors: [...store.vendors, v], runs: [...store.runs, run] };
}
describe('executed workflow and reviewer safeguards', () => {
 it('rejects PDFs with no readable identity instead of inventing successful extraction',()=>{
  expect(()=>extractSyntheticPdf(new TextEncoder().encode('%PDF-1.4\nunsupported compressed content'))).toThrow('No supported identity');
  expect(()=>extractSyntheticPdf(createSyntheticPdf(['Welcome to our brochure']))).toThrow('No supported identity');
 });
 it('pauses computation between stages and produces the final decision last', () => {
  const iterator = verificationSteps(edgeScenarios[0].input, {vendors:[],runs:[]}, 'LIVE');
  const first = iterator.next(); expect(first.done).toBe(false); expect(first.value).toMatchObject({id:'received'});
  let result = iterator.next(); let count=1;
  while (!result.done) { expect(result.value.duration).toBeGreaterThanOrEqual(0); count++; result=iterator.next(); }
  expect(count).toBe(10); expect(result.value.decision).toBe('APPROVED');
 });
 it('emits measured results from the same engine in asynchronous execution', async () => {
  const ids:string[]=[]; const result=await executeVerification(edgeScenarios[2].input,{vendors:[],runs:[]},'LIVE',s=>ids.push(s.id));
  expect(ids).toEqual(result.stages.map(s=>s.id)); expect(result.decision).toBe('PENDING REVIEW'); expect(result.risk).toBe('High');
 });
 it('rejects a review without a reason',()=>expect(()=>reviewVendor(bankRequest(),'VND-CHANGE','REJECTED','  ','')).toThrow('reason'));
 it('blocks bank approval without independent verification',()=>expect(()=>reviewVendor(bankRequest(),'VND-CHANGE','APPROVED','Confirmed','')).toThrow('independent'));
 it('applies a bank change to the original vendor without adding an approved payee',()=>{
  const before=bankRequest(); const count=before.vendors.filter(v=>v.status==='APPROVED').length;
  const after=reviewVendor(before,'VND-CHANGE','APPROVED','Called existing contact','Trusted contact callback, ticket 42','Reviewed signed letter');
  const original=after.vendors.find(v=>v.id==='VND-0001')!;
  expect(original.input.bankAccount).toBe('DEMO-APEX-9076'); expect(original.input.email).toBe('trusted@apex-components.example');
  expect(before.vendors[0].input.bankAccount).toBe('DEMO-APEX-4821');
  expect(after.vendors.filter(v=>v.status==='APPROVED')).toHaveLength(count);
  expect(after.vendors.find(v=>v.id==='VND-CHANGE')?.changeResolution?.outcome).toBe('APPLIED');
  expect(original.audit.at(-1)).toMatchObject({actor:'Demo Manager',evidence:'Trusted contact callback, ticket 42',previousStatus:'APPROVED',updatedStatus:'APPROVED'});
  expect(original.audit.at(-1)?.reason).not.toContain('DEMO-APEX-');
  expect(after.runs).toEqual(before.runs);
 });
 it('cannot apply a completed bank change twice',()=>{const done=reviewVendor(bankRequest(),'VND-CHANGE','APPROVED','Verified','Callback recorded'); expect(()=>reviewVendor(done,'VND-CHANGE','APPROVED','Again','Callback')).toThrow('already');});
 it('logs a rejected request without changing the original bank account',()=>{const after=reviewVendor(bankRequest(),'VND-CHANGE','REJECTED','Trusted contact denied request','Callback record');expect(after.vendors[0].input.bankAccount).toBe('DEMO-APEX-4821');expect(after.vendors.at(-1)?.audit.at(-1)).toMatchObject({previousStatus:'PENDING REVIEW',updatedStatus:'REJECTED'});});
});
