import { expect, test } from '@playwright/test';

// A month: every day is there from the start, and only some wait for events.
// Each day must become itself, also after a blank day and when the events come
// on other days than the placeholder guessed.
for (const [name, build, real] of [
  ['the days that waited', 'grid', [4, 9, 10, 18]],
  ['other days', 'grid', [5, 9, 12, 18, 20]],
  ['other days of a table', 'table', [5, 9, 12, 18, 20]],
  ['other days, week by week', 'weeks', [5, 9, 12, 18, 20]],
] as const)
  test(`a calendar's days stay in place when events come on ${name}`, async ({
    page,
  }) => {
    await page.goto('/?component=region');
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
    const moved = await page.evaluate(
      async ({ build, real }) => {
        const stage = document.getElementById('stage') as HTMLElement;
        const style = document.createElement('style');
        style.textContent = `
        #stage { width: 700px }
        .month { margin: 0; padding: 0; list-style: none; height: auto !important; width: 700px }
        ol.month, .week { display: grid; grid-template-columns: repeat(7, 1fr) }
        tr.week { display: table-row }
        table.month { border-collapse: collapse; table-layout: fixed }
        .day { height: 64px; padding: 6px; border: 1px solid #ccc; min-width: 0; box-sizing: border-box; vertical-align: top }
        .month span { display: block; height: 20px; font-size: 12px }
        .month dotquilt-skeleton-block { height: 24px }
        .month b { display: block; height: 24px; background: #cde; font-size: 12px }`;
        document.head.append(style);
        const [tag, week, cell] = {
          grid: ['ol', '', 'li'],
          table: ['table', 'tr', 'td'],
          weeks: ['div', 'div', 'div'],
        }[build] as [string, string, string];
        const month = (events: readonly number[], event: string, slot = '') => {
          const days = Array.from(
            { length: 28 },
            (_, day) =>
              `<${cell} class="day"><span>${day || ''}</span>${events.includes(day) ? event : ''}</${cell}>`,
          );
          const weeks = [0, 7, 14, 21].map((start) =>
            days.slice(start, start + 7).join(''),
          );
          return `<${tag} class="month" ${slot}>${
            week
              ? weeks
                  .map((days) => `<${week} class="week">${days}</${week}>`)
                  .join('')
              : weeks.join('')
          }</${tag}>`;
        };
        stage.innerHTML = `<dotquilt-region state="pending" aria-label="February">${month(
          [4, 9, 10, 18],
          '<dotquilt-skeleton-block></dotquilt-skeleton-block>',
          'slot="placeholder"',
        )}${month(real, '<b>Review</b>')}</dotquilt-region>`;
        const region = stage.querySelector('dotquilt-region') as HTMLElement & {
          update(options: object): void;
        };
        const frame = () =>
          new Promise<number>((resolve) => requestAnimationFrame(resolve));
        for (let i = 0; i < 8; i++) await frame();
        const days = [
          ...region.querySelectorAll('[slot=placeholder] .day'),
        ] as HTMLElement[];
        const spots = days.map((day) => day.getBoundingClientRect());
        const ended = new Promise((resolve) =>
          region.addEventListener('dotquilt-handoff-end', resolve, {
            once: true,
          }),
        );
        let done = false;
        void ended.then(() => {
          done = true;
        });
        region.update({ state: 'ready', timing: { duration: 1200 } });
        const moved = new Set<number>();
        let frames = 0;
        while (!done) {
          await frame();
          for (const [i, day] of days.entries()) {
            const now = day.getBoundingClientRect(),
              was = spots[i] as DOMRect;
            if (now.width && Math.hypot(now.x - was.x, now.y - was.y) > 1)
              moved.add(i);
          }
          frames++;
        }
        return { moved: [...moved], frames };
      },
      { build, real },
    );
    expect(moved.frames).toBeGreaterThan(5);
    expect(moved.moved).toEqual([]);
  });

test("a working week's days stay in place when events come on other days", async ({
  page,
}) => {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const moved = await page.evaluate(async () => {
    const stage = document.getElementById('stage') as HTMLElement;
    const style = document.createElement('style');
    style.textContent = `
      #stage { width: 700px }
      .days { display: grid; grid-template-columns: repeat(5, 1fr); height: 160px !important }
      .day { border-left: 1px solid #ccc; padding: 4px; min-width: 0 }
      .day dotquilt-skeleton-block { height: 40px }
      .event { height: 40px; background: #cde }`;
    document.head.append(style);
    const week = (events: readonly string[], event: string, slot = '') =>
      `<div class="days" ${slot}>${['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
        .map(
          (day) =>
            `<div class="day"><b>${day}</b>${events.includes(day) ? event : ''}</div>`,
        )
        .join('')}</div>`;
    stage.innerHTML = `<dotquilt-region state="pending" aria-label="Week">${week(
      ['Mon', 'Tue', 'Wed', 'Fri'],
      '<dotquilt-skeleton-block></dotquilt-skeleton-block>',
      'slot="placeholder"',
    )}${week(['Mon', 'Tue', 'Thu', 'Fri'], '<div class="event">Review</div>')}</dotquilt-region>`;
    const region = stage.querySelector('dotquilt-region') as HTMLElement & {
      update(options: object): void;
    };
    const frame = () =>
      new Promise<number>((resolve) => requestAnimationFrame(resolve));
    for (let i = 0; i < 8; i++) await frame();
    const days = [...region.querySelectorAll('[slot=placeholder] .day')];
    const spots = days.map((day) => day.getBoundingClientRect().x);
    let done = false;
    region.addEventListener('dotquilt-handoff-end', () => {
      done = true;
    });
    region.update({ state: 'ready', timing: { duration: 1200 } });
    const moved = new Set<string>();
    let frames = 0;
    while (!done) {
      await frame();
      frames++;
      for (const [i, day] of days.entries()) {
        const { x, width } = day.getBoundingClientRect();
        if (width && Math.abs(x - (spots[i] as number)) > 1)
          moved.add(day.textContent ?? '');
      }
    }
    return { moved: [...moved], frames };
  });
  expect(moved.frames).toBeGreaterThan(5);
  expect(moved.moved).toEqual([]);
});
