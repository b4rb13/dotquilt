import type { Dot, GlyphCell } from '../animations.js';
import { clamp } from './math.js';

// Project-owned 5x7 prototype bitmap data, extended with authored lowercase/punctuation.
// Rows are packed base32; all printable Basic Latin code points come first.
const rows =
  '00000004444404aaa0000avaava04fke5u4pq448m6cik8lid4480000248884284222480level0044v4400000448000v0000000066122488gehjlphe4c4444eeh1248vu11e11u26aiv22vggu11uegguhhev124888ehhehheehhf11e04404400440448248g84200v0v008421248eh12404ehnlngfehhvhhhuhhuhhufgggggfuhhhhhuvgguggvvggugggfggnhhfhhhvhhhv44444v7222iichikokihggggggvhrllhhhhpljhhhehhhhheuhhugggehhhliduhhukihfgge11uv444444hhhhhhehhhhha4hhhllrhhha4ahhhha4444v1248gve88888eg884221e22222e4ah0000000000v842000000e1fhfggmphhu00fgggf11djhhf00ehvgf698s8880fhhf1eggmphhh40c444e20622icggikokic44444e00qllll00mphhh00ehhhe00uhugg00fhf1100noggg00fge1u88s889600hhhjd00hhha400hhlla00ha4ah00hhf1e00v248v344o4434444444o44344o009m00078u8u87698s88vhav4v44hav4v44v2v2c42ciic000000v000000v000448000000000000000000tllllln0004e408444444iisggggllvgggg3cgeggf4ahhhhegu22211hhhaa4444aahhhehhf11100004484480000pq448m6mougggg4ahhllaeggf2484el44444444le4048v840042v2400f359g00g953f0044eevvvvee44004aahhvvhhaa40044veah044rhah00evve000ehhe000eeee000vhhv004eve400012k80040v040000400000eee00000000l44v440v08l28l2248420v842480vc24e000e262e008coco9ee99e8s8e1v4vgehhvlvaa2f2eiieuhvhugghpvlvjhv0v4444aellgevci272724uhuhu4ehmkmhe';
/**
 * What `Intl.NumberFormat` writes beyond Basic Latin: currency signs, degrees,
 * the minus sign, a range's dash, the Swiss apostrophe and no-break spaces;
 * the shekel sign, and the digits and separators Arabic and Persian write.
 * Then what people put beside a figure: trends, ratings, ticks, maths and more
 * currencies, which never scramble. Their bitmaps follow in this order.
 */
const beyond =
  '€£¥￥₹°−–’\u00a0\u202f₪٠١٢٣٤٥٦٧٨٩٫٬٪۴۵۶' +
  '↑↓←→↗↘▲▼△▽★☆●○■□◆✓÷·•…±≈≤≥²³₺₽₴₩₫₱₦₸₾֏₿©';
/**
 * Alphabets drawn from the reader's own fonts: Greek, Cyrillic, Armenian,
 * Hebrew and Georgian. Their letters stand upright and apart, so each one
 * still reads on seven rows. Each entry: the first and last code point, then
 * the first of its letters to scramble through and how many there are.
 */
const alphabets = [
  [0x386, 0x3ce, 0x391, 17],
  [0x402, 0x4ff, 0x410, 32],
  [0x531, 0x587, 0x531, 38],
  [0x5d0, 0x5ea, 0x5d0, 27],
  [0x10d0, 0x10f0, 0x10d0, 33],
] as const;
export const alphabetOf = (character: string) =>
  alphabets.find(
    ([first, last]) =>
      character >= String.fromCharCode(first) &&
      character <= String.fromCharCode(last),
  );
const drawable = /* @__PURE__ */ new RegExp(
  `^[ -~${beyond}۰-۹\u200e\u200f\u061c]$`,
);
/** Characters no accent makes, and below each the one it is drawn as. */
const alike = 'łŁøØđĐðÐþÞħĦıßæÆœŒ“”„‘‚«»—¿▴▾✔✕✗×µəʻ׳״฿';
const drawn = `lLoOdDdDpPhHiBaAoO"""''<>–?▲▼✓XXxue''"B`;
/**
 * The character whose bitmap stands for this one: an accented letter waits as
 * the letter under its accent.
 */
const base = (character: string): string =>
  character <= '~'
    ? character
    : (drawn[alike.indexOf(character)] ??
      character.normalize('NFD')[0] ??
      character);
const known = (character: string): boolean => {
  const plain = base(character);
  return drawable.test(plain) || !!alphabetOf(plain);
};
/**
 * Chinese, Japanese and Korean need far finer marks than these, and scripts
 * such as Arabic join their letters. Each such character or word waits as a
 * small block, and so does an emoji.
 */
export const isBlock = (character: string): boolean => !known(character);
/** Whether a block holds this one character, not the word it belongs to. */
export const standsAlone = (character: string): boolean =>
  /[\u3005\u3040-\u30ff\u3400-\u9fff\uac00-\ud7a3]/.test(character);
