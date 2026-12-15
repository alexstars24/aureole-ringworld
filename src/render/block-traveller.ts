// Block-print traveller. Each drawing is a set of coloured cells with a
// start depth and a thickness. Adjacent cells share a surface, not a mesh per
// cube. One indexed mesh per moving part, including its inset details.
import * as T from 'three/webgpu';

const inks:Record<string,number>={
  // Walnut hair, warm skin, dark glass and a glint of sky.
  h:0x48302c,H:0x2e2023,s:0x5c3e32,S:0x79503d,t:0x945f42,
  f:0xf3bd8d,p:0xde9671,E:0x241d24,i:0x275257,w:0xfff2ce,
  // Ink-blue coat, pale stitching, vermilion lining, leather and brass.
  N:0x142533,n:0x203748,b:0x255063,B:0x316778,l:0x508792,L:0x83a89f,
  a:0xefe0b4,d:0x642331,r:0xa7322c,R:0xcd492c,o:0xe77036,
  x:0x322332,k:0x502e2c,K:0x72402d,m:0x905137,M:0xb27042,
  g:0xd39444,G:0xffcd72,j:0x348580,J:0x72d9b6,
};

type Piece=(parent:T.Group,g:T.BufferGeometry,c:number)=>void;
function joint(parent:T.Group,x:number,y:number,z:number){
  const part=new T.Group();part.position.set(x,y,z);parent.add(part);return part;
}

// Integer lattice, local to each joint. The small bounds keep the visibility
// lookup and the three samples of corner occlusion independent of world scale.
function carving(piece:Piece,part:T.Group,unit:number,origin=[0,0,0]){
  const grid=new Map<number,string>();
  const id=(x:number,y:number,z:number)=>x+32+(y+32)*64+(z+32)*4096;
  function fill(ink:string,x:number,y:number,z:number,w:number,h:number,d:number){
    if(!(ink in inks))throw Error('Unknown ink '+ink);
    for(let i=x;i<x+w;i++)for(let j=y;j<y+h;j++)for(let k=z;k<z+d;k++)grid.set(id(i,j,k),ink);
  }
  function print(x:number,top:number,z:number,rows:string[],depth=1){
    rows.forEach((row,y)=>[...row].forEach((ink,i)=>{if(ink!=='.')fill(ink,x+i,top-y-1,z,1,1,depth);}));
  }
  // A side elevation, read from the nape towards the face.
  function profile(x:number,top:number,z:number,rows:string[]){
    rows.forEach((row,y)=>[...row].forEach((ink,i)=>{if(ink!=='.')fill(ink,x,top-y-1,z+i,1,1,1);}));
  }
  function finish(){
    const pos:number[]=[],indices:number[]=[],colors:number[]=[];
    const stride=[1,64,4096],dye=new T.Color();
    for(const [key,ink] of grid){
      const p=[(key&63)-32,((key>>6)&63)-32,(key>>12)-32];
      dye.setHex(inks[ink]);
      for(let n=0;n<3;n++)for(const side of [1,-1]){
        const outside=key+side*stride[n];if(grid.has(outside))continue;
        const u=(n+(side>0?1:2))%3,v=3-u-n,start=pos.length/3;
        for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
          const du=stride[u]*(a*2-1),dv=stride[v]*(b*2-1);
          const occlusion=+grid.has(outside+du)+ +grid.has(outside+dv)+ +grid.has(outside+du+dv);
          const value=1-.115*occlusion;
          for(let j=0;j<3;j++)pos.push(origin[j]+(p[j]+(j===n?+(side>0):j===u?a:b))*unit);
          colors.push(dye.r*value,dye.g*value,dye.b*value);
        }
        indices.push(start,start+1,start+2,start,start+2,start+3);
      }
    }
    const g=new T.BufferGeometry();g.setIndex(indices);
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();piece(part,g,0);
  }
  return {fill,print,profile,finish};
}

