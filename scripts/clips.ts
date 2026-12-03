// Records the launch clips: the shadcn dashboard (examples/dashboard) loading
// and handing over, and its assistant page answering with streamed replies
// and tool results, in the light and dark themes, as MP4 (X, LinkedIn,
// creators) and GIF (READMEs, dev.to), plus a close-up of the dashboard's
// assistant card. Rerun it whenever the components change.
//
//   bun run build            # builds examples/dashboard
//   bun run scripts/clips.ts # needs ffmpeg on the PATH
//
// The files go to .artifacts/clips/, which git ignores: never commit them.
// The one exception is readme-<theme>.gif (under 1 MB), which replaces
// .github/assets/hero-<theme>.gif when the README's demo should change.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { type Browser, chromium, type Page } from '@playwright/test';

const root = resolve(import.meta.dir, '..');
const out = join(root, '.artifacts/clips');
const port = 4364;
const url = `http://127.0.0.1:${port}/`;
const width = 1280;

/** Waits until every block on the dashboard has handed over. */
async function settled(page: Page) {
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('dotquilt-region, dotquilt-text-loader')]
        .length > 0 &&
      [
        ...document.querySelectorAll('dotquilt-region, dotquilt-text-loader'),
      ].every(
        (element) => element.getAttribute('data-presentation') === 'ready',
      ),
    undefined,
    { timeout: 15_000 },
  );
}

const pause = (page: Page, ms: number) => page.waitForTimeout(ms);

interface Recorded {
  video: string;
  /** Where the assistant card sits, in video pixels. */
  chat: { x: number; y: number; width: number; height: number };
}

/** One take: the first load, then two reloads, each held for a moment. */
async function record(
  browser: Browser,
  theme: 'light' | 'dark',
  viewport: { width: number; height: number },
): Promise<Recorded> {
  const dir = join(out, `raw-${theme}`);
  rmSync(dir, { recursive: true, force: true });
  const context = await browser.newContext({
    viewport,
    colorScheme: theme,
    reducedMotion: 'no-preference',
    recordVideo: { dir, size: viewport },
  });
  const page = await context.newPage();
  await page.goto(url);
  await settled(page);
  await pause(page, 1500);
  for (let take = 0; take < 2; take++) {
    await page.getByRole('button', { name: 'Reload' }).click();
    // Off the button, so it isn't left hovered: the README GIF loops from
    // before one click to before the next, and both ends must match.
    await page.mouse.move(0, 0);
    await pause(page, 300);
    await settled(page);
    await pause(page, 1500);
  }
  const chat = await page
    .locator('[data-slot="card"]', { hasText: 'Ask about this page' })
    .boundingBox();
  await context.close();
  const [file] = readdirSync(dir).filter((name) => name.endsWith('.webm'));
  if (!file) throw new Error(`No video recorded for ${theme}`);
  const video = join(out, `dashboard-${theme}.webm`);
  renameSync(join(dir, file), video);
  rmSync(dir, { recursive: true, force: true });
  if (!chat) throw new Error('Assistant card not found');
  const even = (n: number) => Math.round(n / 2) * 2;
  return {
    video,
    chat: {
      x: even(chat.x),
      y: even(chat.y),
      width: even(chat.width),
      height: even(chat.height),
    },
  };
}

/**
 * The assistant page: each suggestion in turn, so the take shows the typing
 * dots unrolling into a streamed reply, then a chart and a table that hold
 * their shape until the "tool" returns.
 */
async function recordAssistant(
  browser: Browser,
  theme: 'light' | 'dark',
): Promise<string> {
  const dir = join(out, `raw-assistant-${theme}`);
  rmSync(dir, { recursive: true, force: true });
  const viewport = { width: 820, height: 940 };
  const context = await browser.newContext({
    viewport,
    colorScheme: theme,
    reducedMotion: 'no-preference',
    recordVideo: { dir, size: viewport },
  });
  const page = await context.newPage();
  await page.goto(`${url}chat`);
  await pause(page, 800);
  for (const prompt of [
    'How did revenue do this month?',
    'Chart revenue for the last ten months',
    'Which invoices still need attention?',
  ]) {
    const button = page.getByRole('button', { name: prompt });
    await button.click();
    // Done when the suggestions come back and every block has handed over.
    await page.waitForFunction(
      (name) => {
        const buttons = [...document.querySelectorAll('button')];
        const again = buttons.find((b) => b.textContent === name);
        return (
          again &&
          !(again as HTMLButtonElement).disabled &&
          [...document.querySelectorAll('dotquilt-region')].every(
            (region) => region.getAttribute('data-presentation') === 'ready',
          )
        );
      },
      prompt,
      { timeout: 15_000 },
    );
    await pause(page, 1200);
  }
  await pause(page, 800);
  await context.close();
  const [file] = readdirSync(dir).filter((name) => name.endsWith('.webm'));
  if (!file) throw new Error(`No video recorded for the assistant, ${theme}`);
  const video = join(out, `assistant-${theme}.webm`);
  renameSync(join(dir, file), video);
  rmSync(dir, { recursive: true, force: true });
  return video;
}

