import type { Category, Colour, Item, Status, StoredImage } from './types';
import { processSvg, toStored } from './images/process';

/**
 * Drawn for this app, so there is nothing to license. Each has a base colour, a
 * shadow tone and stitching. Kept deliberately plain and varied.
 */
interface Sample { id: string; name: string; category: Category; colour: Colour; status: Status; w: number; h: number; art: string }

const fold = (d: string, c: string, o = 0.35, w = 7) =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" opacity="${o}"/>`;
const stitch = (d: string, c: string, o = 0.7) =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="2.4" stroke-dasharray="7 5" stroke-linecap="round" opacity="${o}"/>`;
const shade = (id: string, a: string, b: string, x2 = 1, y2 = 0.4) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

const SAMPLES: Sample[] = [
  {
    id: 'sample-tee', name: 'White T-shirt', category: 'top', colour: 'white', status: 'owned', w: 640, h: 620,
    art: `<defs>${shade('a', '#fdfdfb', '#e9eae7')}</defs>
<path d="M232 34C262 62 378 62 408 34L470 56C500 68 520 84 536 108L626 236C632 246 630 256 621 262L540 312C531 317 522 315 516 307L488 268C484 380 486 480 494 582C494 592 488 597 478 598C372 610 268 610 162 598C152 597 146 592 146 582C154 480 156 380 152 268L124 307C118 315 109 317 100 312L19 262C10 256 8 246 14 236L104 108C120 84 140 68 170 56Z" fill="url(#a)"/>
<path d="M232 34C262 62 378 62 408 34L424 40C392 92 248 92 216 40Z" fill="#dfe1dd"/>
<path d="M240 37C270 60 370 60 400 37C380 48 260 48 240 37Z" fill="#c9ccc8"/>
${fold('M152 268C150 236 142 200 130 176', '#b9bdb9', 0.55, 5)}${fold('M488 268C490 236 498 200 510 176', '#b9bdb9', 0.55, 5)}
${fold('M196 300C210 380 206 470 190 560', '#c9ccc8', 0.5)}${fold('M430 250C410 330 420 420 446 520', '#c9ccc8', 0.45)}
${stitch('M160 582C268 594 372 594 480 582', '#b6bab6')}${stitch('M30 246L106 294', '#b6bab6')}${stitch('M610 246L534 294', '#b6bab6')}`,
  },
  {
    id: 'sample-knit', name: 'Mustard jumper', category: 'top', colour: 'yellow', status: 'owned', w: 680, h: 620,
    art: `<defs>${shade('a', '#dcae3c', '#c08f26')}<pattern id="r" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M4.5 0V9" stroke="#8f6614" stroke-width="2" opacity=".45"/></pattern><pattern id="k" width="14" height="10" patternUnits="userSpaceOnUse"><path d="M0 1L7 8L14 1" fill="none" stroke="#8f6614" stroke-width="1.6" opacity=".25"/></pattern></defs>
