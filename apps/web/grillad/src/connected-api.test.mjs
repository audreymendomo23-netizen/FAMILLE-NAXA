import test from 'node:test';import assert from 'node:assert/strict';import {client,configuredEndpoint,periodBounds} from './connected-api.mjs';
const url='https://test.supabase.co/functions/v1/grillad',key='sb_publishable_test';
test('scope and public key only',()=>{assert.equal(configuredEndpoint(url,key),true);assert.equal(configuredEndpoint(url,'sb_secret_test'),false);assert.equal(configuredEndpoint(url.replace('grillad','zipple'),key),false)});
test('authenticated no-store transport and original event',async()=>{const c=client(url,key,async(u,i)=>{assert.equal(i.headers.Authorization,'Bearer caller');assert.equal(i.cache,'no-store');assert.equal(JSON.parse(i.body).event,'same-event');return new Response(JSON.stringify({result:{ok:true}}))});assert.deepEqual(await c({action:'mutate',event:'same-event'},'caller'),{ok:true})});
test('periods calendar',()=>{assert.deepEqual(periodBounds('2026-11-27','semaine'),{from:'2026-11-23',to:'2026-11-27'});assert.equal(periodBounds('2026-11-27','annee').from,'2026-01-01')});

const batch = {
  action: 'offline_batch',
  org: '00000000-0000-4000-8000-000000000001',
  site: '00000000-0000-4000-8000-000000000002',
  event: '00000000-0000-4000-8000-00000000000A',
  lines: [
    {event: '00000000-0000-4000-8000-00000000000B', operation: 'prepare'},
    {event: '00000000-0000-4000-8000-00000000000C', operation: 'sell'},
  ],
};
const cancel = {...batch, action: 'offline_cancel'};
const receipt = {id: batch.event.toLowerCase(), count: 2, results: batch.lines.map(({event}) => ({id: event.toLowerCase()}))};
const unconfirmed = {name: 'Error', message: 'OFFLINE_RECEIPT_UNCONFIRMED', status: 200};

test('offline retry only confirms the receipt for the same batch and ordered lines', async () => {
  const badReceipts = [null, {count: 2}, {...receipt, id: batch.org}, {...receipt, count: 1},
    {...receipt, results: [receipt.results[0]]}, {...receipt, results: [...receipt.results].reverse()}];
  const replies = [...badReceipts, receipt, receipt];
  const requests = [];
  const send = client(url, key, async (_url, options) => {
    requests.push(JSON.parse(options.body));
    return Response.json({result: replies.shift()});
  });

  for (let attempt = 0; attempt < badReceipts.length; attempt++) await assert.rejects(send(batch, 'caller'), unconfirmed);
  assert.deepEqual(await send(batch, 'caller'), receipt);
  assert.deepEqual(await send(batch, 'caller'), receipt);
  assert.deepEqual(requests, Array.from({length: badReceipts.length + 2}, () => batch));
});

test('offline cancellation requires an exact tombstone or a receipt for the already committed batch', async () => {
  const cancelled = {status: 'cancelled', id: receipt.id};
  const committed = {status: 'committed', result: receipt};
  const send = result => client(url, key, async () => Response.json({result}))(cancel, 'caller');

  for (const bad of [{status: 'cancelled'}, {...cancelled, id: batch.site}, {status: 'committed'},
    {...committed, result: {...receipt, id: batch.site}}, {status: 'unknown', id: receipt.id}]) {
    await assert.rejects(send(bad), unconfirmed);
  }
  assert.deepEqual(await send(cancelled), cancelled);
  assert.deepEqual(await send(committed), committed);
});

test('ordinary builds reject hosted replay route',()=>assert.equal(configuredEndpoint('https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/grillad-replay',key),false));

test('direct and multi-partner public orders require the original order receipt and a valid status and amount', async () => {
  const order=batch.event.toLowerCase(), valid={id:order,status:'submitted',total:2000};
  const requests=[
    {action:'connect_submit',order,lines:[{item:batch.site,qty:2}]},
    {action:'connect_status',order},
    {action:'market_request',operation:'submit',link:batch.org,order,lines:[{item:batch.site,qty:2}]},
    {action:'market_request',operation:'status',link:batch.org,order}
  ];
  for(const req of requests){
    const sent=[];
    const bad=[null,{...valid,id:batch.site},{...valid,status:'unknown'},{...valid,total:-1},{...valid,total:'2000'}];
    const replies=[...bad,valid,{...valid,status:'ready'}];
    const send=client(url,key,async(_url,options)=>{sent.push(JSON.parse(options.body));return Response.json({result:replies.shift()})});
    for(const ignored of bad)await assert.rejects(send(req),{message:'CONNECT_RECEIPT_UNCONFIRMED',status:200});
    assert.deepEqual(await send(req),valid);
    assert.deepEqual(await send(req),{...valid,status:'ready'});
    assert.deepEqual(sent,Array.from({length:bad.length+2},()=>req));
  }
});
