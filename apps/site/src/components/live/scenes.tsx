/**
 * Drawn stand-ins for the photos of places to stay: one picture per name, all
 * in the same four lights so that a grid of them reads as one set.
 */
import { LoadingRegion, SkeletonBlock, SkeletonLine } from '@dotquilt/react';
import { type ReactNode, useId } from 'react';
import { type DemoProps, region } from '@/components/live/demos';

interface Light {
  /** The sky at the top and at the horizon. */
  sky: readonly [string, string];
  sun: string;
  far: string;
  mid: string;
  near: string;
  water: string;
  wall: string;
  roof: string;
  window: string;
}
const LIGHTS = {
  dawn: {
    sky: ['oklch(0.63 0.06 250)', 'oklch(0.85 0.06 65)'],
    sun: 'oklch(0.96 0.05 85)',
    far: 'oklch(0.62 0.045 265)',
    mid: 'oklch(0.48 0.045 255)',
    near: 'oklch(0.34 0.04 240)',
    water: 'oklch(0.72 0.05 230)',
    wall: 'oklch(0.8 0.045 60)',
    roof: 'oklch(0.44 0.07 35)',
    window: 'oklch(0.95 0.07 90)',
  },
  day: {
    sky: ['oklch(0.69 0.075 235)', 'oklch(0.89 0.035 215)'],
    sun: 'oklch(0.98 0.03 100)',
    far: 'oklch(0.68 0.05 215)',
    mid: 'oklch(0.56 0.07 160)',
    near: 'oklch(0.42 0.06 155)',
    water: 'oklch(0.62 0.075 220)',
    wall: 'oklch(0.92 0.02 80)',
    roof: 'oklch(0.54 0.1 35)',
    window: 'oklch(0.48 0.05 235)',
  },
  dusk: {
    sky: ['oklch(0.4 0.075 285)', 'oklch(0.74 0.105 45)'],
    sun: 'oklch(0.9 0.1 70)',
    far: 'oklch(0.46 0.07 310)',
    mid: 'oklch(0.34 0.055 295)',
    near: 'oklch(0.24 0.04 280)',
    water: 'oklch(0.5 0.075 330)',
    wall: 'oklch(0.44 0.045 300)',
    roof: 'oklch(0.29 0.04 290)',
    window: 'oklch(0.88 0.12 80)',
  },
  night: {
    sky: ['oklch(0.22 0.035 265)', 'oklch(0.42 0.055 235)'],
    sun: 'oklch(0.93 0.02 230)',
    far: 'oklch(0.33 0.045 240)',
    mid: 'oklch(0.26 0.035 240)',
    near: 'oklch(0.18 0.025 240)',
    water: 'oklch(0.32 0.05 230)',
    wall: 'oklch(0.33 0.03 245)',
    roof: 'oklch(0.22 0.025 250)',
    window: 'oklch(0.87 0.11 85)',
  },
} satisfies Record<string, Light>;