<path id="b" d="M250 40C290 58 390 58 430 40L496 66C528 80 546 102 556 134L662 500C666 514 660 524 648 528L584 546C572 549 562 543 558 532L494 330C492 410 494 480 500 556C500 580 490 590 470 592C384 602 296 602 210 592C190 590 180 580 180 556C186 480 188 410 186 330L122 532C118 543 108 549 96 546L32 528C20 524 14 514 18 500L124 134C134 102 152 80 184 66Z" fill="url(#a)"/>
<path d="M250 40C290 58 390 58 430 40L496 66C528 80 546 102 556 134L662 500C666 514 660 524 648 528L584 546C572 549 562 543 558 532L494 330C492 410 494 480 500 556C500 580 490 590 470 592C384 602 296 602 210 592C190 590 180 580 180 556C186 480 188 410 186 330L122 532C118 543 108 549 96 546L32 528C20 524 14 514 18 500L124 134C134 102 152 80 184 66Z" fill="url(#k)"/>
<path d="M181 536H499L500 556C500 580 490 590 470 592C384 602 296 602 210 592C190 590 180 580 180 556Z" fill="#b98a24"/><path d="M181 536H499L500 556C500 580 490 590 470 592C384 602 296 602 210 592C190 590 180 580 180 556Z" fill="url(#r)"/>
<path d="M29 462L142 494L122 532C118 543 108 549 96 546L32 528C20 524 14 514 18 500Z" fill="url(#r)"/><path d="M651 462L538 494L558 532C562 543 572 549 584 546L648 528C660 524 666 514 662 500Z" fill="url(#r)"/>
<path d="M250 40C290 58 390 58 430 40L446 47C410 104 270 104 234 47Z" fill="#b98a24"/><path d="M250 40C290 58 390 58 430 40L446 47C410 104 270 104 234 47Z" fill="url(#r)"/>
<path d="M256 42C292 58 388 58 424 42C396 52 284 52 256 42Z" fill="#7d5a14"/>
${fold('M186 330C186 280 176 230 162 196', '#7d5a14', 0.45, 6)}${fold('M494 330C494 280 504 230 518 196', '#7d5a14', 0.45, 6)}`,
  },
  {
    id: 'sample-jeans', name: 'Blue jeans', category: 'bottom', colour: 'blue', status: 'owned', w: 440, h: 820,
    art: `<defs>${shade('a', '#3f6795', '#28486f')}<radialGradient id="f"><stop offset="0" stop-color="#8fb0d2" stop-opacity=".55"/><stop offset="1" stop-color="#8fb0d2" stop-opacity="0"/></radialGradient></defs>
<path d="M84 22H356C364 22 369 27 370 35L388 190L420 772C421 784 415 791 404 792L282 798C271 798 265 792 264 781L226 300C224 286 216 286 214 300L176 781C175 792 169 798 158 798L36 792C25 791 19 784 20 772L52 190L70 35C71 27 76 22 84 22Z" fill="url(#a)"/>
<ellipse cx="122" cy="400" rx="46" ry="190" fill="url(#f)"/><ellipse cx="318" cy="400" rx="46" ry="190" fill="url(#f)"/>
<path d="M70 35C71 27 76 22 84 22H356C364 22 369 27 370 35L375 74H65Z" fill="#2c4f7a"/>
<path d="M98 22H342L336 36H104Z" fill="#1d3551"/>
${[108, 214, 320].map((x) => `<rect x="${x}" y="22" width="13" height="58" rx="3" fill="#36608f"/>`).join('')}
${stitch('M67 78H373', '#d9a05b', 0.95)}${stitch('M220 80C222 150 226 210 220 284', '#d9a05b', 0.95)}${stitch('M236 80C240 160 244 220 224 262', '#d9a05b', 0.8)}
${stitch('M66 90C70 140 100 164 146 166L152 82', '#d9a05b', 0.95)}${stitch('M374 90C370 140 340 164 294 166L288 82', '#d9a05b', 0.95)}
${stitch('M26 770L170 777', '#d9a05b', 0.9)}${stitch('M414 770L270 777', '#d9a05b', 0.9)}
<circle cx="220" cy="50" r="9" fill="#c58b4b"/><circle cx="220" cy="50" r="4" fill="#8a5a28"/>
${fold('M62 200C56 400 44 600 38 760', '#14283f', 0.35, 5)}${fold('M378 200C384 400 396 600 402 760', '#14283f', 0.35, 5)}`,
  },
  {
    id: 'sample-skirt', name: 'Charcoal pleated skirt', category: 'bottom', colour: 'black', status: 'owned', w: 600, h: 560,
    art: `<defs>${shade('a', '#3a3c40', '#232427')}</defs>