export function blockTraveller(group:T.Group,{piece}:{piece:Piece}){
  const root=joint(group,0,.86,0),spine=joint(root,0,0,0),head=joint(spine,0,.535,.012);
  const eyes=joint(head,0,.076,0),tail=joint(head,0,.092,-.166);
  // An open face, asymmetric swept fringe and a two-tooth enamel comb.
  const hair=carving(piece,head,.025);
  hair.fill('f',-7,-2,-5,14,12,12);
  hair.fill('h',-8,1,-7,16,10,11);
  hair.fill('s',-7,11,-6,14,1,12);
  hair.fill('h',-6,12,-4,12,1,8);
  hair.fill('H',-7,-1,-7,14,5,5);
  hair.print(-8,12,7,[
    '..sssshhssssh...',
    '.hssSsshhsssshH.',
    'hssSsshhhshssshH',
    'ssSsshhhHhhhsssh',
    'sSsshhhH..hhhssh',
    'ssshhH......hhsh',
    'shhH.........hhh',
    'hh.............h',
    'hh.............h',
    '.h.............h',
    '.h.............h',
    '...............h',
  ],1);
  hair.print(-7,10,6,[
    'hhhhhhhhhhhhhh','hhhhhhHHhhhhhh','hhhhHHpppHHhhh','hhHHppfffppHHh',
    'HHppffffffffpH','pffffffffffffp','pffffffffffffp','pffffffffffffp',
    'pffffffffffffp','pffffffffffffp','pffffffffffffp','ppffffffffffpp',
  ]);
  hair.print(-8,12,-8,[
    '..hhssshhhssh...', '.hssSsshhhssssh.', 'hhssshhssssshhhh',
    'hssshhssssshhhsh', 'sshhsssshShhsshh', 'shhssssShhhsshhh',
    'hhsssshHhsshhhsh', 'hsshhhHHhhhhhssh', 'hhhhhHHHHhhhsshh',
    '.hHHHHHHHHhhhhh.', '..HHHHHHHHHHHH..',
  ],2);
  for(const k of [-1,1]){
    hair.fill('h',k<0?-8:7,3,-6,1,8,13);
    hair.profile(k<0?-8:7,11,-7,[
      '..hhssssshh...', '.hhsssSSssshh.', 'hhssSsssssShhh',
      'hsssShhsshhssh', 'sssshhshhhhssh', 'sshhhshhhHHhsh',
      'hhhhhhhhH..Hhh', 'hhHhhhHH....hh', 'HHHHHHH.....hh',
    ]);
    hair.fill('p',k<0?-8:7,0,1,1,3,3);
    hair.fill('g',k<0?-8:7,-1,2,1,2,1);
    hair.fill('J',k<0?-8:7,-2,2,1,1,1);
    hair.fill('H',k<0?-8:7,1,5,1,5,2);
  }
  hair.fill('g',-8,7,-2,1,1,5);hair.fill('G',-8,8,2,1,1,3);
  hair.print(-8,7,8,['.gG','GJg','.g.']);hair.finish();
  const gaze=carving(piece,eyes,.0125,[0,0,.176]);
  for(const x of [-10,5])gaze.print(x,3,0,['EEEEE','.wEE.','.EEE.','.EiE.','.iii.']);
  gaze.finish();
  const knot=carving(piece,tail,.025);
  knot.fill('H',-3,-2,-3,6,5,3);knot.fill('g',-4,-1,-3,8,2,2);
  knot.print(-5,4,-6,['..shhssh..','.sshhsSsh.','hsshsSsshH','hshhsShhhH','HhhsshhshH','.hhsshshh.','..hhHhhh..','....HH....'],4);
  knot.print(-4,3,-7,['..sSsh..','.shsSsh.','hshShhsS','Hhshhssh','.hhsSsh.','..hhh...']);
  knot.print(-6,2,-5,['.........gGJ','gGG......GJg','..g.......g.']);
  knot.fill('g',4,0,-4,1,1,1);knot.finish();

  const coat=carving(piece,spine,.025);
  coat.fill('n',-7,-3,-4,14,21,8);coat.fill('b',-7,6,-5,14,11,10);
  coat.fill('p',-3,16,-3,6,6,6);
  // The sash runs under the collar and continues to the map case on the back.
  coat.print(-7,17,5,[
    'nBBllBBBBllBBn','nnKMBBlBBllBbn','nbKmmBBabBBbbn','nBbKmmBaBBbbbn',
    'nBbbKmmGbBbbBn','nbbbbKmmgbbbbn','nbbbbbKmmbbbbn','nbbbbbgKmmbbbn',
    'nbbbblagKmmBbn','nbbbbnanbKmmbn','nnbbbnanbbKmmn',
  ]);
  coat.print(-7,17,-6,[
    'nKmmllBBllBBbn','nbKmmlBBllBBbn','nbbKmmBllBBbbn','nbbbKmmlBBbbbn',
    'nbbbBKmmBbbbbn','nbbbbBKmmBBbbn','nbbbbBbKmmBbbn','nbbbbBbbKmmbbn',
    'nnbbbBbbbKmmnn','nnnbbBbbbbKmmn','nnnbbBbbbbbkKn',
  ]);
  coat.fill('k',-8,3,-5,16,3,10);coat.fill('K',-7,4,5,14,1,1);
  coat.print(-2,6,6,['gGGg','GkkG','gGGg']);
  coat.fill('b',-8,-4,-5,16,7,10);coat.fill('n',-8,-5,-5,16,1,10);
  coat.print(-8,3,5,['nbBbblNaNlbBbBbn','nbbbblNaNlbBbbbn','nbbbblNaNlbbBbbn','nbBbblNaNlbbBbbn','nBbBbLN.NLbBbbbn','lLlllL...LllllLl','aaaaaa...aaaaaaa']);
  coat.print(-8,2,-6,['nbBBbnnbbnnBBbbn','nbBBbnnbbnnBBbbn','nbBBbnnbbnnBBbbn','nbBBbnnbbnnBBbbn','lLllll....llllLl','aaaaaa....aaaaaa']);
  coat.fill('d',-7,15,-6,14,4,12);coat.fill('r',-6,18,-6,12,2,12);
  coat.print(-7,20,6,['.orRRRrrrrRRr.','rRrrrrrRRRrrrd','RrrdrRRRRrrddr','rrRRRrrrdrrRRr','drroorrrRRRrrd','..drrRRRrrrd..','....drrrrd....','......dd......']);
  coat.print(-7,20,-7,['.rrrrRRRRRrrr.','rRRRRrrrrrrRRr','rrrrrrRRRRRrrd','drrrrrrrrrrrdd','..ddrrrrrrdd..','.....dddd.....']);
  coat.print(-7,18,7,['.Gg.','GJjg','gjjG','.gG.']);coat.finish();
  const scarf=joint(spine,-.096,.443,-.179);
  const ends=carving(piece,scarf,.025);
  ends.print(-2,1,-1,['drrRo','drRRr','rRRrd','rRrrd','RRrdr','rrrdr','rRrdr','rRrdr','rrrdr','rrrd.','rRrd.','rRrd.','GGgd.','rRrd.','rrrd.','dr.d.','d....']);ends.finish();
  const bag=joint(spine,.119,.032,-.144);
  const pouch=carving(piece,bag,.025);
  pouch.fill('k',-5,-4,-3,10,8,4);
  pouch.print(-5,4,-4,['kmmMMMMmmk','mMMmMMmmmK','KMmmmmmmmK','kKmMGgmmKk','kkkKGGKkkk','kKmMkkmmKk','kKmmkkmmKk','.kkkkkkkk.']);
  pouch.print(-4,6,-3,['.aaaaa..','aawwaaa.'],2);pouch.finish();
  const limbs=[-1,1].map(k=>{
    const thigh=joint(root,k*.092,0,0),knee=joint(thigh,0,-.396,0),foot=joint(knee,0,-.388,0);
    const arm=joint(spine,k*.232,.37,0),elbow=joint(arm,0,-.288,0),hand=joint(elbow,0,-.245,0);
    const trousers=carving(piece,thigh,.026,[.013,0,0]);
    trousers.fill('N',-4,-16,-3,7,17,6);trousers.fill('n',-3,-14,3,5,12,1);
    trousers.fill('n',-4,-14,-4,6,10,1);trousers.finish();
    const gaiter=carving(piece,knee,.025);
    gaiter.fill('x',-3,-16,-3,6,17,6);gaiter.fill('k',-3,-14,-3,6,10,6);
    gaiter.fill('K',-3,-6,-4,6,3,8);gaiter.fill('m',-3,-4,-4,6,1,8);
    gaiter.fill('K',-3,-14,-4,6,2,8);gaiter.fill('g',k>0?2:-3,-13,3,1,1,1);gaiter.profile(k>0?2:-3,-3,-3,['mmmmmm','KKkgGK','KKkGgK','kkkKkk']);gaiter.finish();
    const boot=carving(piece,foot,.025,[0,.012,0]);
    boot.fill('k',-3,-3,-3,6,4,7);boot.fill('K',-3,-3,3,6,3,4);
    boot.fill('x',-3,-4,-3,6,1,10);boot.fill('m',-2,-1,6,4,1,1);boot.finish();
    const sleeve=carving(piece,arm,.025);
    sleeve.fill('b',-3,-12,-3,6,15,6);sleeve.fill('B',-3,-5,-4,6,7,8);
    sleeve.fill('n',-3,-5,-4,6,2,8);sleeve.fill('a',-3,-4,-4,6,1,8);
    sleeve.fill('N',-3,-12,-3,6,2,6);
    sleeve.profile(k>0?2:-3,2,-4,['bbBBBBbb','bBBllBBb','BBlLllBB','bbBlLBbb','nnbBBbnn']);
    sleeve.finish();
    const cuff=carving(piece,elbow,.025);
    cuff.fill('n',-3,-10,-3,6,11,6);cuff.fill('K',-3,-10,-3,6,5,6);
    cuff.fill('k',-3,-9,-3,6,1,6);cuff.fill('g',-3,-6,-3,6,1,6);cuff.finish();
    const glove=carving(piece,hand,.025);
    glove.fill('k',-2,-5,-2,4,6,4);glove.fill('K',k<0?2:-3,-3,0,1,3,2);
    glove.fill('K',-2,-4,-2,4,1,4);glove.fill('m',-2,-2,-2,4,1,4);
    glove.fill('g',k<0?-2:1,-2,-2,1,1,1);glove.finish();
    return {thigh,knee,foot,arm,elbow,hand,k};
  });
  return {root,spine,head,eyes,tail,bag,scarf,limbs};
}
