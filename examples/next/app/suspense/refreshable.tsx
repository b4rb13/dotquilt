'use client';
import { SkeletonText, SuspenseRegion } from '@dotquilt/react';
import {
  Activity,
  Component,
  type ReactNode,
  use,
  useState,
  useTransition,
} from 'react';

function load(month: string) {
  return new Promise<string>((resolve, reject) => {
    if (month === 'April') setTimeout(reject, 600, new Error('No report'));
    else setTimeout(resolve, 600, `${month}: support replies are faster.`);
  });
}

function Notes({ notes }: { notes: Promise<string> }) {
  return <p>{use(notes)}</p>;
}

/** An error boundary inside the region: its alert replaces the placeholder. */
class NotesError extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p role="alert">We couldn’t load these notes.</p>
    ) : (
      this.props.children
    );
  }
}

/** The same region for data the browser asks for. */
export function Refreshable() {
  const [notes, setNotes] = useState<Promise<string>>();
  const [isPending, startTransition] = useTransition();
  const [hidden, setHidden] = useState(false);
  return (
    <section>
      <button type="button" onClick={() => setNotes(load('May'))}>
        Load May
      </button>
      <button type="button" onClick={() => setNotes(load('April'))}>
        Load April
      </button>
      <button
        type="button"
        onClick={() => startTransition(() => setNotes(load('June')))}
      >
        Refresh to June
      </button>
      <button type="button" onClick={() => setHidden(!hidden)}>
        {hidden ? 'Show notes' : 'Hide notes'}
      </button>
      {/* Hidden and shown again, as a page is when a visitor comes back to it. */}
      <Activity mode={hidden ? 'hidden' : 'visible'}>
        {notes && (
          <SuspenseRegion
            aria-label="Notes"
            id="notes"
            refreshing={isPending}
            placeholder={<SkeletonText fit="text" lines={1} />}
          >
            <NotesError>
              <Notes notes={notes} />
            </NotesError>
          </SuspenseRegion>
        )}
      </Activity>
    </section>
  );
}
