import type { Metadata } from 'next';
import { Agent } from './agent';

export const metadata: Metadata = {
  title: 'Dotquilt and UI SDK',
  description:
    "What an AI agent reads through UI SDK's agent bridge while a loading region loads, refreshes and hands over.",
};

export default function AgentPage() {
  return <Agent />;
}
