import {readFileSync} from 'node:fs';
import {canonicalApply} from '../../web/kultiva/canonical-core.mjs';
const input=JSON.parse(readFileSync(0,'utf8'));
const result=canonicalApply(input.state,input.siteId,input.command);
process.stdout.write(JSON.stringify(result));
