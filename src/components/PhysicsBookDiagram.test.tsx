import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PhysicsBookDiagram from "./PhysicsBookDiagram";
import { BOOK_DIAGRAMS } from "../data/interactivePhysicsBook";

afterEach(()=>{cleanup();vi.useRealTimers();vi.restoreAllMocks();});

describe("interactive physics textbook figures", () => {
  for (const figure of BOOK_DIAGRAMS) {
    it("renders and reacts to manual controls: figure " + figure.id, () => {
      const { getByRole, getByTestId } = render(<PhysicsBookDiagram figure={figure} language="en" />);
      expect(getByRole("img").getAttribute("aria-label")).toBe(figure.en);
      const model=getByTestId("physics-model");
      const before = model.innerHTML;
      const scope=within(model);
      const sliders=scope.queryAllByRole("slider") as HTMLInputElement[];
      if(sliders.length){
        const input=sliders[0];
        fireEvent.change(input,{target:{value:input.value===input.max?input.min:input.max}});
      }else{
        const buttons=scope.queryAllByRole("button");
        expect(buttons.length).toBeGreaterThan(0);
        fireEvent.click(buttons.find(b=>b.getAttribute("aria-pressed")==="false")??buttons[0]);
      }
      expect(model.innerHTML).not.toEqual(before);
    });

    it("animates the actual SVG, pauses, and resumes: figure "+figure.id,()=>{
      vi.useFakeTimers();
      const {getByRole}=render(<PhysicsBookDiagram figure={figure} language="en"/>);
      const svg=getByRole("img");
      const initial=svg.innerHTML;
      // This includes a complete step interval for sequential teaching models.
      act(()=>vi.advanceTimersByTime(2120));
      expect(svg.innerHTML).not.toEqual(initial);
      fireEvent.click(getByRole("button",{name:"Pause animation"}));
      const paused=svg.innerHTML;
      act(()=>vi.advanceTimersByTime(2160));
      expect(svg.innerHTML).toEqual(paused);
      fireEvent.change(getByRole("combobox",{name:"Animation speed"}),{target:{value:"2"}});
      fireEvent.click(getByRole("button",{name:"Play animation"}));
      act(()=>vi.advanceTimersByTime(1200));
      expect(svg.innerHTML).not.toEqual(paused);
    });
  }

  it("advances with real frame timestamps rather than frame count",()=>{
    let callback:FrameRequestCallback|undefined;
    const request=vi.spyOn(window,"requestAnimationFrame").mockImplementation(cb=>{callback=cb;return 1;});
    vi.spyOn(window,"cancelAnimationFrame").mockImplementation(()=>{callback=undefined;});
    const simulate=(hz:number)=>{
      const {getByRole,unmount}=render(<PhysicsBookDiagram figure={BOOK_DIAGRAMS[0]} language="en"/>);
      for(let i=0;i<=hz;i++){
        const fn=callback;expect(fn).toBeDefined();
        act(()=>fn!(i*1000/hz));
      }
      const svg=getByRole("img").innerHTML;
      unmount();
      expect(callback).toBeUndefined();
      return svg;
    };
    expect(simulate(60)).toEqual(simulate(120));
    expect(request).toHaveBeenCalled();
  });

  it("continues smoothly after a stalled frame and does not catch up by jumping",()=>{
    let callback:FrameRequestCallback|undefined;
    vi.spyOn(window,"requestAnimationFrame").mockImplementation(cb=>{callback=cb;return 1;});
    vi.spyOn(window,"cancelAnimationFrame").mockImplementation(()=>{callback=undefined;});
    const simulate=(last:number)=>{
      const {getByRole,unmount}=render(<PhysicsBookDiagram figure={BOOK_DIAGRAMS[4]} language="en"/>);
      for(const t of [0,16,32,last]){const fn=callback;act(()=>fn!(t));}
      const svg=getByRole("img").innerHTML;unmount();return svg;
    };
    // The long stall is clamped to 50 ms; it cannot fling the wave through its cycle.
    expect(simulate(82)).toEqual(simulate(60000));
  });

  it("starts paused when reduced motion is requested",()=>{
    const original=window.matchMedia;
    window.matchMedia=vi.fn().mockReturnValue({matches:true,addEventListener:vi.fn(),removeEventListener:vi.fn()});
    try{
      vi.useFakeTimers();
      const {getByRole}=render(<PhysicsBookDiagram figure={BOOK_DIAGRAMS[0]} language="ar"/>);
      expect(getByRole("button",{name:"تشغيل الحركة"})).toBeTruthy();
      const svg=getByRole("img"),before=svg.innerHTML;
      act(()=>vi.advanceTimersByTime(3000));
      expect(svg.innerHTML).toEqual(before);
    }finally{window.matchMedia=original;}
  });
});
