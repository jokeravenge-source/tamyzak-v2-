import { describe, expect, it } from "vitest";
import { dragonPose } from "./drawDragon";

describe("Chapter dragon", () => {
  it("breathes, blinks, turns and beats its wings without an answer", () => {
    const start = dragonPose(0, "ready", 0, 0);
    const moving = dragonPose(.45, "ready", .45, 0);
    expect(moving.y).not.toBe(start.y);
    expect(moving.flap).not.toBe(start.flap);
    expect(dragonPose(1.844, "ready", 1.844, 0).shut).toBeCloseTo(1);
    expect(dragonPose(0,"ready",0,-1).turn).toBeLessThan(dragonPose(0,"ready",0,1).turn);
  });

  it("recoils on a hit and breathes fire only during an attack", () => {
    const idle = dragonPose(1,"ready",0,0);
    const hurt = dragonPose(1,"hit",.13,0);
    expect(hurt.scale).toBeLessThan(idle.scale);
    expect(hurt.fire).toBe(0);
    expect(hurt.shut).toBe(1);
    for (const action of ["miss","defeat"] as const) {
      expect(dragonPose(1,action,0,0).fire).toBe(0);
      const attacking = dragonPose(1,action,.4,0);
      expect(attacking.jaw).toBeGreaterThan(.8);
      expect(attacking.fire).toBeGreaterThan(.9);
      expect(dragonPose(1,action,2,0).fire).toBe(0);
    }
  });

  it("bows when beaten and resets on replay", () => {
    const down = dragonPose(1,"victory",1,0);
    const ready = dragonPose(1,"ready",0,0);
    expect(down.y).toBeGreaterThan(ready.y+70);
    expect(down.shut).toBe(1);
    expect(ready.shut).toBe(0);
  });
});
