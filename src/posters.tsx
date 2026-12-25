import type { ComponentChildren } from 'preact'
import { useLayoutEffect } from 'preact/hooks'

interface Poster {
  ground: string
  text: string
  art: ComponentChildren
}

const PAPER = '#fafaf6'
const INK = '#131c46'
const TOMATO = '#d13a22'
const COBALT = '#2546c0'
const MARIGOLD = '#f6b72b'
const GREEN = '#1c7348'
const PINK = '#f3a3b7'
const SKY = '#9cc9ea'
const NAVY = '#182a70'
const ROYAL = '#2f66d8'
const PERIWINKLE = '#8fa3f0'
const ICE = '#c6dcf6'

const repeat = <T,>(count: number, draw: (i: number) => T) => Array.from({ length: count }, (_, i) => draw(i))

const Tulip = ({ x, y, color }: { x: number; y: number; color: string }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M-5 60h10v260H-5z" fill={GREEN} />
    <path d="M0 230C-10 160-60 150-70 120c-6 70 20 110 70 130zM0 260c10-60 56-70 66-104 8 70-16 104-66 124z" fill={GREEN} />
    <path d="M-48-40 -22-8 0-52 22-8 48-40C62 40 40 76 0 76S-62 40-48-40z" fill={color} />
  </g>
)

const Pine = ({ x, y, size }: { x: number; y: number; size: number }) => (
  <path
    transform={`translate(${x} ${y}) scale(${size})`}
    d="M0-120 34-60H18L52-6H30L66 50H8v26H-8V50H-66L-30-6H-52L-18-60H-34z"
    fill={INK}
  />
)

const Leaf = ({ x, y, turn, color }: { x: number; y: number; turn: number; color: string }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <path d="M0-110C70-60 74 30 0 90-74 30-70-60 0-110z" fill={color} />
    <path d="M0-80V130M0-30l30-26M0-30l-30-26M0 14l38-32M0 14l-38-32M0 54l28-24M0 54l-28-24" stroke={INK} stroke-width="6" fill="none" />
  </g>
)

const CitrusHalf = ({ x, y, size, color }: { x: number; y: number; size: number; color: string }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    <circle r="100" fill={color} />
    <circle r="86" fill={PAPER} />
    {repeat(8, (i) => (
      <path key={i} transform={`rotate(${i * 45})`} d="M0-12 25-68C12-80-12-80-25-68z" fill={color} />
    ))}
  </g>
)

