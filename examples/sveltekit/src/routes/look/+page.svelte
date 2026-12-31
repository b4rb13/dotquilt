<script lang="ts">
// The loaders with the app's own look, from the Theming page; tests/sveltekit.
import SkeletonText from '#lib/docs/loaders/SkeletonText.svelte';
</script>

<h1>Look</h1>
<div data-check="look"><SkeletonText lines={2} /></div>
<div data-check="own"><SkeletonText mark="square" lines={2} /></div>
