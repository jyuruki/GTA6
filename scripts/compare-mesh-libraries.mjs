// Audit a format-only change against the preceding plain Blender exports.
// Run from the checkout being verified with the prior commit as the argument.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {studioMesh} from '../studio-mesh.js';

const root=new URL('../',import.meta.url);
const git=(...args)=>execFileSync('git',args,{cwd:fileURLToPath(root),maxBuffer:16<<20});
const id=process.argv[2];
if(!id)throw Error('Provide a commit with the earlier unshared exports');
const base=git('rev-parse','--verify','--end-of-options',id+'^{commit}').toString().trim();
const oldFiles=new Set(git('ls-tree','--name-only',base).toString().split('\n'));
const digest=createHash('sha256');
let libraries=0,models=0,parts=0,bytes=0,vertices=0,polygons=0;
let oldSize=0,newSize=0,oldGzip=0,newGzip=0;

for(const file of readdirSync(root).sort()){
  if(!/^studio-[\w-]+\.js$/.test(file)||!oldFiles.has(file))continue;
  const url=new URL(file,root),current=readFileSync(url);
  if(!current.toString('utf8',0,200).includes('export default meshLibrary('))continue;
  const earlier=git('show',base+':'+file);
  if(!earlier.toString('utf8',0,150).includes('export default {'))continue;
  const plain=JSON.parse(earlier.toString().split('export default ')[1].trim().replace(/;$/,''));
  const {default:shared}=await import(url);
  assert.deepEqual(Object.keys(plain),Object.keys(shared),file);
  // The final model first exercises runs crossing earlier part boundaries.
  for(const name of Object.keys(plain).reverse()){
    const m=plain[name],n=shared[name],label=file+' '+name;
    assert.deepEqual(m.palette,n.palette,label);
    assert.deepEqual(m.meta,n.meta,label);
    assert.equal(m.scale,n.scale,label);
    assert.equal(m.parts.length,n.parts.length,label);
    const decoded=studioMesh(n);
    for(const [j,p] of n.parts.entries()){
      const original=m.parts[j];
      assert.deepEqual(p.slice(0,3),original.slice(0,3),label);
      assert.deepEqual(p.slice(4),original.slice(4),label);
      assert.equal(p[3].edges,original[3].startsWith('!'),label);
      const {stream,start,end}=p[3];
      const raw=stream(end).subarray(start,end);
      const expected=Buffer.from(original[3].replace(/^!/,''),'base64');
      assert.equal(Buffer.compare(expected,raw),0,label+' part '+j);
      digest.update(raw);
      bytes+=raw.length;
      vertices+=decoded[j].vertices.length;
      polygons+=decoded[j].faces.length;
      parts++;
    }
    assert.deepEqual(decoded,studioMesh(m),label);
    models++;
  }
  oldSize+=earlier.length;newSize+=current.length;
  oldGzip+=gzipSync(earlier,{level:9}).length;newGzip+=gzipSync(current,{level:9}).length;
  libraries++;
}
assert(libraries>0,'No converted libraries found');
console.log({base,libraries,models,parts,bytes,vertices,polygons,sha256:digest.digest('hex'),
  oldSize,newSize,oldGzip,newGzip});