<path d="M190 24H410C418 24 422 28 423 36L430 80L576 500C580 512 575 519 564 521C390 546 210 546 36 521C25 519 20 512 24 500L170 80L177 36C178 28 182 24 190 24Z" fill="url(#a)"/>
${[0, 1, 2, 3, 4, 5, 6].map((i) => { const t = 196 + i * 34.6, b = 66 + i * 78; return `<path d="M${t} 80L${b} ${520 + Math.sin((i / 6) * Math.PI) * 18}L${b + 26} ${521 + Math.sin((i / 6) * Math.PI) * 18}Z" fill="#131416" opacity=".6"/><path d="M${t} 80L${b - 3} ${520 + Math.sin((i / 6) * Math.PI) * 18}" stroke="#60636a" stroke-width="2.5" opacity=".7"/>`; }).join('')}
<path d="M177 36C178 28 182 24 190 24H410C418 24 422 28 423 36L430 82H170Z" fill="#2c2e31"/>
${stitch('M174 74H426', '#787b82')}<path d="M204 24H396L390 36H210Z" fill="#0e0f10"/>`,
  },
  {
    id: 'sample-sneakers', name: 'White trainers', category: 'shoes', colour: 'white', status: 'owned', w: 620, h: 480,
    art: `<defs>${shade('a', '#fbfbf9', '#dfe1de', 0.6, 1)}</defs>${[
      { x: 20, y: 0 }, { x: 40, y: 220 },
    ].map(({ x, y }) => `<g transform="translate(${x} ${y})">
<path d="M22 176C16 206 20 226 36 232C190 246 380 246 512 234C536 231 542 212 536 188Z" fill="#c9ccc8"/>
<path d="M20 172L536 184C538 198 538 206 532 212C370 226 180 224 26 212C18 200 18 186 20 172Z" fill="#f1f2ef"/>
<path d="M36 40C62 22 104 24 128 38C150 52 170 58 194 48L236 26C262 60 316 96 372 112C440 126 520 128 534 172C536 184 532 190 520 190C360 200 190 198 34 188C22 186 18 178 20 164C28 122 22 82 36 40Z" fill="url(#a)"/>
<path d="M36 40C62 22 104 24 128 38C120 52 58 56 36 40Z" fill="#8f9593"/>
<path d="M24 142C60 132 84 100 82 48L46 44C34 70 30 110 24 142Z" fill="#5c7f74"/>
<path d="M392 118C420 140 424 166 414 194C460 194 500 192 522 190C536 186 536 172 530 162C508 128 446 126 392 118Z" fill="#e6e8e4"/>
${[0, 1, 2, 3, 4].map((i) => `<path d="M${222 + i * 30} ${70 + i * 15}L${252 + i * 31} ${38 + i * 17}" stroke="#fff" stroke-width="10" stroke-linecap="round"/><path d="M${222 + i * 30} ${75 + i * 15}L${252 + i * 31} ${43 + i * 17}" stroke="#aeb3b0" stroke-width="3" stroke-linecap="round"/>`).join('')}
${stitch('M150 184C170 140 196 104 214 84', '#a9aeab')}${stitch('M394 122C420 144 424 164 414 190', '#a9aeab')}</g>`).join('')}`,
  },
  {
    id: 'sample-boots', name: 'Brown boots', category: 'shoes', colour: 'brown', status: 'owned', w: 640, h: 500,
    art: `<defs>${shade('a', '#8a5a37', '#5b3620', 0.7, 1)}</defs>${[
      { x: 6, y: 6 }, { x: 236, y: 60 },
    ].map(({ x, y }) => `<g transform="translate(${x} ${y})">
<path d="M34 366H372C392 366 396 384 392 408H214L204 396H118V416H34C28 400 28 384 34 366Z" fill="#2a1b12"/>
<path d="M48 26C90 14 150 14 188 26C194 100 190 160 206 214C236 252 330 258 368 302C390 330 392 352 386 370C270 380 140 380 34 370C28 330 44 290 46 240C48 170 40 100 48 26Z" fill="url(#a)"/>
<path d="M48 26C90 14 150 14 188 26C150 40 86 40 48 26Z" fill="#331e12"/>
<path d="M92 34C86 90 92 140 110 176C130 150 140 90 140 36Z" fill="#33211a"/>
${stitch('M42 52C90 64 150 64 190 52', '#d3a26f', 0.8)}${stitch('M206 216C190 250 140 262 48 262', '#d3a26f', 0.8)}${stitch('M286 262C262 296 262 336 278 370', '#d3a26f', 0.7)}
<path d="M100 14C98 -2 128 -2 126 14V34H100Z" fill="#6d4429"/>
${fold('M214 226C230 236 238 250 236 268', '#2f1a0e', 0.4, 5)}</g>`).join('')}`,
  },
  {
    id: 'sample-jacket', name: 'Green overshirt', category: 'layer', colour: 'green', status: 'considering', w: 700, h: 720,
    art: `<defs>${shade('a', '#6b7f5d', '#4a5c40')}</defs>
