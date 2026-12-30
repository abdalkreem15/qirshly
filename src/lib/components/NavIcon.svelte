<script lang="ts">
	import type { NavIconName } from '#lib/navigation.js';
	import AppIcon from './AppIcon.svelte';
	import type { IconName } from '#lib/icons.js';

	let { name }: { name: NavIconName } = $props();

	const icons: Record<NavIconName, IconName> = {
		dashboard: 'home',
		reports: 'reports',
		recurring: 'recurring',
		contact: 'contact',
		profile: 'profile'
	};
</script>

<AppIcon name={icons[name]} />
