import {mkdirSync,copyFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const dest=process.argv[2];if(!dest)throw Error('DESTINATION_REQUIRED');
const root=fileURLToPath(new URL('../../../',import.meta.url));mkdirSync(dest,{recursive:true});
for(const file of ['index.ts','fixed-rpc-pool.mjs','native-query-catalog.mjs','legal-documents.mjs'])copyFileSync(new URL(file,import.meta.url),resolve(dest,file));
for(const file of ['service.mjs','stock-import.mjs'])copyFileSync(resolve(root,'apps/server/bootik',file),resolve(dest,file));
copyFileSync(resolve(root,'supabase/functions/bootik-gateway/edge-handler.mjs'),resolve(dest,'edge-handler.mjs'));
