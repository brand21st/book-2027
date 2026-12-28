import type { ReactNode } from "react";
import type { Land } from "../../api/src/types.ts";

/** Original block-print style illustrations, drawn in code. The seed varies light, house and layout. */
export type View = "outside" | "room" | "veranda" | "night";

interface Ink { sky: string; sun: string; far: string; mid: string; near: string; ground: string; wall: string; roof: string; dark: string; glow: string }

const day: Record<Land, Ink> = {
  coast: { sky: "#bfe3ea", sun: "#fff3c9", far: "#3f9db3", mid: "#23788f", near: "#1f6f54", ground: "#f0d9a4", wall: "#fdf6ea", roof: "#d2553a", dark: "#1b2559", glow: "#f2a71b" },
  hills: { sky: "#d6e4f7", sun: "#ffe9b0", far: "#8ba4d6", mid: "#4f6bb0", near: "#1f5a4a", ground: "#7fae5e", wall: "#e9ddcb", roof: "#6b3f34", dark: "#1b2559", glow: "#f2a71b" },
  desert: { sky: "#fbd9a5", sun: "#fff4d6", far: "#eda75a", mid: "#dc8440", near: "#4d6b3c", ground: "#c9682f", wall: "#f7e3c3", roof: "#a3412c", dark: "#43204a", glow: "#ffcf5c" },
  backwater: { sky: "#d9efcf", sun: "#fff5c4", far: "#74b48a", mid: "#2f8a72", near: "#17594b", ground: "#3a9c98", wall: "#c98f4e", roof: "#7d4a2b", dark: "#123a45", glow: "#f2a71b" },
  forest: { sky: "#dcebb4", sun: "#fffbd8", far: "#93bd6b", mid: "#4c8c50", near: "#1d5540", ground: "#2f6b43", wall: "#d59a5b", roof: "#7a3b2e", dark: "#14343a", glow: "#ffc845" },
  city: { sky: "#f9cfc4", sun: "#fff1cf", far: "#e59a8d", mid: "#c9665f", near: "#2c6e63", ground: "#8c4257", wall: "#f6dfc4", roof: "#23308f", dark: "#2a1c52", glow: "#f2a71b" },
};
const dusk = (i: Ink): Ink => ({ ...i, sky: "#f6b26b", sun: "#ffe08a" });
const night = (i: Ink): Ink => ({ ...i, sky: "#1c2766", sun: "#f4f0dc", far: "#33428f", mid: "#27357d", near: "#142654", ground: "#1e2f66", wall: "#6d74b0", roof: "#3a2a63", dark: "#0e1640", glow: "#ffd25e" });

const Palm = ({ x, y, h, c }: { x: number; y: number; h: number; c: string }) => (
  <g transform={`translate(${x} ${y})`} stroke={c} fill="none" strokeLinecap="round">
    <path d={`M0 0Q${h * 0.12} ${-h * 0.5} ${h * 0.05} ${-h}`} strokeWidth={h * 0.045} />
    <g transform={`translate(${h * 0.05} ${-h})`} fill={c} stroke="none">
      {[-160, -120, -75, -25, 15].map((a) => (
        <path key={a} transform={`rotate(${a})`} d={`M0 0Q${h * 0.22} ${-h * 0.13} ${h * 0.42} ${h * 0.06}Q${h * 0.2} ${-h * 0.01} 0 0`} />
      ))}
    </g>
  </g>
);
const Pine = ({ x, y, h, c }: { x: number; y: number; h: number; c: string }) => (
  <path fill={c} d={`M${x} ${y - h}l${h * 0.17} ${h * 0.36}h${-h * 0.07}l${h * 0.13} ${h * 0.3}h${-h * 0.09}l${h * 0.12} ${h * 0.34}h${-h * 0.52}l${h * 0.12} ${-h * 0.34}h${-h * 0.09}l${h * 0.13} ${-h * 0.3}h${-h * 0.07}z`} />
);
const Tree = ({ x, y, h, c, t }: { x: number; y: number; h: number; c: string; t: string }) => (
  <g>
    <rect x={x - h * 0.03} y={y - h * 0.6} width={h * 0.06} height={h * 0.6} fill={t} />
    <ellipse cx={x} cy={y - h * 0.72} rx={h * 0.27} ry={h * 0.3} fill={c} />
  </g>
);
const Steps = ({ x, y, w, c }: { x: number; y: number; w: number; c: string }) => (
  <g fill={c}>{[0, 1, 2].map((i) => <rect key={i} x={x - i * 12} y={y + i * 9} width={w + i * 24} height={9} opacity={1 - i * 0.18} />)}</g>
);

