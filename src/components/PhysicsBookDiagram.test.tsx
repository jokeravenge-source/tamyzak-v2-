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

describe("textbook arrow directions and geometry",()=>{
  const modelFor=(id:number)=>{
    const result=render(<PhysicsBookDiagram figure={BOOK_DIAGRAMS[id-1]} language="en"/>);
    fireEvent.click(result.getByRole("button",{name:"Pause animation"}));
    return result;
  };
  const arrows=(svg:HTMLElement,name:string)=>Array.from(svg.querySelectorAll(`[data-arrow="${name}"] > line`));
  const vector=(line:Element)=>[
    Number(line.getAttribute("x2"))-Number(line.getAttribute("x1")),
    Number(line.getAttribute("y2"))-Number(line.getAttribute("y1"))
  ];
  const head=(path:Element)=>{
    const numbers=path.getAttribute("d")!.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)!.map(Number);
    const [ax,ay,tx,ty,bx,by]=numbers;
    return {tip:[tx,ty],vector:[tx-(ax+bx)/2,ty-(ay+by)/2],points:[[ax,ay],[tx,ty],[bx,by]]};
  };
  const heads=(svg:HTMLElement,name:string)=>Array.from(svg.querySelectorAll(`[data-arrow-head="${name}"]`)).map(head);
  const dot=(a:number[],b:number[])=>a[0]*b[0]+a[1]*b[1];

  for(const figure of BOOK_DIAGRAMS){
    it("keeps all arrow tips finite, inside the frame, and on their vector: figure "+figure.id,()=>{
      const {getByRole,getByTestId}=modelFor(figure.id);
      const svg=getByRole("img");
      const check=()=>{
        const [,,w,h]=svg.getAttribute("viewBox")!.split(" ").map(Number);
        for(const path of svg.querySelectorAll("[data-arrow-head]")){
          const {tip,points,vector:heading}=head(path);
          expect(points.flat().every(Number.isFinite)).toBe(true);
          expect(tip[0]).toBeGreaterThanOrEqual(0);expect(tip[0]).toBeLessThanOrEqual(w);
          expect(tip[1]).toBeGreaterThanOrEqual(0);expect(tip[1]).toBeLessThanOrEqual(h);
          const line=path.parentElement?.querySelector(":scope > line");
          // Curved arrows are on paths; straight arrows have a corresponding shaft.
          if(path.parentElement?.hasAttribute("data-arrow")&&line){
            expect(tip[0]).toBeCloseTo(Number(line.getAttribute("x2")));
            expect(tip[1]).toBeCloseTo(Number(line.getAttribute("y2")));
            expect(dot(heading,vector(line))).toBeGreaterThan(0);
          }
        }
      };
      check();
      const scope=within(getByTestId("physics-model"));
      for(const input of scope.queryAllByRole("slider") as HTMLInputElement[]){
        for(const value of [input.min,input.max]){fireEvent.change(input,{target:{value}});check();}
      }
      for(const button of scope.queryAllByRole("button")){fireEvent.click(button);check();}
    });
  }

  it("spectrum frequency and wavelength point in opposite directions",()=>{
    const svg=modelFor(1).getByRole("img");
    expect(vector(arrows(svg,"increasing-frequency")[0])[0]).toBeGreaterThan(0);
    expect(vector(arrows(svg,"increasing-wavelength")[0])[0]).toBeLessThan(0);
  });
  it("Faraday circulation opposes Ampère–Maxwell circulation for the same field change",()=>{
    const {getByRole}=modelFor(2),svg=getByRole("img");
    const before=heads(svg,"induced-circulation")[0];
    fireEvent.click(getByRole("button",{name:"B → E"}));
    const after=heads(svg,"induced-circulation")[0];
    expect(after.tip).toEqual(before.tip);
    expect(dot(before.vector,after.vector)).toBeLessThan(0);
  });
  it("capacitor E follows voltage polarity while displacement current follows its derivative",()=>{
    const {getByRole}=modelFor(3),svg=getByRole("img"),slider=getByRole("slider");
    fireEvent.change(slider,{target:{value:45}});
    expect(vector(arrows(svg,"capacitor-electric-field")[0])[0]).toBeGreaterThan(0);
    expect(vector(arrows(svg,"displacement-current")[0])[0]).toBeGreaterThan(0);
    const positive=heads(svg,"displacement-magnetic-circulation")[0];
    fireEvent.change(slider,{target:{value:135}});
    expect(vector(arrows(svg,"capacitor-electric-field")[0])[0]).toBeGreaterThan(0);
    expect(vector(arrows(svg,"displacement-current")[0])[0]).toBeLessThan(0);
    expect(dot(positive.vector,heads(svg,"displacement-magnetic-circulation")[0].vector)).toBeLessThan(0);
    fireEvent.change(slider,{target:{value:225}});
    expect(vector(arrows(svg,"capacitor-electric-field")[0])[0]).toBeLessThan(0);
  });
  it("displacement current matches both wire currents and vanishes with B at peak voltage",()=>{
    const {getByRole}=modelFor(3),svg=getByRole("img"),slider=getByRole("slider");
    for(const phase of [0,45,90,135,180,225,270,315]){
      fireEvent.change(slider,{target:{value:phase}});
      const E=arrows(svg,"capacitor-electric-field"),I=arrows(svg,"displacement-current"),wire=arrows(svg,"capacitor-wire-current"),B=heads(svg,"displacement-magnetic-circulation");
      const v=Math.sin(phase*Math.PI/180),i=Math.cos(phase*Math.PI/180);
      if(Math.abs(v)<1e-6){expect(E).toHaveLength(0);expect(svg.querySelector('[data-capacitor-charge="left"]')?.textContent).not.toMatch(/[+−]/);}
      else{expect(E).toHaveLength(2);expect(Math.sign(vector(E[0])[0])).toBe(Math.sign(v));}
      if(Math.abs(i)<1e-6){expect(I).toHaveLength(0);expect(wire).toHaveLength(0);expect(B).toHaveLength(0);}
      else {expect(I).toHaveLength(1);expect(wire).toHaveLength(2);expect(B).toHaveLength(2);expect(I[0].getAttribute("stroke-dasharray")).toBe("6 5");for(const line of [I[0],...wire])expect(Math.sign(vector(line)[0])).toBe(Math.sign(i));}
      const e=svg.querySelector('[data-capacitor-phase-marker="E"]')!,c=svg.querySelector('[data-capacitor-phase-marker="I"]')!;
      expect(Number(e.getAttribute("cx"))).toBeCloseTo(Number(c.getAttribute("cx")));
      expect(Number(e.getAttribute("cy"))).toBeCloseTo(355-31*v);
      expect(Number(c.getAttribute("cy"))).toBeCloseTo(355-31*i);
    }
  });
  it("phase slider reflects the animation and changes the same phase used by the capacitor fields",()=>{
    vi.useFakeTimers();
    const {getByRole}=render(<PhysicsBookDiagram figure={BOOK_DIAGRAMS[2]} language="en"/>);
    const slider=getByRole("slider") as HTMLInputElement,svg=getByRole("img");
    const initial=Number(slider.value);
    act(()=>vi.advanceTimersByTime(1200));
    expect(Number(slider.value)).not.toBe(initial);
    fireEvent.click(getByRole("button",{name:"Pause animation"}));
    fireEvent.change(slider,{target:{value:90}});
    expect(arrows(svg,"capacitor-electric-field")).toHaveLength(2);
    expect(arrows(svg,"displacement-current")).toHaveLength(0);
    expect(Number(slider.value)).toBe(90);
    act(()=>vi.advanceTimersByTime(2000));expect(Number(slider.value)).toBe(90);
  });
  it("diffraction arrows travel left from the textbook's right-side transmitter",()=>{
    const svg=modelFor(4).getByRole("img");
    expect(heads(svg,"diffraction-outgoing")[0].vector[0]).toBeLessThan(0);
    expect(heads(svg,"diffraction-to-receiver")[0].vector[0]).toBeLessThan(0);
  });
  it("transverse E and B reverse together and project consistently with +x propagation",()=>{
    const {getByRole}=modelFor(5),svg=getByRole("img");
    for(const phase of [0,45,90,135,180,225,270,315]){
      fireEvent.change(getByRole("slider",{name:"Phase"}),{target:{value:phase}});
      const electric=arrows(svg,"wave-electric-field"),magnetic=arrows(svg,"wave-magnetic-field");
      expect(electric.length).toBeGreaterThan(0);
      for(const b of magnetic){
        const e=electric.find(v=>v.getAttribute("x1")===b.getAttribute("x1"));
        expect(e).toBeDefined();
        const [ex,ey]=vector(e!),[bx,by]=vector(b);
        expect(ex).toBe(0);
        expect(ey*by).toBeLessThan(0);
        expect(bx*by).toBeLessThan(0);
      }
    }
  });
  it("dipole E reverses from positive-to-negative and charge-motion arrows reverse on convergence",()=>{
    const {getByRole}=modelFor(7),svg=getByRole("img");
    const initial=heads(svg,"dipole-electric-field");
    expect(initial.every(h=>h.vector[1]>0)).toBe(true);
    expect(vector(arrows(svg,"upper-charge-motion")[0])[1]).toBeLessThan(0);
    fireEvent.click(getByRole("button",{name:"9"}));
    expect(vector(arrows(svg,"upper-charge-motion")[0])[1]).toBeGreaterThan(0);
    expect(vector(arrows(svg,"lower-charge-motion")[0])[1]).toBeLessThan(0);
    fireEvent.click(getByRole("button",{name:"10"}));
    expect(heads(svg,"dipole-electric-field").every(h=>h.vector[1]<0)).toBe(true);
  });
  it("sky-ray arrows meet at the layer and return downward in both day and night",()=>{
    const {getByRole}=modelFor(24),svg=getByRole("img");
    const check=()=>{
      const a=arrows(svg,"sky-wave-incident")[0],b=arrows(svg,"sky-wave-return")[0];
      expect(a.getAttribute("x2")).toEqual(b.getAttribute("x1"));
      expect(a.getAttribute("y2")).toEqual(b.getAttribute("y1"));
      expect(vector(a)[0]).toBeGreaterThan(0);expect(vector(a)[1]).toBeLessThan(0);
      expect(vector(b)[0]).toBeGreaterThan(0);expect(vector(b)[1]).toBeGreaterThan(0);
      return Number(a.getAttribute("y2"));
    };
    const day=check();fireEvent.click(getByRole("button",{name:"Night"}));expect(check()).toBeLessThan(day);
  });
  it("satellite uplink and downlink point to and away from the satellite",()=>{
    const svg=modelFor(25).getByRole("img");
    expect(vector(arrows(svg,"satellite-uplink")[0])[1]).toBeLessThan(0);
    expect(vector(arrows(svg,"satellite-downlink")[0])[1]).toBeGreaterThan(0);
  });
  it("radar sent-pulse and echo arrows run in opposite directions",()=>{
    const {getByRole}=modelFor(26),svg=getByRole("img");
    for(const t of [10,100]){
      fireEvent.change(getByRole("slider"),{target:{value:t}});
      expect(vector(arrows(svg,"radar-transmitted-pulse")[0])[0]).toBeGreaterThan(0);
      expect(vector(arrows(svg,"radar-echo")[0])[0]).toBeLessThan(0);
    }
  });
  it("radar timing arrows point from timer to modulator and signal processor",()=>{
    const svg=modelFor(27).getByRole("img");
    expect(vector(arrows(svg,"radar-timer-to-modulator")[0])[1]).toBeLessThan(0);
    expect(vector(arrows(svg,"radar-timer-to-processor")[0])[1]).toBeGreaterThan(0);
    expect(vector(arrows(svg,"radar-receiver-to-processor")[0])[0]).toBeLessThan(0);
    expect(vector(arrows(svg,"radar-processor-to-monitor")[0])[0]).toBeLessThan(0);
  });
  it("figure 29 starts passive as shown in the textbook; illuminating arrows point down and reflected arrows up",()=>{
    const {getByRole}=modelFor(29),svg=getByRole("img");
    expect(getByRole("button",{name:"Passive"}).getAttribute("aria-pressed")).toBe("true");
    for(const mode of ["Passive","Active"]){
      fireEvent.click(getByRole("button",{name:mode}));
      for(const target of ["Vegetation","Water","Buildings"]){
        fireEvent.click(getByRole("button",{name:target}));
        expect(vector(arrows(svg,"sensing-incident")[0])[1]).toBeGreaterThan(0);
        expect(vector(arrows(svg,"sensing-return")[0])[1]).toBeLessThan(0);
      }
    }
  });
});

