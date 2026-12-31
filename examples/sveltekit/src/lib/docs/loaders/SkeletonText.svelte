<script lang="ts">
import { SkeletonText } from '@dotquilt/svelte';
import type { ComponentProps } from 'svelte';
import { look } from './look';

let props: ComponentProps<typeof SkeletonText> = $props();
</script>

<SkeletonText {...look} {...props} />