function House({ ink, land, seed }: { ink: Ink; land: Land; seed: number }) {
  const w = 190 + (seed % 3) * 26;
  const windows = (y: number, xs: number[]) => xs.map((x) => <rect key={`${x}-${y}`} x={x} y={y} width="28" height="38" fill={ink.glow} stroke={ink.dark} strokeWidth="5" />);
  if (land === "desert" || land === "city") {
    const floors = land === "city" ? 3 : 2;
    const top = -floors * 78;
    return (
      <g>
        <rect x="0" y={top} width={w} height={-top} fill={ink.wall} />
        <path fill={ink.roof} d={`M-8 ${top}h${w + 16}v-14h-16v-14h-22v14h-${(w - 60) / 2}v-14h-22v14h-${(w - 60) / 2}v-14h-22v14z`} />
        {Array.from({ length: floors }, (_, f) => (
          <g key={f}>
            {f > 0 && <rect x="0" y={top + f * 78 - 3} width={w} height="7" fill={ink.roof} />}
            {windows(top + f * 78 + 20, f === floors - 1 ? [18, w - 46] : [18, w / 2 - 14, w - 46])}
          </g>
        ))}
        <rect x={w / 2 - 20} y="-60" width="40" height="60" fill={land === "city" ? ink.roof : ink.dark} />
        <Steps x={w / 2 - 34} y={0} w={68} c={ink.wall} />
      </g>
    );
  }
  return (
    <g>
      <rect x="0" y="-104" width={w} height="104" fill={ink.wall} />
      <path fill={ink.roof} d={`M-30 -98L${w * 0.24} -176H${w * 0.76}L${w + 30} -98z`} />
      <path stroke={ink.dark} strokeOpacity=".35" strokeWidth="4" d={`M-12 -114H${w + 12}M10 -134H${w - 10}M${w * 0.16} -154H${w * 0.84}`} />
      {windows(-76, [20, w - 48])}
      <rect x={w / 2 - 19} y="-70" width="38" height="70" fill={ink.dark} />
      <path stroke={ink.dark} strokeWidth="6" d={`M-18 -98V0M${w + 18} -98V0`} />
      <Steps x={w / 2 - 34} y={0} w={68} c={ink.wall} />
    </g>
  );
}

const Boat = ({ ink }: { ink: Ink }) => (
  <g>
    <path fill={ink.wall} d="M30 -28Q50 -128 150 -132H250Q330 -128 346 -28z" />
    <path stroke={ink.roof} strokeWidth="4" fill="none" opacity=".6" d="M52 -70H338M74 -98H322M110 -120H290" />
    {[104, 172, 240].map((x) => <rect key={x} x={x} y="-88" width="36" height="42" fill={ink.glow} stroke={ink.roof} strokeWidth="5" />)}
    <path fill={ink.dark} d="M-30 -52Q-6 -26 30 -26H350Q396 -28 420 -66Q412 14 350 18H40Q-14 12 -30 -52z" />
  </g>
);

