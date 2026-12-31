import type { PageServerLoad } from './$types';

// Stylesheets from this site's own files only: no inline ones, no nonce.
// SvelteKit itself writes two `style` attributes, in app.html and for its page
// announcer; Dotquilt writes none.
export const load: PageServerLoad = ({ setHeaders }) => {
  setHeaders({
    'content-security-policy':
      "style-src 'self'; style-src-attr 'unsafe-inline'",
  });
};