describe("clarified Chapter 4 models",()=>{
  it("induction circulation vanishes at the field maximum and reverses after it",()=>{
    const {getByRole}=render(<PhysicsBookDiagram figure={BOOK_DIAGRAMS[1]} language="en"/>);
    fireEvent.click(getByRole("button",{name:"Pause animation"}));
    const svg=getByRole("img"),slider=getByRole("slider",{name:"Phase of change"});
    fireEvent.change(slider,{target:{value:0}});
    const before=svg.querySelector('[data-arrow-head="induced-circulation"]')?.getAttribute("d");
    expect(before).toBeTruthy();
    fireEvent.change(slider,{target:{value:90}});
    expect(svg.querySelector('[data-arrow-head="induced-circulation"]')).toBeNull();
    fireEvent.change(slider,{target:{value:180}});
    expect(svg.querySelector('[data-arrow-head="induced-circulation"]')?.getAttribute("d")).not.toBe(before);
  });
  it("the digital time cursor advances from left to right",()=>{
    vi.useFakeTimers();
    const {getByRole}=render(<PhysicsBookDiagram figure={BOOK_DIAGRAMS[18]} language="en"/>);
    const cursor=()=>Number(getByRole("img").querySelector("[data-digital-scan]")?.getAttribute("x1"));
    const start=cursor();act(()=>vi.advanceTimersByTime(1200));
    expect(cursor()).toBeGreaterThan(start);
  });
  it("the incident and reflected sensing arrows meet at the same target",()=>{
    const {getByRole}=render(<PhysicsBookDiagram figure={BOOK_DIAGRAMS[28]} language="en"/>);
    fireEvent.click(getByRole("button",{name:"Pause animation"}));
    const svg=getByRole("img");
    for(const mode of ["Active","Passive"]){
      fireEvent.click(getByRole("button",{name:mode}));
      for(const target of ["Vegetation","Water","Buildings"]){
        fireEvent.click(getByRole("button",{name:target}));
        const a=svg.querySelector('[data-arrow="sensing-incident"] line')!,b=svg.querySelector('[data-arrow="sensing-return"] line')!;
        expect(a.getAttribute("x2")).toBe(b.getAttribute("x1"));expect(a.getAttribute("y2")).toBe(b.getAttribute("y1"));
      }
    }
  });
});
