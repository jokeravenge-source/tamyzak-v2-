import { useEffect, useMemo } from "react";
import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from "three";
import { GALAXY_BIOMES, type GalaxyBiome } from "./catalog";

type Props={biome:GalaxyBiome;seed:number;radius:(point:Vector3)=>number};
const resolution=40;
const faces=[
  (u:number,v:number)=>new Vector3(1,v,-u),
  (u:number,v:number)=>new Vector3(-1,v,u),
  (u:number,v:number)=>new Vector3(u,1,-v),
  (u:number,v:number)=>new Vector3(u,-1,v),
  (u:number,v:number)=>new Vector3(u,v,1),
  (u:number,v:number)=>new Vector3(-u,v,-1),
];
function makeTerrain({biome,seed,radius}:Props){
  const positions:number[]=[],colors:number[]=[];
  const water=new Color(GALAXY_BIOMES[biome].water);
  const grass=new Color(biome==="azure"?"#64a84c":GALAXY_BIOMES[biome].land);
  const dirt=new Color(biome==="glacier"?"#84afc7":biome==="ember"?"#87563c":"#80654b");
  const stone=new Color(biome==="violet"?"#76658d":"#78818b");
  const snow=new Color(GALAXY_BIOMES[biome].peak);
  function quad(a:Vector3,b:Vector3,c:Vector3,d:Vector3,color:Color){
    // Ensure exterior-facing winding independently of cube-face orientation.
    const normal=b.clone().sub(a).cross(c.clone().sub(a));
    const order=normal.dot(a.clone().add(b).add(c).add(d))>=0?[a,b,c,a,c,d]:[a,c,b,a,d,c];
    for(const p of order){positions.push(p.x,p.y,p.z);colors.push(color.r,color.g,color.b);}
  }
  for(const face of faces){
    const point=(i:number,j:number)=>face(i/resolution*2-1,j/resolution*2-1).normalize();
    const level=(i:number,j:number)=>radius(point(i+.5,j+.5));
    for(let i=0;i<resolution;i++)for(let j=0;j<resolution;j++){
      const r=level(i,j),corners=[point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)];
      const hash=Math.sin((i+1)*127.1+(j+1)*311.7+seed*.019+corners[0].x*41)*43758.5453;
      const shade=.86+(hash-Math.floor(hash))*.25;
      const top=(r<=3.601?water:r>3.84?snow:r>3.75?stone:grass).clone().multiplyScalar(shade);
      const upper=corners.map(p=>p.clone().multiplyScalar(r));
      quad(upper[0],upper[1],upper[2],upper[3],top);
      // A visible vertical skirt at each downward step; no internal faces.
      const adjacent=[level(i,j-1),level(i+1,j),level(i,j+1),level(i-1,j)];
      for(let edge=0;edge<4;edge++){
        const lower=adjacent[edge];
        if(lower>=r-.001)continue;
        const next=(edge+1)%4;
        const side=(r>3.75?stone:dirt).clone().multiplyScalar(shade*.82);
        // DoubleSide material handles cliff walls whose normals are tangential.
        quad(upper[edge],upper[next],corners[next].clone().multiplyScalar(lower),corners[edge].clone().multiplyScalar(lower),side);
      }
    }
  }
  const mesh=new BufferGeometry();
  mesh.setAttribute("position",new Float32BufferAttribute(positions,3));
  mesh.setAttribute("color",new Float32BufferAttribute(colors,3));
  mesh.computeVertexNormals();mesh.computeBoundingSphere();
  return mesh;
}
export function VoxelTerrain(props:Props){
  const geometry=useMemo(()=>makeTerrain(props),[props.biome,props.seed,props.radius]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <mesh geometry={geometry}><meshStandardMaterial vertexColors flatShading roughness={1} side={2}/></mesh>;
}
