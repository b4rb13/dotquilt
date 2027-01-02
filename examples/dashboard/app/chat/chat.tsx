'use client';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  fallback,
  runTool,
  scripts,
  stream,
  type ToolResult,
} from '@/lib/chat';
import { ChartCard } from '@/registry/dotquilt/chart-card';
import { ChatReply } from '@/registry/dotquilt/chat-reply';
import { DataTable } from '@/registry/dotquilt/data-table';
import { buttonClass, ThemeToggle } from '../theme-toggle';

type Message =
  | { id: number; role: 'user'; text: string }
  | { id: number; role: 'assistant'; text?: string; tool?: ToolResult };

function Tool({ tool, cycle }: { tool: ToolResult; cycle: string }) {
  if (tool.kind === 'chart')
    return (
      <ChartCard
        title={tool.title}
        description="Thousands of dollars"
        values={tool.values}
        cycle={cycle}
      />
    );
  return (
    <Card>
      <CardHeader>
        <CardTitle>{tool.title}</CardTitle>
      </CardHeader>
      <CardContent>
        <DataTable
          label={tool.title}
          rowKey="id"
          placeholderRows={2}
          columns={[
            { key: 'customer', header: 'Customer', kind: 'text', width: 2 },
            { key: 'status', header: 'Status', kind: 'badge' },
            { key: 'amount', header: 'Amount', kind: 'number' },
          ]}
          rows={tool.rows}
          cycle={cycle}
        />
      </CardContent>
    </Card>
  );
}

export function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const next = useRef(1);
  const pending = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);

  // On a slow connection, someone can type before React takes over the page.
  useEffect(() => setDraft(field.current?.value ?? ''), []);

  useEffect(() => () => pending.current?.abort(), []);

  // Keep the newest message in view as it streams in.
  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll on every change to the conversation
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  const update = (id: number, patch: Partial<Message>) =>
    setMessages((all) =>
      all.map((message) =>
        message.id === id ? ({ ...message, ...patch } as Message) : message,
      ),
    );

  async function ask(prompt: string) {
    const text = prompt.trim();
    if (!text || busy) return;
    const script = scripts.find((s) => s.prompt === text);
    const request = new AbortController();
    pending.current = request;
    const reply = next.current + 1;
    next.current += 2;
    setBusy(true);
    setDraft('');
    setMessages((all) => [
      ...all,
      { id: reply - 1, role: 'user', text },
      { id: reply, role: 'assistant' },
    ]);
    try {
      await stream(
        script?.reply ?? fallback,
        (sofar) => update(reply, { text: sofar }),
        request.signal,
      );
      if (script?.tool) {
        const { tool } = script;
        update(reply, {
          tool:
            tool.kind === 'chart'
              ? { kind: 'chart', title: tool.title }
              : { kind: 'table', title: tool.title },
        });
        await runTool(request.signal);
        update(reply, { tool });
      }
    } catch {
      // Left the page: nothing to finish.
    } finally {
      setBusy(false);
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void ask(draft);
  };

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Assistant</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Replies come from a script, streamed word by word. Built with{' '}
            <code className="font-mono text-xs">@dotquilt/chat-reply</code>.
          </p>
        </div>
        <div className="flex gap-2">
          <ThemeToggle />
        </div>
      </header>

      {messages.length === 0 ? (
        <div className="grid flex-1 content-center justify-items-center gap-1 text-center">
          <p className="text-lg font-medium">What would you like to know?</p>
          <p className="text-sm text-muted-foreground">
            Pick a question below, or ask your own.
          </p>
        </div>
      ) : null}
      <ol
        aria-label="Conversation"
        className="grid content-start gap-4 not-empty:flex-1"
      >
        {messages.map((message) =>
          message.role === 'user' ? (
            <li
              key={message.id}
              className="ml-auto w-fit max-w-prose rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-sm text-primary-foreground"
            >
              {message.text}
            </li>
          ) : (
            <li key={message.id} className="grid gap-3">
              <ChatReply reply={message.text} cycle={String(message.id)} />
              {message.tool ? (
                <Tool tool={message.tool} cycle={String(message.id)} />
              ) : null}
            </li>
          ),
        )}
      </ol>
      <div ref={end} className="scroll-mb-44" />

      {/* Always in reach, however long the conversation is. */}
      <div className="sticky bottom-0 -mx-4 -mb-8 mt-6 grid grid-cols-[minmax(0,1fr)] gap-3 border-t bg-background px-4 pt-3 pb-4">
        {/* One row on a phone, scrolled sideways: the space is for the chat. */}
        <div className="flex flex-wrap gap-2 max-sm:-mx-4 max-sm:-my-1 max-sm:scroll-px-4 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-4 max-sm:py-1">
          {scripts.map(({ prompt }) => (
            <button
              key={prompt}
              type="button"
              className={`${buttonClass} max-sm:max-w-[95%] max-sm:shrink-0`}
              aria-disabled={busy}
              onClick={() => void ask(prompt)}
              // A browser leaves a half-visible button where it is. Only for the
              // keyboard: it must not move under a finger.
              onFocus={({ currentTarget }) => {
                if (currentTarget.matches(':focus-visible'))
                  currentTarget.scrollIntoView({
                    block: 'nearest',
                    inline: 'nearest',
                  });
              }}
            >
              {prompt}
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="flex gap-2">
          <label htmlFor="message" className="sr-only">
            Message
          </label>
          <input
            ref={field}
            id="message"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ask about this month"
            autoComplete="off"
            className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          <button
            type="submit"
            aria-disabled={busy || !draft.trim()}
            className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors outline-none hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 aria-disabled:pointer-events-none aria-disabled:opacity-50"
          >
            Send
          </button>
        </form>
      </div>
    </main>
  );
}
