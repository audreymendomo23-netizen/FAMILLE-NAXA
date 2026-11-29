// Expose exact compiled source modules only inside the disposable test build.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');const app=path.join(root,'apps/web/cotiz');const ts=require(path.join(app,'node_modules/typescript'));
const out=path.join(app,'dist/__qa');assert(fs.existsSync(path.join(app,'dist/index.html')));fs.mkdirSync(out,{recursive:true});
for(const name of ['offline','session-vault']){const source=fs.readFileSync(path.join(app,'src',name+'.ts'),'utf8');const r=ts.transpileModule(source,{fileName:name+'.ts',reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}});assert(!r.diagnostics?.some(x=>x.category===ts.DiagnosticCategory.Error));fs.writeFileSync(path.join(out,name+'.mjs'),r.outputText)}
