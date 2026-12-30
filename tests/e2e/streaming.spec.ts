import { expect, test } from '@playwright/test';

// A streamed reply is ready with its first words. The dots unroll into them,
// and the bubble follows the text that keeps coming.
test('the bubble grows with a reply that streams in', async ({ page }) => {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const seen = await page.evaluate(async () => {
    const region = document.createElement('dotquilt-region');
    region.setAttribute('state', 'pending');
    region.setAttribute('aria-label', 'Reply');
    region.style.width = '320px';
    const bubble = 'width:fit-content;padding:10px 14px;background:#ddd';
    region.innerHTML = `<div slot="placeholder"><div style="${bubble}"><dotquilt-typing-dots></dotquilt-typing-dots></div></div>`;
    document.body.append(region);
    const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
    await wait(300);
    region.insertAdjacentHTML(
      'beforeend',
      `<p id="reply" style="margin:0;${bubble}">Revenue</p>`,
    );
    const reply = document.querySelector('#reply') as HTMLElement;
    let ended = false;
    region.addEventListener('dotquilt-handoff-end', () => {
      ended = true;
    });
    region.setAttribute('state', 'ready');
    const text = reply.firstChild as Text;
    for (const word of 'reached $48,120 this month, up 12% from the last one'.split(
      ' ',
    )) {
      await wait(30);
      text.data += ` ${word}`;
    }
    await wait(120);
    const during = {
      ended,
      width: reply.offsetWidth,
      height: region.offsetHeight,
    };
    await new Promise<void>((done) => {
      if (ended) done();
      region.addEventListener('dotquilt-handoff-end', () => done());
    });
    await wait(50);
    const after = { width: reply.offsetWidth, height: region.offsetHeight };
    region.remove();
    return { during, after };
  });
  // Still handing over, and already at the size of the text.
  expect(seen.during).toEqual({ ended: false, ...seen.after });
});

test('a loader below the fold still moves when someone scrolls to it', async ({
  page,
}) => {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  await page.evaluate(() => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<div style="height:3000px"></div><dotquilt-region id="below" state="pending" aria-label="Below"><dotquilt-skeleton-block slot="placeholder" style="height:80px"></dotquilt-skeleton-block></dotquilt-region>',
    );
  });
  await page.waitForTimeout(4300);
  await page.locator('#below').evaluate((element) => element.scrollIntoView());
  await expect(page.locator('#below dotquilt-skeleton-block')).toHaveAttribute(
    'data-moving',
    '',
  );
});
