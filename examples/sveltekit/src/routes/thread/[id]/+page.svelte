<script lang="ts">
import Thread from '#lib/Thread.svelte';
import { invalidateAll } from '$app/navigation';

let { data } = $props();
</script>

<h1>Thread</h1>
<Thread id={data.id} messages={data.messages} />
<p>
  <a href="/thread/1">First</a>
  <a href="/thread/2">Second</a>
  <a href="/thread/missing">Missing</a>
</p>
<button type="button" onclick={() => invalidateAll()}>Check for new</button>
