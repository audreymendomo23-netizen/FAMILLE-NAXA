import test from 'node:test';import assert from 'node:assert/strict';
import {consolidateSites} from '../src/operations/duo-consolidation.mjs';
const eq=assert.equal;
const agg={"appId":"naxa-hotel","organizationId":"o","period":"2026-12-09","actor":{"appId":"naxa-hotel","organizationId":"o","role":"group_director","siteIds":["a","b"]},"expectedSiteIds":["a","b"],"snapshots":[{"appId":"naxa-hotel","organizationId":"o","period":"2026-12-09","siteId":"a","status":"verified","asOf":95,"sellableRooms":10,"occupiedRooms":8,"roomRevenue":10000},{"appId":"naxa-hotel","organizationId":"o","period":"2026-12-09","siteId":"b","status":"verified","asOf":98,"sellableRooms":30,"occupiedRooms":12,"roomRevenue":20000}],"now":100,"maxAgeMs":10};
test("weighted group occupancy",()=>{const x=consolidateSites(agg);eq(x.ratioPercent,50);eq(x.totals.roomRevenue,30000)});
test("missing or stale site is partial",()=>{eq(consolidateSites({...agg,snapshots:[agg.snapshots[0]]}).status,'partial');eq(consolidateSites({...agg,maxAgeMs:1}).status,'partial')});
test("manager cannot read another site",()=>eq(consolidateSites({...agg,actor:{...agg.actor,role:'site_manager',siteIds:['a']}}).reason,'SCOPE_OR_CONTEXT'));
test("duplicate and cross-org snapshots denied",()=>{eq(consolidateSites({...agg,snapshots:[agg.snapshots[0],agg.snapshots[0]]}).reason,'INVALID_SNAPSHOT');eq(consolidateSites({...agg,snapshots:[{...agg.snapshots[0],organizationId:'x'}]}).reason,'INVALID_SNAPSHOT')});