const Ranges = ({ l }: { l: Light }) => (
  <>
    <path
      d="M0 82 44 50l30 20 46-42 52 44 34-22 46 30 30-16 38 24v40H0z"
      fill={l.far}
    />
    <path d="M0 96c40-20 78-16 118-4s92-16 202-2v40H0z" fill={l.mid} />
  </>
);
/** Water from `y` down, with a few still lines of light on it. */
const Water = ({ l, y, x = 200 }: { l: Light; y: number; x?: number }) => (
  <>
    <path d={`M0 ${y}h320v${150 - y}H0z`} fill={l.water} />
    <path
      d={`M${x - 26} ${y + 8}h52M${x - 15} ${y + 16}h36M${x - 20} ${y + 25}h26`}
      stroke={l.sun}
      strokeWidth="2"
      strokeLinecap="round"
      opacity=".45"
    />
  </>
);
const Pine = ({
  x,
  y,
  h,
  fill,
}: {
  x: number;
  y: number;
  h: number;
  fill: string;
}) => (
  <path
    d={`M${x} ${y - h}l${h * 0.2} ${h * 0.4}h-${h * 0.08}l${h * 0.16} ${h * 0.32}h-${h * 0.1}l${h * 0.14} ${h * 0.28}h-${h * 0.64}l${h * 0.14}-${h * 0.28}h-${h * 0.1}l${h * 0.16}-${h * 0.32}h-${h * 0.08}z`}
    fill={fill}
  />
);
/** A house standing on `y`, its roof a little wider than its walls. */
function House({
  l,
  x,
  y,
  w,
  h,
  roof = w * 0.42,
  windows = 2,
  floors = 1,
  wall = l.wall,
}: {
  l: Light;
  x: number;
  y: number;
  w: number;
  h: number;
  roof?: number;
  windows?: number;
  floors?: number;
  wall?: string;
}) {
  const size = Math.min(w / (windows * 2), h / (floors * 2));
  const panes: ReactNode[] = [];
  for (let row = 0; row < floors; row++)
    for (let i = 0; i < windows; i++)
      panes.push(
        <rect
          key={`${row}-${i}`}
          x={x + ((i + 0.5) * w) / windows - size / 2}
          y={y - h + ((row + 0.5) * h) / floors - size / 2}
          width={size}
          height={size * 1.2}
          fill={l.window}
        />,
      );
  return (
    <>
      <path d={`M${x} ${y - h}h${w}v${h}h-${w}z`} fill={wall} />
      <path
        d={`M${x - 4} ${y - h}l${w / 2 + 4}-${roof} ${w / 2 + 4} ${roof}z`}
        fill={l.roof}
      />
      {panes}
    </>
  );
}
/** A block of flats with a grid of windows, some of them dark. */
function Block({
  l,
  x,
  w,
  top,
  base = 150,
  fill = l.mid,
}: {
  l: Light;
  x: number;
  w: number;
  top: number;
  base?: number;
  fill?: string;
}) {
  const lit: string[] = [];
  const columns = Math.floor((w - 4) / 8);
  const left = x + (w - columns * 8 + 4) / 2;
  for (let row = 0; top + 8 + row * 10 < base - 8; row++)
    for (let i = 0; i < columns; i++)
      if ((row * 5 + i * 3 + x) % 7 < 3)
        lit.push(`M${left + i * 8} ${top + 7 + row * 10}h4v5h-4z`);
  return (
    <>
      <path d={`M${x} ${top}h${w}V${base}h-${w}z`} fill={fill} />
      <path d={lit.join('')} fill={l.window} opacity=".8" />
    </>
  );
}
const Boat = ({
  l,
  x,
  y,
  s = 1,
}: {
  l: Light;
  x: number;
  y: number;
  s?: number;
}) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-14 0h28l-5 7h-18z" fill={l.near} />
    <path d="M1-30v27h15z" fill={l.sun} />
    <path d="M-2-24v21h-10z" fill={l.sun} opacity=".75" />
  </g>
);

type Draw = (l: Light) => ReactNode;
const SCENES: Record<
  string,
  [keyof typeof LIGHTS, sun: [number, number, number], Draw]