function ffmpeg(...args: string[]) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args]);
}

/** How tall the loaded dashboard is, so a take shows all of it. */
async function pageHeight(browser: Browser): Promise<number> {
  const page = await browser.newPage({ viewport: { width, height: 800 } });
  await page.goto(url);
  await settled(page);
  const height = await page.evaluate(
    () => document.documentElement.scrollHeight,
  );
  await page.close();
  return Math.ceil(height / 2) * 2;
}

/** MP4 for social posts and email, and a GIF for READMEs. */
function encode(input: string, name: string, filter = '') {
  const crop = filter ? `${filter},` : '';
  ffmpeg(
    '-i',
    input,
    '-vf',
    `${crop}scale='min(1920,iw)':-2:flags=lanczos`,
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-crf',
    '18',
    '-preset',
    'slow',
    '-movflags',
    '+faststart',
    '-an',
    join(out, `${name}.mp4`),
  );
  const palette = join(out, `${name}-palette.png`);
  ffmpeg(
    '-i',
    input,
    '-vf',
    `${crop}fps=15,scale='min(800,iw)':-1:flags=lanczos,palettegen=stats_mode=diff`,
    palette,
  );
  ffmpeg(
    '-i',
    input,
    '-i',
    palette,
    '-lavfi',
    `${crop}fps=15,scale='min(800,iw)':-1:flags=lanczos[v];[v][1:v]paletteuse=dither=sierra2_4a`,
    join(out, `${name}.gif`),
  );
  rmSync(palette);
}

/**
 * The README's demo GIF: one reload cycle, cut from just before Reload to
 * just before the next one, so it loops without a jump. It's small enough
 * to commit: copy it over .github/assets/hero-<theme>.gif.
 */
function readmeGif(input: string, theme: 'light' | 'dark') {
  // After the first load, the two reloads are the take's only big changes.
  const { stderr } = spawnSync(
    'ffmpeg',
    ['-i', input, '-vf', "select='gt(scene,0.02)',showinfo", '-f', 'null', '-'],
    { encoding: 'utf8' },
  );
  const [first, second] = [...stderr.matchAll(/pts_time:([\d.]+)/g)]
    .map((match) => Number(match[1]))
    .filter((time) => time > 2);
  if (first === undefined || second === undefined)
    throw new Error(`Couldn't find the two reloads in the ${theme} take`);
  const cut = ['-ss', `${first - 0.3}`, '-to', `${second - 0.1}`, '-i', input];
  const frames = 'fps=15,scale=720:-1:flags=lanczos';
  const palette = join(out, `readme-${theme}-palette.png`);
  ffmpeg(
    ...cut,
    '-vf',
    `${frames},palettegen=max_colors=64:stats_mode=diff`,
    palette,
  );
  ffmpeg(
    ...cut,
    '-i',
    palette,
    '-lavfi',
    `${frames}[v];[v][1:v]paletteuse=dither=none:diff_mode=rectangle`,
    '-loop',
    '0',
    join(out, `readme-${theme}.gif`),
  );
  rmSync(palette);
}

async function main() {
  mkdirSync(out, { recursive: true });
  const server = spawn('bun', ['run', '--cwd', 'examples/dashboard', 'start'], {
    cwd: root,
    stdio: 'ignore',
  });
  try {
    for (let i = 0; ; i++) {
      try {
        if ((await fetch(url)).ok) break;
      } catch {}
      if (i > 60) throw new Error(`The dashboard didn't start on ${url}`);
      await new Promise((r) => setTimeout(r, 500));
    }
    const browser = await chromium.launch();
    try {
      const viewport = { width, height: await pageHeight(browser) };
      for (const theme of ['light', 'dark'] as const) {
        const { video, chat } = await record(browser, theme, viewport);
        encode(video, `dashboard-${theme}`);
        readmeGif(video, theme);
        encode(
          video,
          `chat-${theme}`,
          `crop=${chat.width}:${chat.height}:${chat.x}:${chat.y}`,
        );
        rmSync(video);
        const assistant = await recordAssistant(browser, theme);
        encode(assistant, `assistant-${theme}`);
        rmSync(assistant);
      }
    } finally {
      await browser.close();
    }
  } finally {
    server.kill();
  }
  for (const file of readdirSync(out).sort())
    console.log(
      `${file.padEnd(24)} ${(statSync(join(out, file)).size / 1e6).toFixed(2)} MB`,
    );
}

await main();
