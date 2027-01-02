import { expect, test } from '@playwright/test';

// A board is a list in each column. Its cards pair column by column, so a
// longer column gets whole new cards and a shorter one loses some.

const card = 'border:1px solid #cbd2dc;border-radius:10px;padding:12px';
const waiting = `<div style="${card}"><dotquilt-skeleton-text lines="2"></dotquilt-skeleton-text></div>`;
const task = (title: string) =>
  `<div class="task" style="${card}"><b>${title}</b><br>Ada</div>`;
const board = (columns: string[], frame: string) =>
  `<div style="display:grid;grid-template-columns:repeat(3,200px);gap:12px;align-items:start">${columns
    .map(
      (cards) =>
        `<div class="column" style="display:grid;gap:12px;${frame}">${cards}</div>`,
    )
    .join('')}</div>`;

for (const [name, frame] of [
  ['plain', ''],
  ['tinted', 'background:#eef1f5;border-radius:12px;padding:10px'],
] as const)
  test(`cards of a ${name} board pair column by column`, async ({ page }) => {
    await page.goto('/?component=region');
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
    await page.evaluate(
      ([placeholder, content]) => {
        const stage = document.getElementById('stage') as HTMLElement;
        stage.style.width = '640px';
        stage.innerHTML = `<dotquilt-region state="pending" aria-label="Board"><div slot="placeholder" style="height:auto">${placeholder}</div><div>${content}</div></dotquilt-region>`;
      },
      [
        board([waiting.repeat(2), waiting.repeat(2), waiting.repeat(2)], frame),
        board(
          [
            task('Fix login') + task('New logo') + task('Ship 2.1'),
            task('Tidy the docs'),
            '<p>No tasks</p>',
          ],
          frame,
        ),
      ] as const,
    );
    await page.waitForTimeout(300);
    const seen = await page.evaluate(async () => {
      const region = document.querySelector(
        'dotquilt-region',
      ) as HTMLElement & {
        update(options: object): void;
      };
      const waiting = [
        ...region.querySelectorAll<HTMLElement>('[slot] .column > div'),
      ];
      region.update({ state: 'ready', timing: { duration: 1200 } });
      const lowest = waiting.map(() => 1);
      let fresh: { left: number; top: number; border: string }[] = [];
      const until = performance.now() + 700;
      while (performance.now() < until) {
        await new Promise(requestAnimationFrame);
        waiting.forEach((item, i) => {
          const { opacity } = getComputedStyle(item);
          lowest[i] = Math.min(lowest[i] ?? 1, Number(opacity));
        });
        const cards = region.shadowRoot?.querySelectorAll(
          '[data-dotquilt-unfold] > span > span',
        );
        fresh = [...(cards ?? [])].map((element) => {
          const { left, top } = element.getBoundingClientRect();
          return {
            left,
            top,
            border: getComputedStyle(element).borderTopWidth,
          };
        });
      }
      const third = [...region.querySelectorAll('.task')][2];
      const place = third?.getBoundingClientRect();
      return { lowest, fresh, third: place && [place.left, place.top] };
    });
    // The third task comes in a card of its own, where the real one is.
    expect(seen.fresh).toHaveLength(1);
    expect(seen.fresh[0]?.border).toBe('1px');
    expect(seen.fresh[0]?.left).toBeCloseTo(seen.third?.[0] ?? 0, 0);
    expect(seen.fresh[0]?.top).toBeCloseTo(seen.third?.[1] ?? 0, 0);
    // The cards nothing came for fade; the others stay as they turn.
    const gone = seen.lowest.map((opacity) => opacity < 0.05);
    expect(gone).toEqual([false, false, false, true, true, true]);
    await expect(page.getByText('Ship 2.1')).toBeVisible();
  });
