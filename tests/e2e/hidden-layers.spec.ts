import { expect, test } from '@playwright/test';

// shadcn/ui's buttons and badges have `transition-all`, which also keeps
// `visibility` for its duration, and Recharts shows its tooltip with an inline
// `visibility: visible`. The layer that is hidden hides them with the rest.

test('nothing in the hidden layer shows, whatever its own styles say', async ({
  page,
}) => {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const seen = await page.evaluate(async () => {
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML = `<dotquilt-region state="pending" aria-label="Event">
      <div slot="placeholder" style="height: auto"><span class="old" style="transition: all .3s">…</span></div>
      <p>Design meetup <button style="transition: all .3s">Join</button>
      <span class="tip" style="visibility: visible">Jun 30</span></p>
    </dotquilt-region>`;
    const region = stage.firstElementChild as HTMLElement & {
      update(options: object): void;
    };
    const find = (name: string) => region.querySelector(name) as Element;
    const shows = (name: string) =>
      find(name).checkVisibility({
        opacityProperty: true,
        visibilityProperty: true,
      });
    const wrong = new Set<string>();
    const watch = async (ms: number) => {
      const end = performance.now() + ms;
      while (performance.now() < end) {
        await new Promise((done) => requestAnimationFrame(done));
        const now = region.dataset.presentation;
        if (now === 'pending')
          for (const name of ['button', '.tip'])
            if (shows(name)) wrong.add(`${name} while loading`);
        if (now === 'ready' && shows('.old'))
          wrong.add('the placeholder after loading');
      }
    };
    await watch(500);
    const ended = new Promise((done) =>
      region.addEventListener('dotquilt-handoff-end', done, { once: true }),
    );
    region.update({ state: 'ready' });
    await ended;
    await watch(500);
    const after = ['button', '.tip'].map(shows);
    region.update({ state: 'pending', cycle: 2 });
    await watch(500);
    return { wrong: [...wrong], after, placeholder: shows('.old') };
  });
  expect(seen).toEqual({
    wrong: [],
    after: [true, true],
    placeholder: true,
  });
});
