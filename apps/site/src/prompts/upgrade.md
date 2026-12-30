# Upgrade Dotquilt in this project

You are upgrading Dotquilt, a set of loading placeholders (`dotquilt`, `@dotquilt/react`, `@dotquilt/vue`, `@dotquilt/svelte`, `@dotquilt/angular`), to its latest version. No release so far has removed or renamed an option, so most projects need no code changes. Your work is to find the few things that do need attention, change only those, and check the result.

**Change no files until the user has agreed to your plan at the end of step 2.**

## Step 1: Find where the project stands

1. **Versions.** Read the installed version of each Dotquilt package from the lockfile, and the latest from the registry (`npm view dotquilt version`). In a monorepo, check every workspace. `npm ls dotquilt` (or the package manager's own) must show one version of `dotquilt`: two is a bug this upgrade should fix.
2. **What changed.** Read https://dotquilt.dev/docs/upgrading.md for what to do between versions, and https://dotquilt.dev/docs/changelog.md for every change. Fetch the exact text (for example with `curl`); don't work from memory. Read only the versions after the installed one.
3. **What this project uses.** Search for imports of `dotquilt` and `@dotquilt/`, `<dotquilt-` elements, `--dotquilt-` properties and `dotquilt-` events. Then look for the places an upgrade can touch:
   - copies of Dotquilt's stylesheets in a public folder (`region.css`, `skeleton.css`, `skeleton-text.css` and the like), used with `mode: 'external'`;
   - Content Security Policy hashes computed from `dotquilt/server`;
   - a CDN address or import map with a version in it;
   - components copied from Dotquilt's shadcn registry (`npx shadcn add @dotquilt/…`);
   - CSS, tests or snapshots that read inside Dotquilt's elements: `::part`, `data-dotquilt-` attributes, shadow roots, visual snapshots of loading states;
   - tests that fail on any console warning;
   - workarounds with a comment about Dotquilt, which a later version may have made unnecessary;
   - the framework's own version against the packages' peer dependencies.

## Step 2: Say what you will do, then wait

Reply with:

- the installed and the latest version of each package;
- a table: `what | file | needed or optional | why`, with needed changes first;
- anything new that would clearly improve a place this project already has, two or three at most, marked optional. Don't add them unless the user says yes.

If nothing but the version number has to change, say so in one line. **Stop here and wait for the answer.**

## Step 3: Upgrade

1. Update `dotquilt` and the framework package together, to the same version, with the project's package manager, so the lockfile changes with them.
2. Make the needed changes from your table. Copy external stylesheets again from the newly installed package, from the framework package's `styles/` folder if there is one. Recompute hashes.
3. Make the optional changes the user chose, one at a time.

Don't restyle, rename or refactor anything else.

## Step 4: Check, then report

1. Run the type check, linter, tests and build. If a visual snapshot changed, look at it: update it when only the loading state differs in a way the changelog describes, and say which.
2. Run the app and look at every kind of loader it uses: the placeholder, the handoff, an error, a refresh, dark mode and a narrow window.
3. The browser console shows no warning that starts with `Dotquilt`. Each one links to its fix.
4. Report: versions before and after, files changed, snapshots updated, anything you left alone, and how to go back (the previous versions).
