import type { NextConfig } from 'next';

// React Compiler caches the app's own elements. Every test here runs with it on.
const config: NextConfig = { reactCompiler: true };

export default config;
