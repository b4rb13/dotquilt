'use client';
import { type FormEvent, useState } from 'react';
import { AssistantReply } from './assistant-reply';
import { InvoiceTable } from './invoice-table';

/** Each question gets a reply of its own, which loads in its place. */
export function AssistantThread() {
  const [questions, setQuestions] = useState([
    'Can you check the March invoice for Ana?',
  ]);

  function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const question = String(new FormData(form).get('question')).trim();
    if (!question) return;
    setQuestions((asked) => [...asked, question]);
    form.reset();
  }

  return (
    <main className="thread">
      {questions.map((question, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: questions only append
        <article key={i}>
          <p className="question">{question}</p>
          <AssistantReply question={question} />
        </article>
      ))}
      <InvoiceTable />
      <form onSubmit={ask}>
        <input name="question" aria-label="Your question" required />
        <button type="submit">Ask</button>
      </form>
    </main>
  );
}
