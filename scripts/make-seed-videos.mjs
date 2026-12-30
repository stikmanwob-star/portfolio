/**
 * Generates the bundled sample lesson clips in server/seed-assets/videos/.
 * They are short, branded title cards (no audio) used only as seed lessons so
 * every demo video plays locally without depending on the internet.
 *
 * Usage:  node scripts/make-seed-videos.mjs        (requires ffmpeg on PATH)
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'server', 'seed-assets', 'videos');
fs.mkdirSync(outDir, { recursive: true });

const DURATION = 12;
const WIDTH = 640;
const HEIGHT = 360;
const FPS = 24;
const font = (name) => `C\\:/Windows/Fonts/${name}`;
const FONT_BOLD = font('segoeuib.ttf');
const FONT_REGULAR = font('segoeui.ttf');
const FONT_MONO = font('consolab.ttf');

const VIDEOS = [
  {
    file: 'v-frontend.mp4',
    tag: 'FRONTEND',
    line1: 'React va Zamonaviy',
    line2: 'Frontend',
    sub: 'Komponentlar, hooklar va real loyihalar bilan amaliyot',
    accent: 'D7FF3F', ink: '11110F', light: 'F7F5EF',
    colors: ['0a0a12', '1a2550', '4f6bff', '101018'],
    seed: 7, speed: 0.035,
  },
  {
    file: 'v-ai.mp4',
    tag: 'AI & BACKEND',
    line1: 'Python va AI',
    line2: 'Muhandisligi',
    sub: 'FastAPI, LLM va RAG bilan aqlli mahsulotlar qurish',
    accent: 'D7FF3F', ink: '11110F', light: 'F7F5EF',
    colors: ['06101a', '0d3550', '18a7b8', '06101a'],
    seed: 19, speed: 0.04,
  },
  {
    file: 'v-uiux.mp4',
    tag: 'DIZAYN',
    line1: 'UI/UX Dizayn',
    line2: 'Noldan mahsulotgacha',
    sub: 'Tadqiqot, prototip va qayta ishlatiladigan dizayn tizimi',
    accent: 'FFD7C2', ink: '1c0d08', light: 'FFF8F3',
    colors: ['160a12', '3d1638', 'ff6a3d', '160a12'],
    seed: 23, speed: 0.035,
  },
  {
    file: 'v-landing.mp4',
    tag: 'BEPUL DARS',
    line1: 'Birinchi landing',
    line2: '20 daqiqada',
    sub: 'HTML va CSS bilan tez, chiroyli va moslashuvchan sahifa',
    accent: 'D7FF3F', ink: '11110F', light: 'F7F5EF',
    colors: ['0b0f08', '1c2a0c', '7fa318', '0b0f08'],
    seed: 31, speed: 0.03,
  },
  {
    file: 'v-js.mp4',
    tag: 'BEPUL DARS',
    line1: 'JavaScript',
    line2: '7 muhim sir',
    sub: 'Massiv metodlari, destructuring va asinxron kod',
    accent: 'FFD43A', ink: '1a1204', light: 'FFF9EC',
    colors: ['120c05', '3e2a07', 'c98a1c', '120c05'],
    seed: 41, speed: 0.04,
  },
  {
    file: 'v-figma.mp4',
    tag: 'BEPUL DARS',
    line1: 'Figma Auto',
    line2: 'Layout asoslari',
    sub: 'Tugma, input va moslashuvchan komponentlar yasash',
    accent: 'D7FF3F', ink: '11110F', light: 'F7F5EF',
    colors: ['0e0a14', '241540', '7c4dff', '0e0a14'],
    seed: 53, speed: 0.035,
  },
];

function buildFilter(v) {
  const d = DURATION;
  const parts = [];

  // Eyebrow + right-side pill tag
  parts.push(
    `drawtext=fontfile='${FONT_MONO}':text='JAVOHIR ACADEMY  /  AMALIY DARS':fontsize=13:fontcolor=0x${v.accent}:x=40:y=48:alpha='min(1\\,t/0.6)'`,
  );
  parts.push(
    `drawtext=fontfile='${FONT_MONO}':text='${v.tag}':fontsize=12:fontcolor=0x${v.ink}:x=w-tw-50:y=46:box=1:boxcolor=0x${v.accent}:boxborderw=8`,
  );

  // Animated two-line title
  parts.push(
    `drawtext=fontfile='${FONT_BOLD}':text='${v.line1}':fontsize=42:fontcolor=0x${v.light}:x='40+16*max(0\\,1-t/0.8)':y=126:alpha='min(1\\,t/0.7)'`,
  );
  parts.push(
    `drawtext=fontfile='${FONT_BOLD}':text='${v.line2}':fontsize=42:fontcolor=0x${v.accent}:x='40+16*max(0\\,1.12-t/0.8)':y=176:alpha='min(1\\,(t-0.12)/0.7)'`,
  );
  parts.push(
    `drawtext=fontfile='${FONT_REGULAR}':text='${v.sub}':fontsize=17:fontcolor=0x${v.light}@0.74:x=40:y=244:alpha='min(1\\,(t-0.3)/0.8)'`,
  );

  // Segmented progress bar (28 ticks) + subtle footer label
  parts.push(`drawbox=x=40:y=306:w=560:h=3:color=0xFFFFFF@0.16:t=fill`);
  const ticks = 28;
  for (let i = 0; i < ticks; i++) {
    const start = ((i / ticks) * d).toFixed(3);
    parts.push(
      `drawbox=x=${40 + i * 20}:y=306:w=17:h=3:color=0x${v.accent}:t=fill:enable='gte(t,${start})'`,
    );
  }
  parts.push(
    `drawtext=fontfile='${FONT_MONO}':text='javohir.dev  /  onlayn kurslar':fontsize=11:fontcolor=0x${v.light}@0.5:x=40:y=322`,
  );

  return parts.join(',');
}

for (const v of VIDEOS) {
  const src = `gradients=s=${WIDTH}x${HEIGHT}:r=${FPS}:c0=0x${v.colors[0]}:c1=0x${v.colors[1]}:c2=0x${v.colors[2]}:c3=0x${v.colors[3]}:nb_colors=4:type=spiral:speed=${v.speed}:duration=${DURATION}:seed=${v.seed}`;
  const out = path.join(outDir, v.file);
  const args = [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'lavfi', '-i', src,
    '-vf', buildFilter(v),
    '-t', String(DURATION),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '25',
    '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-level', '4.0',
    '-g', '48', '-movflags', '+faststart', '-an',
    out,
  ];
  const res = spawnSync('ffmpeg', args, { stdio: 'inherit' });
  if (res.status !== 0) {
    console.error(`Failed to generate ${v.file}`);
    process.exit(1);
  }
  console.log(`${v.file}  ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
}
