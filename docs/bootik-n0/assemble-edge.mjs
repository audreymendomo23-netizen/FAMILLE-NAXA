// Assemble only canonical, reviewed BOOTIK files for Edge qualification and deployment.
import {mkdirSync,copyFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const dest=process.argv[2];if(!dest)throw Error('DESTINATION_REQUIRED');
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
mkdirSync(dest,{recursive:true});
for(const file of ['index.ts','edge-handler.mjs'])copyFileSync(resolve(root,'supabase/functions/bootik-gateway',file),resolve(dest,file));
for(const file of ['service.mjs','stock-import.mjs','runtime-config.mjs'])copyFileSync(resolve(root,'apps/server/bootik',file),resolve(dest,file));
