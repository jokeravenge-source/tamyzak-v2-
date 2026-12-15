// The illustration is in the same 1440 × 554 space as the room. The origin
// sits on the spine of the book, with the dragon facing the player.
export type Reaction = "ready" | "hit" | "miss" | "victory" | "defeat";
type Paint = string | CanvasGradient;
const { sin, cos, PI, exp } = Math;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));
const pulse = (n: number, peak: number, end: number) =>
  smooth(n / peak) * (1 - smooth((n - peak) / (end - peak)));

export function dragonPose(time: number, reaction: Reaction, age: number, gaze: number) {
  const hit = reaction === "hit" ? pulse(age, .13, .72) : 0;
  const knocked = reaction === "victory" ? smooth(age / .65) : 0;
  const attack = reaction === "miss" || reaction === "defeat";
  const roar = attack ? pulse(age, .31, 1.28) : 0;
  const fire = attack ? pulse(age - .2, .18, .95) : 0;
  const startle = reaction === "hit" ? sin(age * 27) * exp(-age * 4.8) : 0;
  const breath = sin(time * 2.6);
  const turn = (.56 * sin(time * 1.55) + .28 * sin(time * 3.2) + gaze) * (1 - knocked);
  const blink = Math.max(pulse(time % 3.8 - 1.76, .084, .205), pulse(time % 8.2 - 2.08, .075, .165));
  return {
    turn, breath, hit, knocked, roar, fire,
    shut: Math.max(blink, hit, knocked),
    x: 14 * turn + 37 * startle - 31 * knocked,
    y: 244 - 10 * breath + 9 * sin(time * 1.3) + 19 * hit + 92 * knocked - 8 * roar,
    tilt: .064 * turn - .19 * hit - .24 * knocked + .08 * startle,
    scale: .95 + .017 * breath - .13 * hit + .092 * roar - .1 * knocked,
    flap: .21 * sin(3.7 * time) + .09 * sin(7.4 * time) - .33 * roar + .18 * hit + .43 * knocked,
    jaw: .04 + .04 * sin(2.6 * time - .7) + .95 * roar + .18 * hit,
  };
}