> = {
  // By the lake
  'Cabin above the lake': [
    'dusk',
    [226, 58, 15],
    (l) => (
      <>
        <Ranges l={l} />
        <Water l={l} y={104} x={226} />
        <path d="M0 96c36-8 92-6 132 14 22 12 20 28 8 40H0z" fill={l.near} />
        <House l={l} x={58} y={104} w={40} h={20} wall={l.mid} />
        <Pine x={34} y={110} h={48} fill={l.near} />
        <Pine x={116} y={116} h={38} fill={l.near} />
      </>
    ),
  ],
  'Boathouse for two': [
    'dawn',
    [78, 40, 13],
    (l) => (
      <>
        <Ranges l={l} />
        <Water l={l} y={98} x={84} />
        <path
          d="M196 122h124v5H196zM206 127h3v14h-3zM236 127h3v14h-3z"
          fill={l.near}
        />
        <House l={l} x={232} y={122} w={54} h={26} windows={3} />
        <path d="M140 126h40c-4 9-10 11-20 11s-16-2-20-11z" fill={l.near} />
      </>
    ),
  ],
  'Pine lodge': [
    'night',
    [70, 34, 10],
    (l) => (
      <>
        <Ranges l={l} />
        <path d="M0 116c90-14 220-12 320 0v34H0z" fill={l.near} />
        <House l={l} x={118} y={120} w={84} h={28} windows={4} roof={32} />
        {[18, 48, 84, 224, 258, 296].map((x, i) => (
          <Pine
            key={x}
            x={x}
            y={124 + (i % 2) * 8}
            h={62 + ((i * 17) % 26)}
            fill={l.near}
          />
        ))}
      </>
    ),
  ],
  'Tent by the water': [
    'night',
    [238, 38, 12],
    (l) => (
      <>
        <Ranges l={l} />
        <Water l={l} y={98} x={238} />
        <path d="M0 124c70-14 150-10 320 8v18H0z" fill={l.near} />
        <path d="M62 128 96 84l34 44z" fill={l.window} />
        <path d="M96 84l34 44h-20z" fill={l.roof} opacity=".55" />
        <path d="M96 98l9 30H87z" fill={l.near} opacity=".7" />
      </>
    ),
  ],
  'Farmhouse, two floors': [
    'day',
    [62, 36, 13],
    (l) => (
      <>
        <path d="M0 84c70-26 130-20 190-6s90-8 130-12v84H0z" fill={l.far} />
        <path d="M0 104c90-18 190-16 320 2v44H0z" fill={l.mid} />
        <path d="M0 128c110-14 220-10 320 4v18H0z" fill={l.near} />
        <House
          l={l}
          x={176}
          y={118}
          w={58}
          h={42}
          windows={3}
          floors={2}
          roof={22}
        />
        <House
          l={l}
          x={234}
          y={118}
          w={34}
          h={22}
          windows={1}
          roof={14}
          wall={l.roof}
        />
        <path d="M128 118h5V96h-5z" fill={l.near} />
        <circle cx="130" cy="82" r="20" fill={l.near} />
      </>
    ),
  ],
  'Island cottage': [
    'day',
    [252, 34, 12],
    (l) => (
      <>
        <Ranges l={l} />
        <Water l={l} y={92} x={264} />
        <path
          d="M76 120c14-16 42-22 74-20 30 0 52 8 66 20-40 8-100 8-140 0z"
          fill={l.near}
        />
        <House l={l} x={124} y={106} w={36} h={20} />
        <Pine x={106} y={110} h={40} fill={l.near} />
        <Pine x={178} y={110} h={32} fill={l.near} />
      </>
    ),
  ],
  // By the sea
  'Stone house, sea view': [
    'dusk',
    [110, 76, 17],
    (l) => (
      <>
        <Water l={l} y={92} x={110} />
        <path
          d="M320 64c-44-2-86 2-104 10-10 6-6 18-16 28-8 10-4 30-14 48h134z"
          fill={l.near}
        />
        <House l={l} x={240} y={70} w={50} h={28} wall={l.far} roof={17} />
      </>
    ),
  ],
  'Lighthouse keeper’s room': [
    'night',
    [60, 32, 10],
    (l) => (
      <>
        <path d="M222 46 0 22v44z" fill={l.window} opacity=".22" />
        <Water l={l} y={98} x={70} />
        <path d="M150 124c26-22 70-30 170-26v52H140z" fill={l.near} />
        <path d="M215 108l4-54h16l4 54z" fill={l.sun} />
        <path d="M217 82h20l1 12h-22z" fill={l.roof} />
        <path d="M218 42h18v12h-18z" fill={l.window} />
        <path d="M214 42l13-12 13 12z" fill={l.roof} />
        <House l={l} x={246} y={106} w={34} h={18} />
      </>
    ),
  ],
  'Beach hut': [
    'day',
    [268, 32, 13],
    (l) => (
      <>
        <Water l={l} y={80} x={260} />
        <path d="M0 110c80-10 200-8 320-2v42H0z" fill="oklch(0.84 0.055 80)" />
        {[34, 84, 134, 184].map((x, i) => (
          <g key={x}>
            <path d={`M${x} 88h38v38H${x}z`} fill={i % 2 ? l.wall : l.water} />
            <path
              d={`M${x - 4} 88l23-20 23 20z`}
              fill={i % 2 ? l.water : l.roof}
            />
            <path
              d={`M${x + 12} 102h14v24h-14z`}
              fill={i % 2 ? l.roof : l.wall}
            />
          </g>
        ))}
      </>
    ),
  ],
  'Flat over the harbour': [
    'dawn',
    [232, 62, 14],
    (l) => (
      <>
        <Water l={l} y={90} x={232} />
        {[0, 30, 58, 92].map((x, i) => (
          <House
            key={x}
            l={l}
            x={x}
            y={106}
            w={[30, 28, 34, 28][i]}
            h={[54, 64, 46, 58][i]}
            windows={2}
            floors={3}
            roof={12}
            wall={[l.wall, l.far, l.roof, l.mid][i]}
          />
        ))}
        <path d="M0 106h128v8H0z" fill={l.near} />
        <Boat l={l} x={176} y={118} s={1.2} />
        <Boat l={l} x={270} y={104} s={0.8} />
      </>
    ),
  ],
  'Dune cottage': [
    'day',
    [70, 36, 13],
    (l) => (
      <>
        <Water l={l} y={84} x={76} />
        <path
          d="M90 150c30-44 90-60 140-54 40 4 66 2 90-4v58z"
          fill="oklch(0.86 0.05 82)"
        />
        <House l={l} x={204} y={98} w={52} h={22} windows={3} roof={18} />
        <path d="M0 126c70-22 150-10 250 24H0z" fill="oklch(0.78 0.06 80)" />
        <path
          d="M40 124l-6-18m10 17l1-21m5 21l9-17M288 104l-5-15m9 15l2-18m3 18l8-14"
          stroke={l.near}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </>
    ),
  ],
  'Studio on the bay': [
    'dusk',
    [170, 84, 24],
    (l) => (
      <>
        <path
          d="M0 96c20-22 56-24 92 0zM236 96c26-28 60-30 84-26v26z"
          fill={l.far}
        />
        <Water l={l} y={94} x={170} />
        <Boat l={l} x={104} y={106} s={1} />
        <path d="M0 136h320v14H0z" fill={l.near} />
        <path
          d="M20 136v-18m40 18v-18m40 18v-18m40 18v-18m40 18v-18m40 18v-18m40 18v-18m40 18v-18M0 118h320"
          stroke={l.near}
          strokeWidth="3"
        />
      </>
    ),
  ],
  // In the city
  'Loft by the station': [
    'dusk',
    [262, 44, 13],
    (l) => (
      <>
        <Block l={l} x={6} w={40} top={70} fill={l.far} />
        <Block l={l} x={272} w={44} top={52} fill={l.far} />
        <path d="M92 150V112a78 66 0 0 1 156 0v38z" fill={l.mid} />
        <path
          d="M108 150v-36a62 52 0 0 1 124 0v36z"
          fill={l.window}
          opacity=".75"
        />
        <path
          d="M108 114h124M139 70v80M170 62v88M201 70v80"
          stroke={l.mid}
          strokeWidth="4"
        />
        <path d="M48 46h30v104H48zM44 46l19-22 19 22z" fill={l.near} />
        <circle cx="63" cy="62" r="9" fill={l.sun} />
        <path
          d="M63 62v-6m0 6h4"
          stroke={l.near}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </>
    ),
  ],
  'Garden room': [
    'day',
    [256, 32, 12],
    (l) => (
      <>
        <Block l={l} x={0} w={76} top={34} fill={l.far} />
        <Block l={l} x={248} w={72} top={58} fill={l.far} />
        <path d="M76 66h172v84H76z" fill={l.wall} />
        <path d="M96 84h132v66H96z" fill={l.window} />
        <path d="M140 84v66M184 84v66" stroke={l.wall} strokeWidth="5" />
        <path d="M0 132h320v18H0z" fill={l.mid} />
        {[
          [30, 112, 22],
          [64, 124, 15],
          [262, 116, 20],
          [296, 106, 26],
          [124, 134, 11],
          [206, 134, 12],
        ].map(([x, y, r]) => (
          <circle key={x} cx={x} cy={y} r={r} fill={l.near} />
        ))}
      </>
    ),
  ],
  'Rooftop studio': [
    'night',
    [70, 34, 12],
    (l) => (
      <>
        {[
          [0, 38, 78],
          [40, 30, 58],
          [74, 44, 86],
          [122, 32, 50],
          [158, 40, 74],
          [202, 34, 40],
          [240, 42, 68],
          [286, 34, 54],
        ].map(([x, w, top], i) => (
          <Block
            key={x}
            l={l}
            x={x}
            w={w}
            top={top}
            fill={i % 2 ? l.far : l.mid}
          />
        ))}
        <path d="M0 122h320v28H0z" fill={l.near} />
        <path d="M126 96h76v26h-76z" fill={l.near} />
        <path d="M134 102h60v20h-60z" fill={l.window} />
        <path
          d="M10 104c34 14 76 14 112 0M206 104c34 14 70 14 104 0"
          stroke={l.near}
          strokeWidth="2"
          fill="none"
        />
        <path
          d="M30 110h.1M50 113h.1M70 114h.1M90 112h.1M226 110h.1M246 113h.1M266 113h.1M288 110h.1"
          stroke={l.window}
          strokeWidth="6"
          strokeLinecap="round"
        />
      </>
    ),
  ],
  'Canal apartment': [
    'dawn',
    [302, 30, 11],
    (l) => (
      <>
        {[
          [4, 56, l.far],
          [50, 66, l.wall],
          [96, 50, l.mid],
          [142, 62, l.roof],
          [188, 54, l.wall],
          [234, 68, l.far],
        ].map(([x, h, wall]) => (
          <House
            key={x}
            l={l}
            x={Number(x)}
            y={112}
            w={42}
            h={Number(h)}
            windows={2}
            floors={3}
            roof={18}
            wall={String(wall)}
          />
        ))}
        <path d="M0 112h320v6H0z" fill={l.near} />
        <path d="M0 118h320v32H0z" fill={l.water} />
        <path
          d="M10 126h60m20 6h40m30-7h54m16 9h60M40 140h70m70 2h80"
          stroke={l.sun}
          strokeWidth="2"
          strokeLinecap="round"
          opacity=".4"
        />
      </>
    ),
  ],
  'Flat on the 18th floor': [
    'night',
    [250, 30, 11],
    (l) => (
      <>
        <Block l={l} x={10} w={52} top={92} fill={l.far} />
        <Block l={l} x={64} w={38} top={74} fill={l.mid} />
        <Block l={l} x={196} w={46} top={84} fill={l.far} />
        <Block l={l} x={246} w={60} top={100} fill={l.mid} />
        <Block l={l} x={116} w={68} top={16} fill={l.near} />
        <path d="M149 2h2v14h-2z" fill={l.near} />
      </>
    ),
  ],
  'Old town attic': [
    'day',
    [44, 34, 12],
    (l) => (
      <>
        <path d="M0 96c60-26 200-30 320-8v62H0z" fill={l.far} />
        <path
          d="M196 92h44V72a22 24 0 0 0-44 0zM216 36h4v14h-4z"
          fill={l.near}
        />
        <path d="M190 90h56v60h-56z" fill={l.wall} />
        <House l={l} x={6} y={150} w={74} h={38} windows={3} roof={30} />
        <House
          l={l}
          x={88}
          y={150}
          w={88}
          h={50}
          windows={3}
          floors={2}
          roof={36}
        />
        <House l={l} x={172} y={150} w={64} h={34} windows={3} roof={26} />
        <House
          l={l}
          x={244}
          y={150}
          w={72}
          h={46}
          windows={2}
          floors={2}
          roof={30}
        />
      </>
    ),
  ],
};

