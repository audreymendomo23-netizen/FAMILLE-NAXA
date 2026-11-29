const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const dir=process.argv[2],raw=fs.readFileSync(path.join(dir,'raw.dump'));
const key=crypto.randomBytes(32),iv=crypto.randomBytes(12),aad=Buffer.from('COTIZ-B1-B2:SQL:LAB:V1');
const cipher=crypto.createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(aad);
const encrypted=Buffer.concat([cipher.update(raw),cipher.final()]),tag=cipher.getAuthTag();
const manifest={format:1,scope:'public.cz_b1_*,public.cz_b2_*',bytes:raw.length,sha256:crypto.createHash('sha256').update(raw).digest('hex'),iv:iv.toString('hex'),tag:tag.toString('hex')};
const manifestBytes=Buffer.from(JSON.stringify(manifest));
const seal=crypto.createHmac('sha256',key).update(manifestBytes).digest();
fs.writeFileSync(path.join(dir,'archive.gcm'),encrypted);fs.writeFileSync(path.join(dir,'manifest.json'),manifestBytes);
function decrypt(data,meta=manifestBytes){
 assert(crypto.timingSafeEqual(crypto.createHmac('sha256',key).update(meta).digest(),seal));
 const m=JSON.parse(meta);assert.equal(m.scope,'public.cz_b1_*,public.cz_b2_*');
 const d=crypto.createDecipheriv('aes-256-gcm',key,Buffer.from(m.iv,'hex'));d.setAAD(aad);d.setAuthTag(Buffer.from(m.tag,'hex'));
 const result=Buffer.concat([d.update(data),d.final()]);assert.equal(result.length,m.bytes);assert.equal(crypto.createHash('sha256').update(result).digest('hex'),m.sha256);return result;
}
const damaged=Buffer.from(encrypted);damaged[0]^=1;assert.throws(()=>decrypt(damaged));assert.throws(()=>decrypt(encrypted,Buffer.from('{}')));
fs.writeFileSync(path.join(dir,'restored.dump'),decrypt(fs.readFileSync(path.join(dir,'archive.gcm'))));key.fill(0);fs.unlinkSync(path.join(dir,'raw.dump'));console.log('COTIZ_BACKUP_GCM_MANIFEST_TAMPER_PASS');
