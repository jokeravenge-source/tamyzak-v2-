import { useLayoutEffect, useMemo, useRef } from "react";
import { Color, DoubleSide, InstancedMesh, Matrix4, Object3D, Quaternion, Vector3, BufferGeometry, Float32BufferAttribute } from "three";
import { GALAXY_PLOTS, type GalaxyBiome } from "./catalog";
import { DECOR_SLOTS } from "./shop";
import { atCoordinate } from "./SurfaceExplorer";

const UP = new Vector3(0,1,0);
const sites = [...GALAXY_PLOTS,...DECOR_SLOTS].map(atCoordinate);
const links = [[1,2],[2,3],[1,4],[3,5],[4,6],[5,8],[6,7],[7,8],[2,7],[4,5]];
const routeDirections = links.map(([a,b])=>{
  const start=atCoordinate(GALAXY_PLOTS[a-1]),end=atCoordinate(GALAXY_PLOTS[b-1]);
  return Array.from({length:65},(_,i)=>start.clone().lerp(end,i/64).normalize());
});
const routes = routeDirections.flat();
type Instance = { matrix: Matrix4; color: Color };
type Radius = (point:Vector3)=>number;
type Kind = "trunk"|"pine"|"crown"|"rock"|"crystal"|"lamp";
const palette: Record<GalaxyBiome,{trees:string[];rock:string;crystal:string;road:string}> = {
  azure:{trees:["#176044","#2c8e51","#6cbd54","#c785cf"],rock:"#586c85",crystal:"#69d9ff",road:"#b9b8a6"},
  ember:{trees:["#a65b38","#c99455","#743c54"],rock:"#754b52",crystal:"#ffb26d",road:"#c59a83"},
  glacier:{trees:["#316b8a","#62b0ba","#a7d1e2"],rock:"#7d9cbb",crystal:"#9cecff",road:"#bacbda"},
  violet:{trees:["#5e4898","#a17cd1","#e4a3da"],rock:"#655987",crystal:"#a9a4ff",road:"#bfb1d4"},
};
function makeLandscape(seed:number,biome:GalaxyBiome,radius:Radius){
  let state=seed>>>0;
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const result:Record<Kind,Instance[]>={trunk:[],pine:[],crown:[],rock:[],crystal:[],lamp:[]};
  const dummy=new Object3D(),colors=palette[biome];
  function put(kind:Kind,point:Vector3,offset:number,scale:[number,number,number],color:string,angle=0){
    dummy.position.copy(point).multiplyScalar(radius(point)+offset);
    dummy.quaternion.setFromUnitVectors(UP,point).multiply(new Quaternion().setFromAxisAngle(UP,angle));
    dummy.scale.set(...scale);dummy.updateMatrix();
    result[kind].push({matrix:dummy.matrix.clone(),color:new Color(color)});
  }
  // Preserve build plots and their approaches. All vegetation is decorative.
  for(let i=0;i<780;i++){
    const y=random()*2-1,lon=random()*Math.PI*2,r=Math.sqrt(1-y*y),p=new Vector3(r*Math.sin(lon),y,r*Math.cos(lon));
    if(sites.some(q=>p.dot(q)>.984)||routes.some(q=>p.dot(q)>.9992))continue;
    const altitude=radius(p);
    if(altitude<3.64)continue;
    const size=.65+random()*.8,angle=random()*Math.PI*2;
    if(random()<.76){
      const color=colors.trees[Math.floor(random()*colors.trees.length)];
      put("trunk",p,.047*size,[.024*size,.10*size,.024*size],"#765644",angle);
      if(random()<.18){put("crown",p,.14*size,[.095*size,.085*size,.09*size],color,angle);}
      else{
        put("pine",p,.12*size,[.075*size,.15*size,.075*size],color,angle);
        put("pine",p,.20*size,[.057*size,.13*size,.057*size],color,angle);
      }
    }else if(random()<.83){put("rock",p,.015*size,[.085*size,.048*size,.065*size],colors.rock,angle);}
    else{put("crystal",p,.055*size,[.035*size,.12*size,.035*size],colors.crystal,angle);}
  }
  for(const route of routeDirections)for(let i=9;i<57;i+=13){
    const p=route[i],side=new Vector3().crossVectors(p,route[i+1]).normalize();
    const q=p.clone().addScaledVector(side,.026).normalize();
    if(sites.some(site=>q.dot(site)>.995))continue;
    put("trunk",q,.06,[.014,.13,.014],"#53637a");
    put("lamp",q,.13,[.025,.025,.025],"#ffe1a0");
  }
  return result;
}
function Batch({kind,instances}:{kind:Kind;instances:Instance[]}){
  const ref=useRef<InstancedMesh>(null);
  useLayoutEffect(()=>{
    const mesh=ref.current;if(!mesh)return;
    instances.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});
    mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    mesh.computeBoundingSphere();
  },[instances]);
  if(!instances.length)return null;
  return <instancedMesh key={instances.length} ref={ref} args={[undefined,undefined,instances.length]}>
    {kind==="trunk"?<cylinderGeometry args={[.5,.7,1,6]}/>:kind==="pine"?<coneGeometry args={[1,1,7]}/>:kind==="crown"?<icosahedronGeometry args={[1,1]}/>:kind==="rock"?<dodecahedronGeometry args={[1,0]}/>:kind==="crystal"?<octahedronGeometry args={[1]}/>:<sphereGeometry args={[1,8,6]}/>}
    <meshStandardMaterial color="#ffffff" roughness={kind==="crystal"?.28:.84} metalness={kind==="crystal"?.2:0} emissive={kind==="lamp"?"#ffc36c":kind==="crystal"?"#244d77":"#000000"} emissiveIntensity={kind==="lamp"?1.8:.35}/>
  </instancedMesh>;
}
function ribbon(paths:Vector3[][],radius:Radius,width:number,lift:number){
  const positions:number[]=[],indices:number[]=[];
  for(const path of paths){
    const base=positions.length/3;
    for(let i=0;i<path.length;i++){
      const p=path[i],tangent=path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(0,i-1)]);
      const side=new Vector3().crossVectors(p,tangent).normalize();
      for(const sign of [-1,1]){
        const q=p.clone().addScaledVector(side,width*sign).normalize();
        q.multiplyScalar(radius(q)+lift);positions.push(q.x,q.y,q.z);
      }
      if(i){const j=base+i*2;indices.push(j-2,j-1,j,j-1,j+1,j);}
    }
  }
  const geometry=new BufferGeometry();geometry.setAttribute("position",new Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
}
export function PlanetLandscape({seed,biome,radius}:{seed:number;biome:GalaxyBiome;radius:Radius}){
  const data=useMemo(()=>makeLandscape(seed,biome,radius),[seed,biome,radius]);
  const roads=useMemo(()=>ribbon(routeDirections,radius,.014,.007),[radius]);
  const edging=useMemo(()=>ribbon(routeDirections,radius,.019,.004),[radius]);
  // Geometry disposal is managed by the React Three Fiber scene lifecycle.
  return <group>
    <mesh geometry={edging}><meshStandardMaterial color="#515a70" side={DoubleSide} roughness={.9}/></mesh>
    <mesh geometry={roads}><meshStandardMaterial color={palette[biome].road} side={DoubleSide} roughness={.83}/></mesh>
    {(Object.keys(data) as Kind[]).map(kind=><Batch key={kind} kind={kind} instances={data[kind]}/>)}
  </group>;
}
