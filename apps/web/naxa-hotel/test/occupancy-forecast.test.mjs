import test from 'node:test';import assert from 'node:assert/strict';
import {occupancyForecast} from '../src/occupancy-forecast.mjs';
const eq=assert.equal;
const f={"siteId":"a","organizationId":"o","from":"2027-01-01","days":2,"asOf":100,"inventory":[{"siteId":"a","organizationId":"o","roomId":"1","blocks":[]},{"siteId":"a","organizationId":"o","roomId":"2","blocks":[{"from":"2027-01-02","until":"2027-01-03"}]}],"reservations":[{"siteId":"a","organizationId":"o","id":"r","roomId":"1","arrival":"2027-01-01","departure":"2027-01-02","status":"confirmed"},{"siteId":"a","organizationId":"o","id":"p","roomId":"2","arrival":"2027-01-01","departure":"2027-01-02","status":"provisional"}]};
test("half-open occupancy and provisional separate",()=>{const x=occupancyForecast(f);eq(x.days[0].confirmedOccupancy,50);eq(x.days[0].pendingRooms,1);eq(x.days[1].confirmed,0);eq(x.days[1].sellable,1)});
test("duplicate confirmed occupancy not hidden",()=>eq(occupancyForecast({...f,reservations:[...f.reservations,{...f.reservations[0],id:'r2'}]}).reason,'CONFLICT_REVIEW'));
test("blocked room confirmed conflict",()=>eq(occupancyForecast({...f,reservations:[{...f.reservations[0],roomId:'2',departure:'2027-01-03'}]}).reason,'CONFLICT_REVIEW'));
test("foreign site rejected",()=>eq(occupancyForecast({...f,inventory:[{...f.inventory[0],siteId:'b'}]}).reason,'INVALID_INVENTORY'));
