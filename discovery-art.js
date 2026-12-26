import * as T from './three.js';
import {align,ground,pos,up} from './world.js';
import {plots} from './growth.js?v=070';
import {lots} from './precinct.js';

const {PI,sin,cos}=Math,turn=2*PI;
const frame=0x19334b,porcelain=0xfff5da;
const enamel=[0xf47c21,0x16bca9,0xffbe29,0x9256ed];
const glow=[0xffba52,0x66ffdf,0xffed77,0xe3a2ff];

// Reproduce the two deck heights once at installation. The carrier orbits
// outside the library's suspended jewel or the lab's spinning specimen.
function mount([x,z],home){
  const normal=up(x,z),origin=pos(x,z);
  let top=home?ground(x,z):Math.max(.16,ground(x,z));
  const steps=home?20:24;
  for(const r of home?[1.53]:[.6,1.16])for(let i=0;i<steps;i++){
    const u=x+r*sin(i*turn/steps),v=z+r*cos(i*turn/steps);
    top=Math.max(top,pos(u,v,ground(u,v)).sub(origin).dot(normal))
  }
  return align(new T.Group(),x,z,top+(home?.24+3.35:.25+2.72))
}

// Group rigid parts by material for both the GPU and canvas renderers.
class Batch {
  points=[];normals=[];colours=[];indices=[];
  add(shape,colour,y=0,r=0,yaw=0){
    const start=this.points.length/3,c=new T.Color(colour);
    shape.translate(0,y,r).rotateY(yaw);
    const {position,normal}=shape.attributes;
    this.points.push(...position.array);
    this.normals.push(...normal.array);
    for(let i=0;i<position.count;i++)this.colours.push(c.r,c.g,c.b);
    if(shape.index)for(const k of shape.index.array)this.indices.push(k+start);
    else for(let k=0;k<position.count;k++)this.indices.push(k+start);
    shape.dispose()
  }
  hoop(r,w,c,h=0){
    this.add(new T.TorusGeometry(r,w,5,28).rotateX(PI/2),c,h)
  }
  mesh(parent,material){
    const g=new T.BufferGeometry();
    for(const [key,a] of [['position',this.points],['normal',this.normals],['color',this.colours]])
      g.setAttribute(key,new T.Float32BufferAttribute(a,3));
    g.setIndex(this.indices);
    const piece=new T.Mesh(g,material);
    parent.add(piece);
    return piece
  }
}

function instrument(path,rank,body,light){
  const paint=enamel[path],lit=glow[path];
  body.hoop(.78,.068,frame);
  light.hoop(.77,.022,lit,.073);
  // An apprentice's tool gains more heads, then a second luminous rail.
  const count=[8+2*rank,2+Number(rank>1),4+rank,1+rank][path];
  for(let i=0;i<count;i++){
    const a=i*turn/count;
    const tile=(batch,w,h,d,y,r,c,tilt=0)=>
      batch.add(new T.BoxGeometry(w,h,d).rotateX(tilt),c,y,r,a);
    if(path===0){
      // A toothed microfabrication chuck with alternating ceramic jaws.
      tile(body,.22,.18,.36,0,.89,i%2?paint:porcelain);
      tile(light,.14,.05,.11,.107,.981,lit);
      if(i%2===0)tile(body,.15,.22,.12,.16,.761,paint,-.31)
    }else if(path===1){
      // Articulated manipulators with inward-facing probes.
      tile(body,.23,.19,.28,.04,.81,paint);
      tile(body,.15,.45,.16,.28,.879,porcelain,.34);
      body.add(new T.CylinderGeometry(.134,.134,.242,8).rotateZ(PI/2),paint,.492,.94,a);
      tile(body,.111,.124,.42,.54,.7,frame,.22);
      tile(light,.145,.165,.13,.58,.487,lit);
      if(rank>0)tile(light,.07,.22,.052,.29,.971,lit,.34)
    }else if(path===2){
      // Inclined, ribbed photovoltaic vanes.
      tile(body,.304,.104,.55,.086,.927,paint,-.38);
      tile(body,.263,.031,.44,.154,.908,frame,-.38);
      for(let j=-1;j<=1;j++)
        tile(light,.222,.026,.104,.18+j*.051,.898+j*.127,lit,-.38)
    }else{
      // Telescopes sharing an azimuth track. Lens and barrel are coaxial.
      const barrel=(batch,r,h,c,d)=>batch.add(
        new T.CylinderGeometry(r,r*.86,h,10).rotateX(.84),c,.17+d*cos(.84),.797+d*sin(.84),a);
      barrel(body,.17,.408,porcelain,0);
      barrel(body,.205,.155,paint,.268);
      barrel(light,.156,.032,lit,.354);
      barrel(body,.123,.087,frame,-.226)
    }
  }
  if(rank>0)body.hoop(.846,.038,paint,-.031);
  if(rank===3)light.hoop(.698,.023,lit,.223)
}

function crystal(parent,material){
  const ice=new Batch();
  ice.add(new T.OctahedronGeometry(.233).scale(1,1.92,1),0x70ddff);
  for(let i=0;i<3;i++){
    const a=i*turn/3;
    ice.add(new T.OctahedronGeometry(.119).scale(1,2.45,1).rotateX(.56),
      i===0?0x71aeff:0xc3ffff,-.086,.176,a);
    ice.add(new T.OctahedronGeometry(.054),0xe5ffff,.199,.31,a+.53)
  }
  const shard=ice.mesh(parent,material);
  shard.name='Cryogenic specimen';
  return shard
}

export function discoveryArt(scene){
  const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.16,roughness:.41});
  const lamps=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const root=new T.Group(),sites=[];
  root.name='Research instruments';
  scene.add(root);
  return function update(time,zoom,s){
    root.visible=zoom<1.45;
    if(!root.visible)return;
    for(let i=0;i<4;i++){
      const study=s.research.towns[i],home=i<2,town=s.league.towns[i];
      const place=home?plots[i][s.industry.growth[i].buildings.find(b=>b.type==='school')?.slot]:
        town?.level>=2?lots[town.plot][1]:null;
      let site=sites[i];
      if(site&&(site.place!==place||site.path!==study?.path||site.rank!==study?.rank||site.ice!==study?.ice)){
        root.remove(site.base);
        site.base.traverse(o=>o.geometry?.dispose());
        site=sites[i]=null
      }
      if(!place||!study||study.path==null&&!study.ice)continue;
      if(!site){
        const {path,rank,ice}=study,base=mount(place,home),rotor=new T.Group();
        root.add(base);base.add(rotor);
        if(path!=null){
          const body=new Batch(),light=new Batch();
          instrument(path,rank,body,light);
          body.mesh(rotor,metal);light.mesh(rotor,lamps)
        }
        const shard=ice?crystal(base,metal):null;
        site=sites[i]={place,path,rank,ice,base,rotor,shard}
      }
      const phase=i*1.93+time*(.42+.058*study.rank);
      site.rotor.rotation.y=i%2?-phase:phase;
      if(site.shard){
        site.shard.rotation.y=-phase*1.6;
        site.shard.position.y=.725+.056*sin(2*phase)
      }
    }
  }
}
