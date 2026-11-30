// A scripted assistant, so the chat demo needs no model and no API key: each
// suggestion has a reply that streams in word by word, and some call a
// "tool" whose result arrives a moment later.
import { type Invoice, invoices, revenue } from './data';

export type ToolResult =
  | { kind: 'chart'; title: string; values?: readonly number[] }
  | { kind: 'table'; title: string; rows?: readonly Invoice[] };

export interface Script {
  prompt: string;
  reply: string;
  /** The tool's result, which arrives after the reply. */
  tool?: Required<ToolResult>;
}

export const scripts: readonly Script[] = [
  {
    prompt: 'How did revenue do this month?',
    reply:
      'Revenue reached $48,120 in November, up 12% on October. Most of the growth came from new subscriptions; orders were up 4%.',
  },
  {
    prompt: 'Chart revenue for the last ten months',
    reply: 'Here is monthly revenue since February, in thousands of dollars:',
    tool: { kind: 'chart', title: 'Revenue, last ten months', values: revenue },
  },
  {
    prompt: 'Which invoices still need attention?',
    reply:
      'Two invoices are unpaid: Globex is 33 days overdue, and Blue Harbor is due on November 14.',
    tool: {
      kind: 'table',
      title: 'Unpaid invoices',
      rows: invoices.filter((invoice) => invoice.status !== 'Paid'),
    },
  },
];

/** The reply to a message that isn't one of the suggestions. */
export const fallback =
  'This demo answers from a script, without a model. Try one of the suggestions below.';

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });

/**
 * Streams `text` word by word after a pause to "think", calling `onText`
 * with the text so far, as a streamed model reply would arrive.
 */
export async function stream(
  text: string,
  onText: (text: string) => void,
  signal: AbortSignal,
): Promise<void> {
  await wait(900, signal);
  const words = text.split(' ');
  for (let i = 1; i <= words.length; i++) {
    onText(words.slice(0, i).join(' '));
    await wait(45, signal);
  }
}

/** Resolves after the "tool" has run. */
export const runTool = (signal: AbortSignal) => wait(1400, signal);
