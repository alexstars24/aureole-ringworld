import {survey,type SurveyInput} from './survey.ts';
self.onmessage = ({data}:MessageEvent<SurveyInput>)=>{
  const maps=survey(data);
  const buffers=Object.values(maps).filter(v=>ArrayBuffer.isView(v)).map(v=>(v as ArrayBufferView).buffer);
  self.postMessage(maps,{transfer:[...buffers,maps.shore.dist.buffer,maps.shore.level.buffer]});
};
