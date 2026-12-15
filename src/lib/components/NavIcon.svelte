<script lang="ts">
	import type { NavIconName } from '#lib/navigation.js';

	let { name }: { name: NavIconName } = $props();
</script>

<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" class="h-5 w-5">
	{#if name === 'dashboard'}
		<path
			d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"
			stroke="currentColor"
			stroke-width="1.7"
			stroke-linejoin="round"
		/>
	{:else if name === 'reports'}
		<path
			d="M5 20V10M12 20V4M19 20v-7"
			stroke="currentColor"
			stroke-width="1.7"
			stroke-linecap="round"
		/>
	{:else if name === 'recurring'}
		<path
			d="M4 12a8 8 0 0 1 13.7-5.6M20 12a8 8 0 0 1-13.7 5.6M17 3v4h-4M7 21v-4h4"
			stroke="currentColor"
			stroke-width="1.7"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	{:else if name === 'contact'}
		<path
			d="M4.5 6.5A2.5 2.5 0 0 1 7 4h10a2.5 2.5 0 0 1 2.5 2.5v6.8A2.5 2.5 0 0 1 17 15.8h-5.8L7 19.5v-3.7h-.1a2.5 2.5 0 0 1-2.4-2.5z"
			stroke="currentColor"
			stroke-width="1.7"
			stroke-linejoin="round"
		/>
		<path d="M8 8.8h8M8 12h5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
	{:else}
		<circle cx="12" cy="8" r="3.5" stroke="currentColor" stroke-width="1.7" />
		<path
			d="M5 20c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5"
			stroke="currentColor"
			stroke-width="1.7"
			stroke-linecap="round"
		/>
	{/if}
</svg>
