import type { Metadata } from 'next';
import { Chat } from './chat';

export const metadata: Metadata = {
  title: 'Dotquilt assistant',
  description:
    'A chat whose replies stream in after typing dots, and whose tool results hold their shape until they arrive.',
};

export default function ChatPage() {
  return <Chat />;
}
