import { LoadingRegion, TypingDots } from '@dotquilt/react';
import type { ReactNode } from 'react';

export interface ChatReplyProps {
  /**
   * The reply. Leave it out while the assistant is thinking; with a streamed
   * reply, pass the text as soon as the first part arrives.
   */
  reply?: ReactNode;
  /** Names the reply for assistive technology. */
  label?: string;
  /** Names the current message, so a stale answer can't settle a newer one. */
  cycle?: string;
}

const bubble =
  'w-fit max-w-prose rounded-2xl rounded-bl-sm bg-muted px-4 py-2.5 text-sm';

/**
 * An assistant's chat bubble: calm typing dots while it thinks, which unroll
 * into the message when it arrives.
 * https://dotquilt.dev/docs/components/typing-dots/
 */
export function ChatReply({
  reply,
  label = 'Assistant reply',
  cycle,
}: ChatReplyProps) {
  return (
    <LoadingRegion
      aria-label={label}
      state={reply === undefined ? 'pending' : 'ready'}
      cycle={cycle}
      placeholder={
        <div className={bubble}>
          <TypingDots />
        </div>
      }
    >
      {reply === undefined ? null : <div className={bubble}>{reply}</div>}
    </LoadingRegion>
  );
}
