import type { GalaxyItem } from "./catalog";
import type { DecorPiece } from "./shop";

type Block = [x:number,y:number,z:number,w:number,h:number,d:number,color:string,glow?:boolean];
const white="#dce5ec",dark="#34465b",blue="#386fbd",glass="#77c7ec",green="#6ba64b",gold="#ffce78";
const models:Record<GalaxyItem,Block[]> = {
 beacon:[[0,.06,0,.30,.06,.30,dark],[0,.19,0,.11,.24,.11,white],[0,.34,0,.24,.07,.24,blue],[0,.43,0,.12,.13,.12,glass,true],[-.14,.09,0,.035,.04,.035,gold,true],[.14,.09,0,.035,.04,.035,gold,true]],
 solar:[[-.13,.12,0,.045,.20,.045,white],[.13,.12,0,.045,.20,.045,white],[0,.24,0,.40,.05,.30,dark],...Array.from({length:12},(_,i):Block=>[(i%4-1.5)*.09,.275,(Math.floor(i/4)-1)*.085,.078,.025,.075,blue]),[0,.10,.17,.12,.12,.08,white]],
 greenhouse:[[0,.07,0,.39,.07,.35,dark],[0,.20,0,.36,.24,.30,glass],[0,.34,0,.28,.06,.24,glass],[-.19,.20,0,.035,.24,.34,white],[.19,.20,0,.035,.24,.34,white],[0,.19,.16,.10,.16,.035,dark],[0,.21,.182,.065,.11,.01,green,true],[0,.36,0,.04,.04,.28,white]],
 telescope:[[0,.07,0,.32,.08,.32,dark],[0,.18,0,.24,.18,.24,white],[0,.31,0,.18,.10,.18,blue],[0,.39,0,.13,.08,.32,white],[0,.39,.18,.15,.13,.055,dark],[0,.39,.214,.095,.085,.013,glass,true]],
 relay:[[0,.07,0,.28,.08,.28,dark],[0,.24,0,.09,.32,.09,white],[0,.40,0,.29,.065,.23,blue],[0,.46,0,.19,.055,.16,white],[0,.52,0,.045,.08,.045,glass,true]],
 habitat:[[0,.07,0,.42,.08,.36,dark],[0,.21,0,.25,.25,.28,white],[-.15,.16,0,.13,.16,.22,white],[.15,.16,0,.13,.16,.22,white],[0,.36,0,.21,.07,.22,blue],[0,.41,0,.14,.04,.14,glass],[-.14,.18,.12,.075,.07,.02,gold,true],[.14,.18,.12,.075,.07,.02,gold,true],[0,.18,.151,.09,.16,.025,dark],[0,.27,.17,.07,.04,.012,glass,true]],
 shuttle:[[0,.07,0,.39,.08,.37,dark],[0,.24,0,.13,.29,.13,white],[0,.41,0,.10,.07,.10,blue],[0,.47,0,.064,.06,.064,white],[0,.52,0,.035,.04,.035,white],[-.10,.17,0,.08,.16,.10,blue],[.10,.17,0,.08,.16,.10,blue],[0,.31,.073,.08,.075,.012,glass,true],[0,.10,0,.08,.05,.08,gold,true]]
};
function Blocks({blocks}:{blocks:Block[]}){
  return <>{blocks.map(([x,y,z,w,h,d,color,glow],i)=><mesh key={i} position={[x,y,z]}><boxGeometry args={[w,h,d]}/><meshStandardMaterial color={color} roughness={.85} emissive={glow?color:"#000000"} emissiveIntensity={glow ? .65 : 0}/></mesh>)}</>;
}
export function VoxelBuilding({item}:{item:GalaxyItem}){return <Blocks blocks={models[item]}/>;}
const tree:Block[]=[[0,.10,0,.046,.19,.046,"#795538"],[0,.23,0,.19,.14,.19,green],[0,.32,0,.13,.09,.13,"#88bf58"]];
const decor:Record<DecorPiece["item"],Block[]> = {
 tree, garden:[[0,.04,0,.42,.06,.42,"#6b9e51"],...[-.12,.12].flatMap(x=>[-.12,.12].map((z):Block=>[x,.09,z,.09,.05,.09,"#e7a4b9"]))],
 road:[[0,.035,0,.23,.05,.44,"#6b707e"],...[ -.13,0,.13].map((z):Block=>[0,.064,z,.025,.008,.07,"#e6d9a0"])],
 lamp:[[0,.07,0,.08,.08,.08,dark],[0,.18,0,.035,.18,.035,white],[0,.29,0,.075,.065,.075,gold,true]],
 tower:[[0,.19,0,.20,.32,.20,white],[0,.38,0,.24,.065,.24,blue],[0,.44,0,.14,.06,.14,glass,true],...[-.04,.04].flatMap(x=>[.13,.22,.31].map((y):Block=>[x,y,.104,.046,.05,.012,glass,true]))],
 plaza:[[0,.035,0,.43,.05,.43,"#a7a7b5"],[0,.09,0,.19,.07,.19,dark],[0,.16,0,.10,.10,.10,glass,true]]
};
export function VoxelDecoration({piece}:{piece:DecorPiece}){return <group rotation={[0,piece.rotation*Math.PI/2,0]}><Blocks blocks={decor[piece.item]}/></group>;}
