/** What the generator's page offers to try. */
export const samples = [
  {
    name: 'Product card',
    html: `<article class="max-w-sm overflow-hidden rounded-2xl border bg-card">
  <img src="lamp.jpg" alt="" class="aspect-video w-full object-cover">
  <div class="p-5">
    <div class="flex items-center justify-between gap-4">
      <h3 class="text-lg font-semibold">Linen table lamp</h3>
      <span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">In stock</span>
    </div>
    <p class="mt-2 text-sm text-muted-foreground">A warm light for a desk or a shelf, with a shade of washed linen and a turned oak base.</p>
    <div class="mt-5 flex items-center justify-between">
      <span class="text-xl font-semibold">$84.00</span>
      <button class="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Add to cart</button>
    </div>
  </div>
</article>`,
  },
  {
    name: 'Team list',
    html: `<ul class="max-w-md divide-y rounded-xl border bg-card">
  <li class="flex items-center gap-4 p-4">
    <span class="grid size-10 place-items-center rounded-full bg-sky-100 text-sm font-medium text-sky-800">AL</span>
    <div class="flex-1">
      <p class="text-sm font-medium">Ada Lovelace</p>
      <p class="text-sm text-muted-foreground">ada@example.com</p>
    </div>
    <span class="text-sm text-muted-foreground">Owner</span>
  </li>
  <li class="flex items-center gap-4 p-4">
    <span class="grid size-10 place-items-center rounded-full bg-amber-100 text-sm font-medium text-amber-800">GH</span>
    <div class="flex-1">
      <p class="text-sm font-medium">Grace Hopper</p>
      <p class="text-sm text-muted-foreground">grace@example.com</p>
    </div>
    <span class="text-sm text-muted-foreground">Editor</span>
  </li>
  <li class="flex items-center gap-4 p-4">
    <span class="grid size-10 place-items-center rounded-full bg-rose-100 text-sm font-medium text-rose-800">KJ</span>
    <div class="flex-1">
      <p class="text-sm font-medium">Katherine Johnson</p>
      <p class="text-sm text-muted-foreground">katherine@example.com</p>
    </div>
    <span class="text-sm text-muted-foreground">Viewer</span>
  </li>
</ul>`,
  },
  {
    name: 'Invoices',
    html: `<section class="rounded-xl border bg-card p-5">
  <h2 class="text-base font-semibold">Invoices</h2>
  <p class="mb-4 text-sm text-muted-foreground">Sent in December</p>
  <table class="w-full text-left text-sm">
    <thead class="text-muted-foreground">
      <tr><th class="py-2 font-medium">Customer</th><th class="font-medium">Status</th><th class="text-right font-medium">Amount</th></tr>
    </thead>
    <tbody class="divide-y">
      <tr><td class="py-3">Northwind</td><td><span class="rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800">Paid</span></td><td class="text-right">$420.00</td></tr>
      <tr><td class="py-3">Globex</td><td><span class="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">Due</span></td><td class="text-right">$1,150.00</td></tr>
      <tr><td class="py-3">Initech</td><td><span class="rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800">Paid</span></td><td class="text-right">$86.50</td></tr>
    </tbody>
  </table>
</section>`,
  },
  {
    name: 'Plain CSS',
    html: `<style>
  .post { max-width: 34rem; font: 16px/1.6 Georgia, serif; color: #222; }
  .post h2 { margin: 0 0 4px; font-size: 28px; line-height: 1.25; }
  .meta { display: flex; align-items: center; gap: 10px; margin-bottom: 20px; font: 14px/1.4 system-ui; color: #666; }
  .face { width: 32px; height: 32px; border-radius: 50%; background: #b9cfd6; }
</style>
<article class="post">
  <h2>How a lighthouse keeps time</h2>
  <div class="meta"><div class="face"></div> Mary Somerville, 4 min read</div>
  <p>Every light on the coast has its own rhythm. Sailors count the seconds between two flashes and look the number up in a small book that tells them where they are.</p>
  <p>The lamp never blinks. A lens of glass turns around it, floating on a bath of mercury, and sweeps the beam over the water.</p>
</article>`,
  },
] as const;
