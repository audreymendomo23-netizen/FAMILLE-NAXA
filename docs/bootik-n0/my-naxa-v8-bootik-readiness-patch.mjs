import {createHash} from "node:crypto";
import {readFile, writeFile} from "node:fs/promises";

const baseHash = "2224b937f6790b5e698f88d9c0a63c24d6084b837af8d76ca62a9151b7406346";
const resultHash = "4ac2414489d845aff0aa929f01c5599ae6a62f0d2ca576942fbf3d7cc071ba3e";
const oldExpression = "d?.status==='ready'&&d?.transport==='fixed-rpc-v1'";
const newExpression = "d?.status==='ready'&&['fixed-rpc-v1','fixed-rpc-v2-candidate'].includes(d?.transport)";
const sha256 = data => createHash("sha256").update(data).digest("hex");

const [source, destination, ...extra] = process.argv.slice(2);
if (!source || !destination || extra.length) throw new Error("Provide the exact v8 handler and a new candidate path.");
const original = await readFile(source, "utf8");
if (sha256(original) !== baseHash || original.split(oldExpression).length !== 2) {
  throw new Error("Hosted handler does not match the reviewed v8 source. Re-audit before adapting.");
}
const candidate = original.replace(oldExpression, newExpression);
if (sha256(candidate) !== resultHash) throw new Error("Candidate checksum does not match review.");
await writeFile(destination, candidate, {flag:"wx", mode:0o600});
console.log("MY_NAXA_BOOTIK_V8_COMPATIBILITY_CANDIDATE_VERIFIED");
