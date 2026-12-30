'use client';

import { useLanguage } from './i18n';

type Point = [x: number, y: number];
/** The top of the road. The same sweep closes the first section of the BidBridge home page. */
const ROAD: Point[] = [[0, 560], [420, 476], [900, 484], [1440, 500]];
const onRoad = (t: number) => {
  const u = 1 - t, [a, b, c, d] = ROAD as [Point, Point, Point, Point];
  const at = (i: 0 | 1) => u ** 3 * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t ** 3 * d[i];
  const slope = (i: 0 | 1) => 3 * u * u * (b[i] - a[i]) + 6 * u * t * (c[i] - b[i]) + 3 * t * t * (d[i] - c[i]);
  return `translate(${at(0).toFixed(1)}px, ${at(1).toFixed(1)}px) rotate(${((Math.atan2(slope(1), slope(0)) * 180) / Math.PI).toFixed(2)}deg)`;
};

const COLORS = { a: ['#8bb2ee', '#5f8fd9'], b: ['#0056c5', '#003f94'], c: ['#fbbf24', '#d99a06'] } as const;
type Part = keyof typeof COLORS;
/** Each column of the stack from the ground up. With the one on the crane there are 24 containers, shared 8, 12 and 4, like the tonnes on the trucks. */
const STACK: Part[][] = [['a', 'a', 'a'], ['a', 'a', 'a', 'b', 'b'], ['a', 'a', 'b', 'b', 'b'], ['b', 'b', 'b', 'b', 'c'], ['b', 'b', 'b', 'c', 'c']];
const TRUCKS: { part: Part; tonnes: string; at: number }[] = [{ part: 'a', tonnes: '3,00,000 t', at: 0.555 }, { part: 'b', tonnes: '4,50,000 t', at: 0.385 }, { part: 'c', tonnes: '1,50,000 t', at: 0.225 }];
const START = 0.72;

function Container({ x, y, w, h, part }: { x: number; y: number; w: number; h: number; part: Part }) {
  const [face, rib] = COLORS[part];
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="2" fill={face} />
      <path d={Array.from({ length: 8 }, (_, i) => `M${x + ((i + 1) * w) / 9} ${y + 6}v${h - 12}`).join('')} stroke={rib} strokeWidth="3" />
    </g>
  );
}

function Truck({ part, tonnes }: { part: Part; tonnes: string }) {
  return (
    <g>
      <text x="22" y="-92" textAnchor="middle" fill="#fff" fontWeight="700" className="text-[33px] sm:text-[22px]">{tonnes}</text>
      <Container x={-56} y={-80} w={156} h={58} part={part} />
      <rect x="-64" y="-22" width="168" height="8" rx="2" fill="#dde9fc" />
      <path d="M-66 -14v-54h-20l-18 24v30z" fill="#fff" />
      <path d="M-73 -60h-11l-12 17h23z" fill="#081c41" />
      <circle cx="-101" cy="-22" r="3.5" fill="#fbbf24" />
      {[-84, 46, 74].map((cx) => <circle key={cx} cx={cx} cy="-11" r="10" fill="#051330" stroke="#bcd3f7" strokeWidth="3" />)}
    </g>
  );
}

/** The idea of the app in one picture: one big load, and three trucks that each take a part of it. */
export function HomeScene() {
  const { t } = useLanguage();
  const drive = TRUCKS.map(({ at }, i) => `@keyframes bbw-drive-${i}{${Array.from({ length: 11 }, (_, s) => `${s * 10}%{transform:${onRoad(START + ((at - START) * s) / 10)}}`).join('')}}`).join('');
  return (
    <svg viewBox="0 0 1440 560" preserveAspectRatio="xMaxYMax slice" role="img" aria-label={t('Example: a load of 9,00,000 tonnes shared by three transporters')}
      className="mt-6 block h-60 w-full sm:h-96 lg:absolute lg:mt-0 lg:inset-x-0 lg:bottom-0 lg:h-auto">
      <style>{`${drive}${TRUCKS.map(({ at }, i) => `.bbw-truck-${i}{transform:${onRoad(at)}}`).join('')}@media (prefers-reduced-motion:no-preference){${TRUCKS.map((_, i) => `.bbw-truck-${i}{animation:bbw-drive-${i} ${1.5 + i * 0.55}s cubic-bezier(.2,.7,.2,1) both}`).join('')}}`}</style>
      {/* A works on the horizon */}
      <path d="M0 560V430h70v-34h54v34h60v-92h16v92h34v-120h18v120h52v-52l44-24v24l44-24v24l44-24v76h90v-30h120v30h110v-66h46v66h140v130z" fill="#0c2552" />
      {/* The crane over the stack */}
      <g stroke="#2c5fae" strokeWidth="9" fill="none"><path d="M898 510V150M1424 510V150M862 150H1440M898 200l60-50M1424 200l-60-50" /></g>
      <path d="M1068 154v30M1128 154v30" stroke="#8bb2ee" strokeWidth="3" />
      <Container x={1050} y={184} w={96} h={41} part="c" />
      <rect x="1056" y="138" width="84" height="20" rx="3" fill="#8bb2ee" />
      {STACK.map((column, c) => column.map((part, r) => <Container key={`${c}-${r}`} x={918 + c * 100} y={500 - 44 * (r + 1)} w={96} h={41} part={part} />))}
      <text x="1098" y="118" textAnchor="middle" fill="#fff" fontWeight="800" className="text-[44px] sm:text-[32px]">9,00,000 t</text>
      {/* The road, then the white of the next section */}
      <path d="M0 560C420 476 900 484 1440 500V534C900 518 420 512 0 560Z" fill="#0056c5" />
      <path d="M40 556C440 494 900 501 1440 517" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="26 22" opacity=".75" />
      <path d="M0 560C420 512 900 518 1440 534V562H0Z" fill="#fff" />
      {TRUCKS.map((truck, i) => <g key={truck.part} className={`bbw-truck-${i}`}><Truck {...truck} /></g>)}
    </svg>
  );
}
