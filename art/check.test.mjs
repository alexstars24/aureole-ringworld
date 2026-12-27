import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Document} from '@gltf-transform/core';
import {inspect,review} from './check.mjs';

function single(){
  const doc=new Document();
  const pos=doc.createAccessor().setType('VEC3').setArray(new Float32Array([0,0,0,0,2,0,1,0,1]));
  const p=doc.createPrimitive().setAttribute('POSITION',pos);
  const mesh=doc.createMesh('ash').addPrimitive(p);
  doc.createNode().setMesh(mesh);doc.createNode().setMesh(mesh);
  return {doc,p,pos};
}
test('shared geometry counts once; missing or broken streams stop the build',()=>{
  const {doc,p,pos}=single();
  const model=inspect(doc).models.ash;
  assert.equal(model.triangles,1);assert.equal(model.instances,2);
  assert.deepEqual(model.dimensions,[1,2,1]);
  pos.getArray()[2]=NaN;
  assert.throws(()=>inspect(doc),/invalid vertex/);
  pos.getArray()[2]=0;
  p.setIndices(doc.createAccessor().setArray(new Uint16Array([1,2,3])));
  assert.throws(()=>inspect(doc),/invalid index/);
});
test('cost is advisory; loss of a named model is not',()=>{
  const report=inspect(single().doc);
  review(report,{models:{ash:{triangles:.5}}});
  assert.equal(report.warnings.length,1);
  assert.throws(()=>review(report,{models:{missing:{}}}),/Missing required/);
});

test('report separate buffers with identical positions and topology',()=>{
  const {doc,p}=single();
  doc.createMesh('ash copy').addPrimitive(p.clone());
  assert.deepEqual(inspect(doc).warnings,['ash copy repeats ash']);
});