export function createDragonPainter(c: CanvasRenderingContext2D) {
  const paths = new Map<string, Path2D>();
  function vector(d: string) {
    let p = paths.get(d);
    if (!p) { p = new Path2D(d); paths.set(d, p); }
    return p;
  }
  function paint(p: Path2D, fill?: Paint, edge?: Paint, width = 2) {
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke(p); }
  }
  // Cache only immutable character geometry. Animated contours live for one frame.
  function path(d: string, fill?: Paint, edge?: Paint, width = 2) {
    paint(vector(d), fill, edge, width);
  }
  function oval(x: number, y: number, rx: number, ry: number, fill: Paint) {
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 2 * PI); c.fillStyle = fill; c.fill();
  }
  function stops(gradient: CanvasGradient, colors: string[]) {
    colors.forEach((s, i) => gradient.addColorStop(i / (colors.length - 1), s));
    return gradient;
  }
  const linear = (x: number, y: number, x2: number, y2: number, ...colors: string[]) =>
    stops(c.createLinearGradient(x, y, x2, y2), colors);
  const radial = (x: number, y: number, r: number, ...colors: string[]) =>
    stops(c.createRadialGradient(x, y, 0, x, y, r), colors);
  const gold = ["#fffde9", "#ffe4a7", "#c6712e", "#fff2ab", "#b56731", "#532131"];
  const violet = ["#dafaff", "#9993ff", "#624ec4", "#25236a", "#101143"];
  function both(draw: (side: number) => void) {
    for (const side of [-1, 1]) {
      c.save(); c.scale(side, 1); draw(side); c.restore();
    }
  }

  function wing(angle: number, time: number) {
    // Shoulder, wrist, then the flexible outer fingers. The membrane lags the wrist.
    c.translate(108, 366);
    c.rotate(angle);
    const curl = 24 * sin(3.7 * time - 1.25);
    c.save();
    c.translate(160, -162);
    c.rotate(-.55 * angle + .09 * cos(3.7 * time));
    const web = new Path2D(`M-95 159Q-4 119 0 0Q167 20 199 ${163+curl}Q141 ${89+curl} 115 ${190+curl}Q66 123 41 183Q-15 127 -95 159Z`);
    paint(web, radial(115,181,190,"#ffd2fe","#cd63ff","#7034bd","#321767","#10153f"), "#a89aff", 3);
    c.save(); c.clip(web);
    for (let i=0;i<23;i++) {
      oval(25+(i*47)%159, 84+(i*i*13)%76, 1.45, 1.45, "#ffdfff95");
    }
    paint(new Path2D(`M0 0Q80 34 115 ${190+curl}Q116 80 0 0M0 0Q31 79 41 183Q0 98 0 0`), "#2415569c", "#f7adff60");
    c.restore();
    const wingBone = linear(55,-1,79,59,...violet);
    paint(new Path2D(`M-8 5C58 -29 196 69 204 ${178+curl}Q152 48 0 19Z`), wingBone, "#171750", 3);
    path("M2 1Q86 1 155 76", undefined, "#c6fbff", 4);
    c.restore();
    path("M-30 32C36 -15 134 -4 144 -159L174 -158C165 -1 97 36 0 49Z",
      linear(99,-124,162,-57,"#57f8ff","#5753c2","#111443","#498fdb"), "#2c236c", 3);
    path("M-9 20Q141 -22 147 -153", undefined, "#72ebff", 4);
    path("M139 -151Q147 -198 197 -164L171 -158L158 -139Z",linear(157,-182,163,-140,...gold),"#512a4e",2);
  }

  function paw(side: number, time: number, recoil: number) {
    c.translate(218,420);
    oval(0,7,87,14,"#280e425c");
    c.rotate(.13);
    oval(-6,-19,71,28,radial(-20,-42,62,...violet));
    for(let j=0;j<4;j++){
      c.save();
      c.translate(-54+36*j, -15+Math.abs(j-1.5)*7 + Math.max(0,sin(time*4+side-j*.72))**8*6 - recoil*12);
      c.rotate((j-1.5)*.23);
      oval(0,0,24,25,radial(-8,-14,36,...violet));
      path("M-12 5Q-3 -6 10 3Q12 22 -10 44Q-5 22 -12 5",linear(-11,1,10,7,"#925839","#fff9e6","#ffdfa4","#7a4252"),"#513254",1.8);
      c.restore();
    }
  }

  function horn() {
    path("M57 -73C101 -171 207 -117 165 -178Q146 -208 103 -209C191 -238 253 -119 180 -95Q119 -79 94 -37Z",
      linear(137,-209,176,-43,...gold), "#462245", 4);
    path("M90 -48C96 -113 199 -99 197 -155Q192 -196 139 -210C223 -201 238 -101 177 -94Q113 -70 94 -39Z","#74323980");
    path("M96 -41C122 -105 193 -83 201 -146Q211 -198 135 -211",undefined,"#fff6b8",3);
    path("M60 -78C92 -145 176 -122 175 -160Q180 -191 124 -209",undefined,"#fff8e7",4);
    path("M84 -108Q119 -106 129 -69M115 -122Q147 -112 154 -85M151 -132Q179 -120 184 -98M174 -158Q190 -151 211 -156M165 -181L195 -193",undefined,"#5a25377a",3);
  }

  function eye(shut: number, look: number, angry: number) {
    c.save();
    c.translate(81,27);
    c.rotate(-.27);
    // Upper lid moves independently of the iris.
    const lid = -35 + 60 * shut;
    const outline = new Path2D(`M-50 18Q-12 ${lid+10} 55 ${lid-9}Q50 43 -5 40Q-31 39 -50 18Z`);
    if (shut < .92) {
      paint(outline, radial(-10,31,64,"#fffbd3","#ffc157","#af3a1b","#32112c"), "#130d3c", 9);
      c.save(); c.clip(outline);
      c.translate(-7+look*8,3);
      oval(0,0,36,40,radial(0,19,50,"#fff98c","#ffb11f","#d9460a","#451023"));
      oval(0,0,18-angry*8,32,"#170b24");
      oval(0,2,10-angry*5,24,"#090622");
      oval(13,-7,9,8,"#fff");
      oval(-14,17,4,4,"#fff5ca");
      c.restore();
      paint(new Path2D(`M-50 18Q-12 ${lid+10} 55 ${lid-9}L65 ${lid-17}`),undefined,"#0c092b",8);
    } else {
      path("M-44 16Q4 36 56 -1",undefined,"#160e39",10);
    }
    c.translate(0,shut*22+angry*7);
    path("M-55 12Q-38 -45 34 -70L29 -59L65 -54Q39 -44 -3 -20L-45 13Z",
      linear(-10,-58,10,4,...violet),"#28215e",3);
    path("M-47 1Q-27 -33 26 -61",undefined,"#cbbeff",3);
    c.restore();
  }

  function head(p: ReturnType<typeof dragonPose>, time: number) {
    const { turn, hit, roar, jaw, shut, knocked } = p;
    both(side => {
      c.rotate(.04*sin(time*3.1+side)+.09*hit);
      path("M102 -118Q142 -141 138 -169Q170 -145 168 -109Q230 -95 239 -151Q270 -77 180 -42L130 -25Z",
        linear(189,-158,178,-48,"#ffd6cb","#ff7b72","#d53867","#621956"), "#351447", 4);
      path("M180 -83Q234 -83 239 -136",undefined,"#ffc1a0",4);
      for (let k=0;k<4;k++) {
        c.save();
        c.translate(106-k*3,4+k*27);
        c.rotate(.38*k-.46);
        c.scale(1-.09*k,1-.08*k);
        path("M-4 -28Q76 8 113 -28Q99 23 3 47Z",linear(106,-25,37,39,"#ffceca","#f66589","#9885ff","#3e3191","#181347"),"#241657",3);
        path("M10 20Q79 10 106 -17Q73 23 10 33Z","#19185080");
        c.restore();
      }
      path("M97 -16Q136 -76 190 -81Q183 -19 137 9Z",linear(170,-83,137,1,...violet),"#181339",4);
      path("M130 -23Q152 -58 178 -70Q167 -30 145 -21Z",radial(160,-52,29,"#ef6193","#4e1c68"));
    });
    path("M0 -143C117 -143 151 -83 145 0Q139 91 0 121Q-139 91 -145 0C-151 -83 -117 -143 0 -143Z",
      radial(-24,-80,189,"#9996fd","#5a52c3","#33368b","#141445","#5451ad"),"#161139",5);
    both(() => {
      for(let k=0;k<3;k++){
        c.save(); c.translate(11+k*29,-94); c.rotate(.32*k+.05*sin(time*3-k));
        path("M-23 29Q-41 -29 1 -82Q-7 -51 27 -29Q35 -9 7 34Z",
          linear(-18,-62,18,10,...violet),"#313175",2);
        path("M-13 4L-3 -51L13 -21Z","#c1afff60"); c.restore();
      }
      horn();
      for (let i=0;i<3;i++){
        c.save();c.translate(31+i*16,-69+i*5);
        path("M-8 -4L0 -11L9 -4L1 7Z",linear(0,-10,0,7,"#9193ff","#312a75"),"#21205a",1.5);
        c.restore();
      }
    });
    c.translate(6*turn,0);
    // Lower jaw, tongue and teeth sit behind the short upper muzzle.
    c.save(); c.translate(0,35*jaw);
    path("M-106 62Q0 43 106 62Q89 108 24 124Q0 131 -24 124Q-89 108 -106 62",
      linear(0,65,0,131,"#1b124b","#7860bc","#e5c3ff","#fff3da"), "#271444",4);
    c.restore();
    paint(new Path2D(`M-94 68Q0 88 94 68Q72 ${109+51*jaw} 0 ${104+40*jaw}Q-72 ${109+51*jaw} -94 68`),
      linear(0,73,0,139,"#100c26","#520c3d","#f24a60"),"#30123b",3);
    if (jaw>.24) oval(0,98+36*jaw,37*jaw,9*jaw,"#ff8192");
    both(side => {
      path("M42 88Q51 106 59 115Q69 106 68 80Z", linear(45,90,65,109,"#8c6790","#fff8ca","#fff"), "#331b42",1.8);
      eye(shut,side*turn,roar);
    });
    path("M-132 37Q-119 29 -100 55Q-73 83 -35 65Q0 47 35 65Q73 83 100 55Q119 29 132 37C155 70 110 103 65 108Q85 100 91 80Q0 119 -91 80Q-85 100 -65 108Q-155 87 -132 37Z",
      linear(0,48,0,112,"#5141aa","#b092e9","#f3d3f6","#835598"),"#39235f",2);
    both(() => {
      path("M19 78Q23 60 33 67Q35 72 19 78","#1e123c");
      path("M20 74Q25 61 34 68",undefined,"#e6bbff",2);
      oval(100,64,5,3,"#ffdee6aa");oval(109,55,4,3,"#fbddddaa");
    });
    path("M-28 63Q0 53 28 63Q0 60 -28 63","#fff7ff99");
    // Faceted crest, with a pulse timed to the breath.
    c.translate(0,-56);
    oval(0,0,79,79,radial(0,0,79,roar>.25?"#ff5123":"#00deffb3","#4ac7ff00"));
    path("M0 -59L13 -18L43 0L13 14L0 55L-13 14L-43 0L-13 -18Z",linear(0,-45,12,44,...gold),"#1d1645",3);
    path("M0 -41L10 -10L31 0L10 11L0 40L-10 11L-31 0L-10 -10Z",
      radial(0,-4,36,"#fff",roar>.25?"#ffb630":"#29feff",roar>.25?"#d32332":"#0169cf"),"#fffbdc",2);
    path("M0 -36L3 -3L25 0L3 3L0 35L-3 3L-25 0L-3 -3Z","#fffffc");
    const glow = 28+sin(time*3)*14;
    oval(0,0,glow,glow,radial(0,0,glow,"#ffffffea","#8fffff00"));
    if (knocked > .5) {
      for(let i=0;i<3;i++){
        const a = time*3 + i*2*PI/3;
        c.save();c.translate(cos(a)*140,-148+sin(a)*32);c.rotate(time*3);
        path("M0 -19L5 -6L20 -5L9 4L12 18L0 10L-12 18L-9 4L-20 -5L-5 -6Z","#ffdc4d","#fff6be",3);
        c.restore();
      }
    }
  }

  function flame(time: number, power: number) {
    // A stream towards the viewer. The hot core widens and curls as it descends.
    c.save(); c.globalAlpha = power;
    const length = 214 * power;
    oval(0,18,134,134,radial(0,18,134,"#fffee6","#ff6d14ac","#ff130000"));
    // Three curved ribbons split from the same point on the lower jaw.
    for (const side of [-1,0,1]) {
      const drift = sin(14*time + side)*32;
      const tip = side*(100+12*sin(11*time)) + drift;
      const bend = side*32 + 40*cos(14*time+side);
      const y = length*(side ? .88 : 1.15);
      paint(new Path2D(`M-8 0C${bend-26} ${y*.37} ${tip-80} ${y*.61} ${tip} ${y}C${tip-24} ${y*.69} ${bend+78} ${y*.77} 8 0Z`),
        linear(0,0,0,y,"#ffffcb","#ffca31","#fa4313","#fa230000"));
    }
    for (let i=0;i<54;i++){
      const u = (i/54+time*1.85)%1;
      const x = (sin(i*43.1+u*7)*94 + sin(time*11-u*4)*45)*u;
      const y = u*length;
      const r = 9 + (20+10*sin(i*2.4))*u;
      oval(x,y,r,r*1.1,radial(x,y,r*1.1,"#fffeb0","#ffbb21","#fa42148c","#ff250000"));
      oval(x*1.78,y,2.2,5,"#ffef71");
    }
    for(let i=0;i<18;i++){
      const u = i/18;
      const x = sin(time*16-5*u)*u*42;
      oval(x,u*length,10+26*sin(u*PI),12+28*sin(u*PI),"#fff8bcea");
    }
    c.restore();
  }

  return (time: number, reaction: Reaction, age: number, gaze = 0) => {
    c.setTransform(c.canvas.width / 1440,0,0,c.canvas.height / 554,0,0);
    c.clearRect(0,0,1440,554);
    c.translate(720,0);
    c.lineJoin = "round";
    c.lineCap = "round";
    const p = dragonPose(time,reaction,age,gaze);
    both(side => wing(p.flap + side*.035*sin(time*3),time));
    c.save();
    c.translate(0,430);
    c.scale(1+.03*p.breath,1+.05*p.breath);
    path("M-245 -10Q-219 -80 -125 -94L-86 -202H86L125 -94Q219 -80 245 -10Q77 -17 0 42Q-77 -17 -245 -10Z",
      radial(-25,-130,211,"#8d8efe","#4843a7","#211b65","#4b8dda"),"#1d1453",4);
    both(() => {
      for (let n=0;n<4;n++){
        c.save();c.translate(95+21*n,-70+8*n);c.rotate(-.45);
        path("M-16 -15Q0 -30 16 -15L12 4L0 14L-13 5Z",linear(3,-24,0,12,"#6164d4","#352c8c","#161443"),"#24234e",2);
        c.restore();
      }
    });
    for (let i=0;i<4;i++){
      c.save();c.translate(0,-119+34*i);
      path("M-78 -31Q-43 -20 0 -8Q43 -20 78 -31L65 2L0 34L-65 2Z",
        linear(0,-27,0,34,"#353177","#a195e4","#f3e1ff"),"#514787",2);
      c.restore();
    }
    c.restore();
    both(side => paw(side,time,p.hit));
    c.save();
    c.translate(p.x,p.y); c.rotate(p.tilt); c.scale(p.scale,p.scale);
    c.save(); head(p,time); c.restore();
    if(p.fire>.001){ c.translate(0,106);flame(time,p.fire); }
    c.restore();
    if (p.hit>0) {
      c.save();
      c.globalAlpha = p.hit;
      oval(p.x,p.y,205,205,radial(p.x,p.y,205,"#f7ffffdf","#61ebff55","#1fffee00"));
      c.restore();
    }
    for (let i=0;i<24;i++) {
      const u = (i*.618+time*.36)%1;
      const x = 365*sin(i*102.1)+26*sin(5*u+i);
      const y = 461-u*151;
      const r = (2+i%3)*sin(PI*u);
      if (Math.abs(x)>105 || y>400) oval(x,y,r,r,"#afffff");
    }
  };
}
