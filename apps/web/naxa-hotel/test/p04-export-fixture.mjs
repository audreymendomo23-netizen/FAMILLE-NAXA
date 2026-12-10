import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {hotelReportBytes} from '../server/report-p04-formats.mjs';
const dir=process.argv[2];mkdirSync(dir,{recursive:true});
const report={status:'prepared',date:'2026-12-09',siteName:'Hotel Lab Akwa',metrics:{arrivals:1,departures:1,sellableRooms:10,occupiedRooms:5,priorityCleaning:1,openFaults:0,unpaidXaf:1250},occupancyPercent:50,guestName:'PRIVATE_FIXTURE'};
for(const format of ['pdf','xlsx']){const out=hotelReportBytes(report,format);if(out.status!=='available')throw Error('EXPORT');writeFileSync(join(dir,'rapport.'+format),out.bytes)}