/**
 * A square pitch for a character's marks, and how many columns of them it has.
 * It follows the line's height, so a narrow comma or 1 keeps the size of the
 * characters around it. A block fills its place, and leaves about a mark
 * before the next.
 */
export function matrixOf({ bounds, character }: GlyphCell): {
  readonly pitch: number;
  readonly columns: number;
} {
  const tall = bounds.height / 7;
  const pitch = Math.min(tall, Math.max(bounds.width / 5, 0.75 * tall));
  return {
    pitch,
    columns: isBlock(character)
      ? Math.max(1, Math.floor(bounds.width / pitch - 0.5))
      : 5,
  };
}
/** Marks that only set the direction of the text around them. */
export const isDirectionMark = (character: string): boolean =>
  /[\u200e\u200f\u061c]/.test(character);

const sampled = new Map<string, number[]>();
let canvas: HTMLCanvasElement | undefined;
/**
 * A letter's seven rows, read off a small canvas: its ink is stretched over
 * the matrix, and a mark is set where it covers enough of the square.
 */
function sample(letter: string): number[] {
  const known = sampled.get(letter);
  if (known) return known;
  const unit = 8,
    found: number[] = [];
  canvas ??= document.createElement('canvas');
  // Setting its size clears it.
  canvas.width = 5 * unit;
  canvas.height = 7 * unit;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context) {
    context.font = '500 100px sans-serif';
    const capital = context.measureText('H').actualBoundingBoxAscent;
    const ink = context.measureText(letter);
    const left = ink.actualBoundingBoxLeft,
      up = ink.actualBoundingBoxAscent,
      width = left + ink.actualBoundingBoxRight,
      height = up + ink.actualBoundingBoxDescent;
    const columns = clamp(Math.round((width / capital) * 7), 1, 5),
      top = clamp(Math.round(7 - (7 * up) / capital), 0, 2);
    context.setTransform(
      (columns * unit) / width,
      0,
      0,
      ((7 - top) * unit) / height,
      ((5 - columns) >> 1) * unit,
      top * unit,
    );
    context.fillText(letter, left, up);
    const { data } = context.getImageData(0, 0, 5 * unit, 7 * unit);
    const cover = new Array<number>(35).fill(0);
    for (let i = 0; i < 35 * unit * unit; i++) {
      const x = i % (5 * unit),
        y = (i - x) / (5 * unit);
      const cell = Math.floor(y / unit) * 5 + Math.floor(x / unit);
      cover[cell] = (cover[cell] ?? 0) + (data[i * 4 + 3] ?? 0);
    }
    for (let y = 0; y < 7; y++)
      found.push(
        cover
          .slice(y * 5, y * 5 + 5)
          .reduce(
            (row, ink) => row * 2 + Number(ink > 255 * unit * unit * 0.35),
            0,
          ),
      );
  }
  sampled.set(letter, found);
  return found;
}

/** A glyph mark's radius as a share of the matrix pitch. */
export const glyphMark = 0.36;
/**
 * Whether a text that waits also shows the marks its letters leave out, as a
 * display with its lights off. On a long text that is a grey field behind the
 * words, and more than twice the marks.
 */
export const showsUnset = (cells: readonly GlyphCell[]): boolean =>
  cells.length <= 24;

export function glyph(
  cell: GlyphCell,
  character: string,
  emit: (dot: Dot) => void,
  alpha = 1,
  lift = 0,
  scale = 1,
  matrix = false,
): void {
  const whole = isBlock(character);
  if (isDirectionMark(character)) return;
  character = base(character);
  // Persian writes most digits as Arabic does.
  const other = beyond.indexOf(
    /[۰-۳۷-۹]/.test(character)
      ? String.fromCharCode(character.charCodeAt(0) - 0x90)
      : character,
  );
  const index = other < 0 ? character.charCodeAt(0) - 32 : 95 + other;
  const letter = alphabetOf(character) && sample(character);
  const b = cell.bounds;
  // Centred in the character's box, with marks about 70% of the pitch across:
  // distinct LED-like marks that never run into each other.
  const { pitch, columns } = matrixOf({ bounds: b, character });
  const left = b.x + (b.width - columns * pitch) / 2,
    top = b.y + (b.height - 7 * pitch) / 2;
  for (let y = 0; y < 7; y++)
    for (let x = 0; x < columns; x++) {
      const on =
        whole ||
        !!(
          (letter
            ? (letter[y] ?? 0)
            : Number.parseInt(rows[index * 7 + y] ?? '0', 32)) &
          (16 >> x)
        );
      if (on || matrix)
        emit({
          x: left + (x + 0.5) * pitch,
          y: top + (y + 0.5) * pitch + lift,
          size: clamp(pitch * glyphMark, 0.45, 3) * scale,
          opacity: (whole ? 0.4 : on ? 0.8 : 0.06) * alpha,
          tone: 'base',
        });
    }
}
