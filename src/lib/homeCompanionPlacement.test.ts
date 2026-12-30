import { describe, expect, it } from "vitest";
import { chooseHomeCompanionPlacement, companionAvatarSize, companionBubbleRect, intersectsCompanionRect, type CompanionRect } from "./homeCompanionPlacement";

const rect=(left:number,top:number,right:number,bottom:number):CompanionRect=>({left,top,right,bottom});
const avatar=(layout:{x:number;y:number;size:number})=>rect(layout.x,layout.y,layout.x+layout.size,layout.y+layout.size);
const speech={width:196,height:120};
const expectNoIntersections=(box:CompanionRect, obstacles:CompanionRect[])=>{
  for(const obstacle of obstacles) expect(intersectsCompanionRect(box,obstacle,8)).toBe(false);
};

describe("Home study companion collision geometry",()=>{
  it("finds a full avatar and bubble without covering the actual desktop control rectangles",()=>{
    const obstacles=[
      rect(100,10,582,60),rect(1056,12,1215,56),rect(930,215,1215,265),
      rect(100,372,1245,485),rect(100,564,1245,697),rect(100,710,1245,845),
      rect(402,846,942,918),
    ];
    const width=1353,height=929,size=companionAvatarSize(width,height);
    const layout=chooseHomeCompanionPlacement({width,height,size,navTop:846,bubble:speech,preferred:null,obstacles});
    expect(layout).not.toBeNull();
    expect(layout?.mode).toBe("floating");
    expect(layout?.bubble).toBe(true);
    expectNoIntersections(avatar(layout!),obstacles);
    expectNoIntersections(companionBubbleRect(layout!.x,layout!.y,layout!.size,speech,width,layout!.bubbleBelow),obstacles);
  });

  it.each([360,390])("uses a safe full or compact position on a %ipx phone when the saved drag overlaps Continue",width=>{
    const height=844;
    const obstacles=[
      rect(8,8,width-8,116),rect(150,142,width-8,228),
      rect(8,245,width-8,378),rect(8,400,width-8,552),
      rect(8,574,width-8,670),rect(0,774,width,844),
    ];
    const layout=chooseHomeCompanionPlacement({width,height,size:companionAvatarSize(width,height),navTop:774,bubble:speech,preferred:{x:.85,y:.19},obstacles});
    expect(layout).not.toBeNull();
    expectNoIntersections(avatar(layout!),obstacles);
    if(layout!.bubble) expectNoIntersections(companionBubbleRect(layout!.x,layout!.y,layout!.size,speech,width,layout!.bubbleBelow),obstacles);
  });

  it.each([360,390])("requests the reserved dock instead of covering a fully occupied %ipx phone",width=>{
    const height=800;
    const obstacles=[rect(0,0,width,122),rect(0,122,width,720),rect(0,720,width,height)];
    expect(chooseHomeCompanionPlacement({width,height,size:companionAvatarSize(width,height),navTop:720,bubble:speech,preferred:{x:1,y:.99},obstacles})).toBeNull();
  });

  it("retains a free dragged preference instead of snapping back to the default",()=>{
    const options={width:1000,height:900,size:148,navTop:814,preferred:{x:.56,y:.3},obstacles:[]};
    const layout=chooseHomeCompanionPlacement(options)!;
    expect(layout.x).toBeCloseTo(8+.56*(1000-148-16));
    expect(layout.y).toBeCloseTo(8+.3*(900-148-100));
  });

  it("suppresses the bubble before shrinking the avatar in a narrow strip",()=>{
    const width=360,height=800,size=96;
    const obstacles=[rect(0,0,width,120),rect(125,120,width,720),rect(0,720,width,800)];
    const layout=chooseHomeCompanionPlacement({width,height,size,navTop:720,bubble:speech,preferred:null,obstacles})!;
    expect(layout.mode).toBe("floating");
    expect(layout.bubble).toBe(false);
    expectNoIntersections(avatar(layout),obstacles);
  });

  it("falls back to a 48px interactive compact avatar only when a full avatar cannot fit",()=>{
    const width=360,height=800;
    const obstacles=[rect(0,0,width,120),rect(68,120,width,720),rect(0,720,width,800)];
    const layout=chooseHomeCompanionPlacement({width,height,size:96,navTop:720,bubble:speech,preferred:null,obstacles})!;
    expect(layout.size).toBe(48);
    expect(layout.mode).toBe("compact");
    expect(layout.bubble).toBe(false);
    expectNoIntersections(avatar(layout),obstacles);
  });
});