/** Index 0 is January. The month's name covers the left third, so the art sits on the right. */
export const POSTERS: Poster[] = [
  {
    ground: COBALT,
    text: PAPER,
    art: (
      <>
        <circle cx="820" cy="120" r="78" fill={PAPER} />
        <path d="M380 360C560 190 700 210 860 290s240 0 340-70v140z" fill={SKY} />
        <path d="M480 360c180-90 330-110 480-50s180 10 240-10v60z" fill={PAPER} />
        <Pine x={1010} y={246} size={1.25} />
        <Pine x={1100} y={276} size={0.85} />
        <Pine x={640} y={292} size={0.7} />
      </>
    ),
  },
  {
    ground: ICE,
    text: INK,
    art: (
      <>
        <path d="M790 350C620 240 590 160 620 96c34-72 134-66 170 14 36-80 136-86 170-14 30 64 0 144-170 254z" fill={TOMATO} />
        <path d="M990 330c-116-74-136-130-116-174 24-50 92-46 116 10 24-56 92-60 116-10 20 44 0 100-116 174z" fill={COBALT} style="mix-blend-mode:multiply" />
      </>
    ),
  },
  {
    ground: SKY,
    text: INK,
    art: (
      <>
        <path d="M560 262c0-40 58-56 84-26 30-46 108-26 106 26zM960 320c0-34 50-48 72-22 26-40 92-22 90 22z" fill={PAPER} />
        <path d="M900 24 1010 110 936 250 820 140z" fill={TOMATO} />
        <path d="M900 24 936 250 820 140z" fill={MARIGOLD} />
        <path d="M936 250c40 40-30 60-10 110" stroke={INK} stroke-width="5" fill="none" />
        <path d="m930 292 34-14-4 34zM930 292l-34 10 12-32z" fill={COBALT} />
      </>
    ),
  },
  {
    ground: PERIWINKLE,
    text: INK,
    art: (
      <>
        {repeat(16, (i) => (
          <path key={i} transform={`translate(${520 + ((i * 137) % 660)} ${10 + ((i * 83) % 330)})`} d="M0-18c10 16 12 22 0 28-12-6-10-12 0-28z" fill={PAPER} />
        ))}
        <path d="M856 60v220c0 50 62 50 62 6" stroke={INK} stroke-width="11" fill="none" stroke-linecap="round" />
        <path d="M640 222C650 90 750 44 856 44s206 46 216 178c-32-32-80-32-108 0-30-36-78-36-108 0-30-36-78-36-108 0-28-32-76-32-108 0z" fill={MARIGOLD} />
        <path d="M748 222c0-90 40-160 108-178 68 18 108 88 108 178-30-36-78-36-108 0-30-36-78-36-108 0z" fill={TOMATO} />
      </>
    ),
  },
  {
    ground: ROYAL,
    text: PAPER,
    art: (
      <>
        <Tulip x={650} y={150} color={PAPER} />
        <Tulip x={780} y={90} color={TOMATO} />
        <Tulip x={910} y={140} color={PINK} />
        <Tulip x={1030} y={80} color={MARIGOLD} />
        <Tulip x={1140} y={160} color={TOMATO} />
      </>
    ),
  },
  {
    ground: COBALT,
    text: PAPER,
    art: (
      <>
        <CitrusHalf x={690} y={250} size={1.15} color={MARIGOLD} />
        <CitrusHalf x={900} y={120} size={1.35} color={TOMATO} />
        <CitrusHalf x={1090} y={270} size={1.2} color="#ef8224" />
      </>
    ),
  },
  {
    ground: SKY,
    text: INK,
    art: (
      <>
        <circle cx="860" cy="200" r="140" fill={MARIGOLD} />
        {repeat(3, (row) => (
          <path
            key={row}
            transform={`translate(${row % 2 ? 420 : 460} ${232 + row * 44})`}
            d={`M-140 200C-80 130-60 60 0 20${'c30-40 60-40 90 0'.repeat(10)}V200z`}
            fill={[ROYAL, COBALT, NAVY][row]}
          />
        ))}
      </>
    ),
  },
  {
    ground: ROYAL,
    text: PAPER,
    art: (
      <g transform="rotate(-10 860 160)">
        <path d="M590 90h560c0 170-120 262-280 262S590 260 590 90z" fill={GREEN} />
        <path d="M616 90h508c-6 146-112 232-254 232S622 236 616 90z" fill={PAPER} />
        <path d="M642 90h456c-8 128-102 204-228 204S650 218 642 90z" fill={TOMATO} />
        {[[720, 130], [800, 170], [880, 128], [960, 172], [1030, 128], [830, 238], [920, 236]].map(([x, y]) => (
          <path key={x} transform={`translate(${x} ${y})`} d="M0-15c10 14 10 24 0 26-10-2-10-12 0-26z" fill={INK} />
        ))}
      </g>
    ),
  },
  {
    ground: ICE,
    text: INK,
    art: (
      <>
        <path d="M720 120c-60-40-140-6-140 86 0 80 56 138 100 138 18 0 26-8 40-8s22 8 40 8c44 0 100-58 100-138 0-92-80-126-140-86z" fill={TOMATO} />
        <path d="M720 122c-4-30 4-56 26-76" stroke={INK} stroke-width="12" fill="none" stroke-linecap="round" />
        <path d="M734 82c20-40 60-46 92-36-14 34-54 50-92 36z" fill={MARIGOLD} />
        <path d="M1010 60c-44 0-50 48-56 90-8 48-54 68-54 122 0 48 48 74 110 74s110-26 110-74c0-54-46-74-54-122-6-42-12-90-56-90z" fill={MARIGOLD} />
        <path d="M1010 62c0-20 6-34 18-46" stroke={INK} stroke-width="12" fill="none" stroke-linecap="round" />
        <circle cx="640" cy="220" r="14" fill={PAPER} />
        <circle cx="952" cy="268" r="13" fill={PAPER} />
      </>
    ),
  },
  {
    ground: NAVY,
    text: PAPER,
    art: (
      <>
        <circle cx="990" cy="130" r="100" fill={MARIGOLD} />
        <path d="M440 360c160-90 300-90 420-40s240 0 340-40v80z" fill={COBALT} />
        <g fill="#ef8224">
          <ellipse cx="700" cy="240" rx="62" ry="80" />
          <ellipse cx="820" cy="240" rx="62" ry="80" />
        </g>
        <ellipse cx="760" cy="240" rx="58" ry="86" fill={TOMATO} />
        <path d="M752 158c0-26-6-38-22-52l22-8c16 16 22 34 22 60z" fill={GREEN} />
        <path d="M1010 110c20-22 34-22 44-6 10-16 24-16 44 6-18-4-28 0-34 10-4-6-16-6-20 0-6-10-16-14-34-10z" fill={INK} />
      </>
    ),
  },
  {
    ground: PERIWINKLE,
    text: INK,
    art: (
      <>
        <Leaf x={660} y={190} turn={-28} color={TOMATO} />
        <Leaf x={850} y={150} turn={16} color="#ef8224" />
        <Leaf x={1000} y={230} turn={-12} color={GREEN} />
        <Leaf x={1130} y={120} turn={40} color={MARIGOLD} />
      </>
    ),
  },
  {
    ground: NAVY,
    text: PAPER,
    art: (
      <>
        <path d="M460-10C600 110 760 120 880 70s220-60 340 40" stroke={SKY} stroke-width="7" fill="none" />
        {([[560, 62, TOMATO], [680, 92, MARIGOLD], [800, 92, PINK], [920, 54, PAPER], [1040, 34, TOMATO], [1150, 62, MARIGOLD]] as const).map(
          ([x, y, color]) => (
            <g key={x} transform={`translate(${x} ${y})`}>
              <path d="M-13-6h26v26h-26z" fill={SKY} />
              <path d="M-17 20h34c22 38 8 82-17 104-25-22-39-66-17-104z" fill={color} />
            </g>
          ),
        )}
        <path d="M480 360c150-70 280-80 420-40s220 10 300-30v70z" fill={PAPER} />
      </>
    ),
  },
]

// iOS sets navigator.standalone in a Home Screen app. Without a manifest, display-mode says browser.
document.documentElement.classList.toggle('saved-app', 'standalone' in navigator && navigator.standalone === true)

/** The Home Screen app's strip above the page takes this colour. */
export function usePageGround(ground: string) {
  useLayoutEffect(() => document.documentElement.style.setProperty('--page-ground', ground), [ground])
}

export const PosterArt = ({ month }: { month: number }) => (
  <svg class="poster-art" viewBox="0 0 1200 360" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
    {POSTERS[month - 1].art}
  </svg>
)
