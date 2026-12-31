/**
 * Drives a demo in a `DemoFrame`: `load` runs when the demo first comes into
 * view and again from its Replay button, which waits while a load runs.
 */
export function replayable(demo: HTMLElement, load: () => Promise<void>) {
  const button = demo.querySelector<HTMLButtonElement>('[data-replay]');
  const status = demo.querySelector<HTMLElement>('[data-status]');
  if (!button || !status) return;

  const show = (state: 'loading' | 'ready') => {
    demo.dataset.state = state;
    status.textContent = state === 'ready' ? 'Ready' : 'Loading';
    // Not `disabled`: that would drop the keyboard's place on the page.
    button.setAttribute('aria-disabled', String(state === 'loading'));
  };
  const run = async () => {
    show('loading');
    await load();
    show('ready');
  };

  button.addEventListener('click', () => {
    if (button.getAttribute('aria-disabled') !== 'true') void run();
  });
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      void run();
    },
    { threshold: 0.4 },
  );
  observer.observe(demo);
}