<path d="M250 44L450 44L516 72C546 86 562 106 572 136L682 560C686 574 680 584 668 587L604 602C592 605 583 599 579 588L512 350L520 670C520 684 512 692 498 692H202C188 692 180 684 180 670L188 350L121 588C117 599 108 605 96 602L32 587C20 584 14 574 18 560L128 136C138 106 154 86 184 72Z" fill="url(#a)"/>
<path d="M262 40C300 56 400 56 438 40L420 92H280Z" fill="#33422c"/>
<path d="M250 44L268 30L350 112L292 160L228 62Z" fill="#7a8f6b"/><path d="M450 44L432 30L350 112L408 160L472 62Z" fill="#708561"/>
<path d="M338 112H364V692H338Z" fill="#5a6e4e"/>${stitch('M336 120V688', '#a9b89b')}${stitch('M366 120V688', '#a9b89b')}
${[170, 268, 366, 464, 562, 650].map((y) => `<circle cx="351" cy="${y}" r="8" fill="#2e3a28"/><circle cx="349" cy="${y - 2}" r="3" fill="#7f8f74"/>`).join('')}
${[214, 390].map((x) => `<path d="M${x} 246H${x + 98}V340L${x + 49} 362L${x} 340Z" fill="#566a4a"/><path d="M${x - 3} 236H${x + 101}V268L${x + 49} 284L${x - 3} 268Z" fill="#63775590"/>${stitch(`M${x + 5} 290V336L${x + 49} 355L${x + 93} 336V290`, '#a9b89b')}<circle cx="${x + 49}" cy="268" r="6" fill="#2e3a28"/>`).join('')}
${stitch('M26 548L112 572', '#a9b89b')}${stitch('M674 548L588 572', '#a9b89b')}${stitch('M190 672H330', '#a9b89b')}${stitch('M372 672H510', '#a9b89b')}
${fold('M188 350C188 300 178 250 164 214', '#26321f', 0.45, 6)}${fold('M512 350C512 300 522 250 536 214', '#26321f', 0.45, 6)}`,
  },
  {
    id: 'sample-bag', name: 'Rust tote bag', category: 'bag', colour: 'orange', status: 'considering', w: 480, h: 600,
    art: `<defs>${shade('a', '#c8683a', '#a54d25')}</defs>
<path d="M146 250C140 60 190 26 240 26C290 26 340 60 334 250" fill="none" stroke="#8c3f1c" stroke-width="20"/>
<path d="M44 214H436C446 214 451 219 452 229L468 548C469 564 460 574 444 575C308 584 172 584 36 575C20 574 11 564 12 548L28 229C29 219 34 214 44 214Z" fill="url(#a)"/>
<path d="M146 258C138 62 190 38 240 38C290 38 342 62 334 258" fill="none" stroke="#b95a2e" stroke-width="20"/>
<path d="M132 236H162V296H132ZM318 236H348V296H318Z" fill="#b0552b"/>
${stitch('M38 236H128M168 236H312M354 236H442', '#f1b48f')}${stitch('M136 242H158V290H136ZM322 242H344V290H322Z', '#f1b48f')}${stitch('M30 552C170 562 310 562 450 552', '#f1b48f')}
${fold('M90 300C96 380 86 460 72 520', '#6f2e12', 0.25, 9)}${fold('M390 320C380 400 394 470 410 520', '#6f2e12', 0.25, 9)}`,
  },
];

export async function buildSamples(): Promise<{ items: Item[]; images: StoredImage[] }> {
  const items: Item[] = [];
  const images: StoredImage[] = [];
  const base = Date.now() - 60_000;
  for (const [n, s] of SAMPLES.entries()) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${s.w * 1.5}" height="${s.h * 1.5}" viewBox="0 0 ${s.w} ${s.h}">${s.art}</svg>`;
    const original = await processSvg(svg);
    images.push(...(await toStored(s.id, { original })));
    items.push({
      id: s.id, name: s.name, category: s.category, colour: s.colour, status: s.status, variant: 'original',
      sizes: { original: original.size }, createdAt: base + n, sample: true,
    });
  }
  return { items, images };
}