/** The places each filter of the "Places to stay" example finds. */
export const STAYS: Record<
  string,
  readonly (readonly [name: string, price: string])[]
> = {
  Lake: [
    ['Cabin above the lake', '$180'],
    ['Boathouse for two', '$220'],
    ['Pine lodge', '$165'],
    ['Tent by the water', '$60'],
    ['Farmhouse, two floors', '$210'],
    ['Island cottage', '$195'],
  ],
  Sea: [
    ['Stone house, sea view', '$240'],
    ['Lighthouse keeper’s room', '$150'],
    ['Beach hut', '$85'],
    ['Flat over the harbour', '$170'],
    ['Dune cottage', '$190'],
    ['Studio on the bay', '$140'],
  ],
  City: [
    ['Loft by the station', '$135'],
    ['Garden room', '$95'],
    ['Rooftop studio', '$160'],
    ['Canal apartment', '$205'],
    ['Flat on the 18th floor', '$175'],
    ['Old town attic', '$110'],
  ],
};

export function Scene({
  name,
  height,
}: {
  name: string;
  height: number | string;
}) {
  const [time, [x, y, r], draw] =
    SCENES[name] ?? SCENES['Cabin above the lake'];
  const light = LIGHTS[time];
  const id = useId();
  return (
    <svg
      className="w-full rounded-lg"
      style={{ height }}
      viewBox="0 0 320 150"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={`${name}, drawn`}
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={light.sky[0]} />
          <stop offset=".75" stopColor={light.sky[1]} />
        </linearGradient>
      </defs>
      <path d="M0 0h320v150H0z" fill={`url(#${id})`} />
      <circle cx={x} cy={y} r={r} fill={light.sun} />
      {draw(light)}
    </svg>
  );
}

/** A card of the example. Apart from the other demos: the home page has none. */
export function Place({
  name = 'Cabin above the lake',
  price = '$180',
  height = 150,
  marks,
  ...load
}: DemoProps & { name?: string; price?: string }) {
  return (
    <LoadingRegion
      aria-label={name}
      {...region(load)}
      placeholder={
        <div className="grid gap-3">
          <SkeletonBlock {...marks} style={{ height }} />
          {/* Each line in the box of the text it stands for: 20 px. */}
          <div className="grid">
            <div className="flex h-5 items-center">
              <SkeletonLine {...marks} style={{ width: '72%' }} />
            </div>
            <div className="flex h-5 items-center">
              <SkeletonLine {...marks} style={{ width: '44%' }} />
            </div>
          </div>
        </div>
      }
    >
      <div>
        <Scene name={name} height={height} />
        <p className="mt-3 text-sm font-medium">{name}</p>
        <p className="text-sm text-muted-foreground">
          Two nights, from {price}
        </p>
      </div>
    </LoadingRegion>
  );
}
