// Habitat studies on the left, actual GLB captures on the right.
import sharp from 'sharp';
import {names} from './names.mjs';
const habitat=[
  ['grass-scale-studies',0,1,3,'Valley broadleaf'],
  ['grass-scale-studies',1,0,3,'Upland conifer'],
  ['savanna-studies',1,0,1,'Savanna crown'],
  ['wilds',0,1,2,'Berry brush'],
  ['wilds',0,1,2,'Forest fern'],
  ['wilds',0,0,2,'Meadow grass']
];
export async function guide(browser,out,views){
  const page=await browser.newPage({viewport:{width:1620,height:2360}});
  let rows='';
  for(const [i,[file,col,row,count,title]] of habitat.entries()){
    const ref=sharp('docs/concepts/'+file+'.jpg');
    const {width,height}=await ref.metadata();
    const w=Math.floor(width/2),h=Math.floor(height/count);
    const clip=await ref.extract({left:col*w+3,top:row*h+3,width:w-6,height:h-6})
      .resize(430,242,{position:i===3?'north':'south'}).jpeg({quality:90}).toBuffer();
    const img=bytes=>'<img src="data:image/jpeg;base64,'+bytes.toString('base64')+'">';
    rows+='<section><aside>'+img(clip)+'<h2>0'+(i+1)+' &nbsp; '+names[i]+' <small>'+title+'</small></h2></aside>'+
      views[i].map(img).join('')+'</section>';
  }
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;}main{padding:48px 48px 32px;color:#233c30;background:#f7f4eb;font:20px Arial,sans-serif}
    header{display:flex;align-items:baseline;justify-content:space-between;border-bottom:2px solid #344936}
    h1,h2{font:normal 70px Georgia,serif;margin:0 0 20px;letter-spacing:-2px}
    h2{font-size:32px;letter-spacing:-1px;margin:12px 0 0}small{font:21px Arial;float:right;padding-top:9px;letter-spacing:0}
    section,nav{display:grid;grid-template-columns:430px repeat(3,1fr);gap:12px;align-items:center}
    nav{font:18px monospace;text-transform:uppercase;letter-spacing:2px;padding:19px 0}
    section{padding:11px 0;border-top:1px solid #b8b9a8}img{width:100%;display:block}
    footer{border-top:2px solid #344936;padding:19px 0 0;font-size:19px}
    </style><main><header><h1>Ringworld &nbsp; / &nbsp; Herbarium</h1><div>04 &nbsp; · &nbsp; Six studies in isolation</div></header>
    <nav><div>Habitat study</div><div>Near &nbsp; / &nbsp; 1×</div><div>Middle &nbsp; / &nbsp; 1.8×</div><div>Far &nbsp; / &nbsp; 3.6×</div></nav>
    ${rows}<footer>Concept crops at left. The same plant at increasing camera distances at right. Each row is framed independently. No world placement.</footer></main>`);
  await page.locator('main').screenshot({path:out+'Field-guide.jpg',quality:92});
  await page.close();
}
