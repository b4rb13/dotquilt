<script lang="ts">
// The drawer guide's Svelte example; tests/sveltekit answers its requests.
import Orders from '#lib/docs/Orders.svelte';
import '../../../../site/drawer.css';
</script>

<Orders
  orders={[
    { id: '1042', customer: 'Nordwind', total: '$1,280.00' },
    { id: '1043', customer: 'Globex', total: '$640.00' },
  ]}
/>
