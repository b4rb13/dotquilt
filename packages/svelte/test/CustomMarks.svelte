<!-- Several loaders in one render, for the custom-mark test (server.test.ts). -->
<script lang="ts">
import { SkeletonBlock, SkeletonText, TypingDots } from '../dist/index.js';

let { mark }: { mark: string } = $props();
</script>

<div>
  <SkeletonBlock {mark} />
  <SkeletonBlock {mark} />
  <SkeletonText {mark} lines={2} />
  <TypingDots {mark} />
</div>