function Landscape({ land, ink, seed, home = true, boat = false }: { land: Land; ink: Ink; seed: number; home?: boolean; boat?: boolean }) {
  const sunX = 150 + ((seed * 173) % 480);
  const homeX = 250 + ((seed * 67) % 170);
  const ripples = (y: number) => (
    <path stroke={ink.sky} strokeWidth="5" strokeLinecap="round" opacity=".55" d={`M70 ${y}h90M240 ${y + 24}h140M470 ${y + 4}h70M610 ${y + 30}h110M120 ${y + 58}h80M400 ${y + 66}h120`} />
  );
  const parts: Record<Land, ReactNode> = {
    coast: <>
      <rect y="300" width="800" height="300" fill={ink.far} /><rect y="350" width="800" height="250" fill={ink.mid} />{ripples(330)}
      <path fill={ink.ground} d="M0 470Q180 410 400 442T800 420V600H0z" />
      <Palm x={90} y={490} h={250} c={ink.near} /><Palm x={690} y={480} h={300} c={ink.near} />
      {home && <g transform={`translate(${homeX} 478)`}><House ink={ink} land={land} seed={seed} /></g>}
      <Palm x={620} y={540} h={210} c={ink.near} />
    </>,
    hills: <>
      <path fill={ink.far} d="M0 400L130 210L220 300L370 120L500 290L610 180L800 390V600H0z" />
      <path fill="#fff" opacity=".85" d="M370 120l-52 63 30 -8 22 20 26 -22 28 14zM130 210l-36 53 26 -8 20 12 24 -10z" />
      <path fill={ink.mid} d="M0 430L190 310L340 410L540 280L800 440V600H0z" />
      <path fill={ink.ground} d="M0 490Q210 420 430 462T800 450V600H0z" />
      <path stroke={ink.near} strokeWidth="5" fill="none" opacity=".45" d="M0 540Q230 480 440 512T800 500M0 575Q230 520 440 550T800 540" />
      {[60, 118, 640, 700, 760].map((x, i) => <Pine key={x} x={x} y={500 + (i % 2) * 24} h={170 + (i % 3) * 36} c={ink.near} />)}
      {home && <g transform={`translate(${homeX} 492)`}><House ink={ink} land={land} seed={seed} /></g>}
    </>,
    desert: <>
      <path fill={ink.far} d="M0 390Q180 290 360 370T800 320V600H0z" />
      <path fill={ink.mid} d="M0 450Q260 350 470 430T800 390V600H0z" />
      {home && <g transform={`translate(${homeX} 486)`}><House ink={ink} land={land} seed={seed} /></g>}
      <path fill={ink.ground} d="M0 520Q200 470 420 512T800 480V600H0z" />
      <Tree x={110} y={510} h={190} c={ink.near} t={ink.dark} /><Tree x={700} y={500} h={150} c={ink.near} t={ink.dark} />
      <path stroke={ink.sky} strokeWidth="4" fill="none" opacity=".4" d="M60 566Q200 530 360 556M430 572Q560 540 720 556" />
    </>,
    backwater: <>
      <path fill={ink.far} d="M0 340Q200 300 400 330T800 310V600H0z" />
      {[40, 130, 210, 330, 560, 660, 750].map((x, i) => <Palm key={x} x={x} y={390} h={170 + (i % 3) * 50} c={i % 2 ? ink.mid : ink.near} />)}
      <rect y="380" width="800" height="220" fill={ink.ground} /><rect y="376" width="800" height="12" fill={ink.near} />{ripples(420)}
      {home && (boat ? <g transform="translate(210 486)"><Boat ink={ink} /></g> : <g transform={`translate(${homeX} 412)`}><House ink={ink} land={land} seed={seed} /></g>)}
      <g fill={ink.near}>{[[80, 560], [150, 580], [690, 566], [620, 584]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="36" ry="9" />)}</g>
    </>,
    forest: <>
      {[30, 120, 220, 330, 450, 560, 670, 770].map((x, i) => <Tree key={x} x={x} y={470} h={300 + (i % 3) * 60} c={ink.far} t={ink.mid} />)}
      <path fill={ink.ground} d="M0 480Q200 440 400 470T800 455V600H0z" />
      {[70, 180, 640, 740].map((x, i) => <Tree key={x} x={x} y={520} h={330 + (i % 2) * 70} c={i % 2 ? ink.near : ink.mid} t={ink.dark} />)}
      {home && <g transform={`translate(${homeX} ${seed % 2 ? 500 : 410})`}>
        {seed % 2 === 0 && <path stroke={ink.dark} strokeWidth="12" d="M20 0V110M190 0V110M20 90L190 20" />}
        <House ink={ink} land={land} seed={0} />
      </g>}
    </>,
    city: <>
      <path fill={ink.far} d="M0 330h70v-50h60v70h50v-110h20l25 -40 25 40h20v90h90v-60h80v80h60v-130h20l30 -46 30 46h20v110h80v-60h70v70h50V600H0z" />
      <path fill={ink.mid} d="M0 420h100v-70h110v50h130v-80h110v70h120v-50h120v90h110V600H0z" />
      <g fill={ink.glow} opacity=".75">{[30, 130, 170, 370, 410, 480, 600, 650, 730].map((x, i) => <rect key={x} x={x} y={430 + (i % 3) * 18} width="14" height="20" />)}</g>
      {home && <g transform={`translate(${homeX} 520)`}><House ink={ink} land={land} seed={seed} /></g>}
      <rect y="520" width="800" height="80" fill={ink.ground} opacity={home ? 0.55 : 1} />
      <Tree x={120} y={540} h={190} c={ink.near} t={ink.dark} /><Tree x={690} y={545} h={170} c={ink.near} t={ink.dark} />
    </>,
  };
  return <><rect width="800" height="600" fill={ink.sky} /><circle cx={sunX} cy={130 + (seed % 3) * 26} r="52" fill={ink.sun} />{parts[land]}</>;
}

