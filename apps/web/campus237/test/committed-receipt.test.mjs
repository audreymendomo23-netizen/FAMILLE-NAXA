import test from 'node:test';import assert from 'node:assert/strict';
const eq=assert.equal;
import {getCommittedSchoolReceipt} from '../server/committed-receipt.mjs';
const expected={"appId":"campus237","organizationId":"00000000-0000-4000-8000-000000000001","siteId":"00000000-0000-4000-8000-000000000002","subjectId":"00000000-0000-4000-8000-000000000003","paymentId":"00000000-0000-4000-8000-000000000004"};
const rx={"expected":{"appId":"campus237","organizationId":"00000000-0000-4000-8000-000000000001","siteId":"00000000-0000-4000-8000-000000000002","subjectId":"00000000-0000-4000-8000-000000000003","paymentId":"00000000-0000-4000-8000-000000000004"},"payment":{"status":"committed","snapshot":{"appId":"campus237","organizationId":"00000000-0000-4000-8000-000000000001","siteId":"00000000-0000-4000-8000-000000000002","subjectId":"00000000-0000-4000-8000-000000000003","paymentId":"00000000-0000-4000-8000-000000000004","kind":"school_fee","receiptId":"00000000-0000-4000-8000-000000000005","status":"confirmed","currency":"XAF","confirmedAt":"2026-12-09T12:00:00Z","dueBefore":1000,"paid":500,"dueAfter":500,"unallocated":0,"methods":[{"method":"cash","amount":500}]}}};
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
test("committed receipt available",()=>eq(getCommittedSchoolReceipt(rx).receipt.paid,500));
test("wrong child denied",()=>eq(getCommittedSchoolReceipt({...rx,expected:{...expected,subjectId:uid(9)}}).status,'review_required'));
test("inconsistent receipt denied",()=>eq(getCommittedSchoolReceipt({...rx,payment:{...rx.payment,snapshot:{...rx.payment.snapshot,dueAfter:100}}}).status,'review_required'));
