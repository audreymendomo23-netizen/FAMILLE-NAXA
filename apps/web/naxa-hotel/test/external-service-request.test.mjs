import test from 'node:test';import assert from 'node:assert/strict';import {externalServiceRequest} from '../src/external-service-request.mjs';
const eq=assert.equal;const x={"stay":{"id":"st","organizationId":"o","siteId":"s","status":"open"},"offer":{"id":"of","providerId":"p","sourceApp":"naxa-services","status":"published","providerVerified":true,"hotelSiteId":"s","zoneEligible":true,"validUntil":200},"request":{"id":"r","offerId":"of","stayId":"st","consentRef":"c","consentVerified":true},"actor":{"id":"u","stayId":"st","verifiedStayAccess":true},"now":100};
test("partner owns request",()=>(x=>eq(externalServiceRequest(x).ownerApp,'naxa-services'))(x));
test("no consent denied",()=>(x=>eq(externalServiceRequest({...x,request:{...x.request,consentVerified:false}}).status,'review_required'))(x));
test("no fictitious acceptance",()=>(x=>eq(externalServiceRequest(x).acceptedByProvider,false))(x));