const Room = ({ land, ink, seed }: { land: Land; ink: Ink; seed: number }) => (
  <>
    <rect width="800" height="600" fill={ink.wall} /><rect y="440" width="800" height="160" fill={ink.roof} />
    <svg x="70" y="70" width="330" height="250" viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice"><Landscape land={land} ink={ink} seed={seed} home={false} /></svg>
    <path fill="none" stroke={ink.dark} strokeWidth="12" d="M70 70H400V320H70zM235 70V320" /><rect x="52" y="320" width="366" height="16" fill={ink.dark} />
    <path stroke={ink.dark} strokeWidth="6" d="M590 0V120" /><path fill={ink.glow} d="M540 170Q545 118 590 116T640 170z" />
    <path fill={ink.mid} d="M330 290Q330 262 358 262H722Q750 262 750 290V500H330z" />
    <rect x="352" y="366" width="376" height="120" fill="#fffaf0" /><rect x="372" y="330" width="150" height="58" rx="14" fill="#fff" /><rect x="556" y="330" width="150" height="58" rx="14" fill="#fff" />
    <path fill={ink.near} d="M340 420H740V520H340z" />
    <g fill={ink.glow}>{Array.from({ length: 16 }, (_, i) => <path key={i} d={`M${366 + (i % 8) * 50} ${444 + Math.floor(i / 8) * 40}l11 13 -11 13 -11 -13z`} />)}</g>
    <path stroke={ink.dark} strokeWidth="12" d="M352 520V552M728 520V552" />
    <ellipse cx="190" cy="530" rx="160" ry="34" fill={ink.glow} /><ellipse cx="190" cy="530" rx="116" ry="22" fill={ink.far} />
    <path fill={ink.dark} d="M160 440h60l-10 74h-40z" /><path fill={ink.near} d="M190 442Q130 390 142 340 186 370 190 442zM190 442Q196 370 246 350 250 404 190 442zM190 442Q172 360 194 318 212 376 190 442z" />
  </>
);

const Veranda = ({ land, ink, seed }: { land: Land; ink: Ink; seed: number }) => (
  <>
    <Landscape land={land} ink={ink} seed={seed + 1} home={false} />
    <rect width="800" height="70" fill={ink.roof} />
    <path fill={ink.wall} d={Array.from({ length: 16 }, (_, i) => `M${i * 50} 70h50l-25 28z`).join("")} />
    <g fill={ink.dark}><rect x="60" y="70" width="26" height="430" /><rect x="714" y="70" width="26" height="430" /><rect x="60" y="376" width="680" height="12" /></g>
    <path stroke={ink.dark} strokeWidth="7" d={Array.from({ length: 21 }, (_, i) => `M${104 + i * 30} 382V480`).join("")} />
    <rect y="478" width="800" height="122" fill={ink.wall} /><path stroke={ink.roof} strokeOpacity=".4" strokeWidth="4" d="M0 516H800M0 556H800" />
    <g transform="translate(150 0)"><path fill={ink.glow} d="M0 330H20L40 460H150V486H20z" /><path stroke={ink.dark} strokeWidth="10" d="M30 484L16 560M142 484L156 560" /></g>
    <g transform="translate(650 0) scale(-1 1)"><path fill={ink.glow} d="M0 330H20L40 460H150V486H20z" /><path stroke={ink.dark} strokeWidth="10" d="M30 484L16 560M142 484L156 560" /></g>
    <ellipse cx="400" cy="462" rx="76" ry="15" fill={ink.roof} /><path stroke={ink.roof} strokeWidth="12" d="M400 470V560M364 562H436" />
    <path fill="#fffaf0" d="M366 432h28v24h-28zM408 432h28v24h-28z" />
  </>
);

export default function Scene({ land, seed = 0, view = "outside", boat, label }: { land: Land; seed?: number; view?: View; boat?: boolean; label?: string }) {
  const base = day[land];
  const ink = view === "night" ? night(base) : view === "outside" && seed % 3 === 2 ? dusk(base) : base;
  return (
    <svg className="scene" viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      {view === "room" ? <Room land={land} ink={ink} seed={seed} />
        : view === "veranda" ? <Veranda land={land} ink={ink} seed={seed} />
        : <Landscape land={land} ink={ink} seed={seed} boat={boat} />}
      {view === "night" && <g fill="#fff">{Array.from({ length: 26 }, (_, i) => <circle key={i} cx={(i * 211 + 40) % 800} cy={(i * 67 + 20) % 230} r={i % 3 ? 2 : 3.5} />)}</g>}
    </svg>
  );
}

export const seedOf = (slug: string) => [...slug].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
