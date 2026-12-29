<script lang="ts">
	let { active }: { active: boolean } = $props();
</script>

{#if active}
	<div
		class="pointer-events-none fixed inset-x-0 top-[env(safe-area-inset-top)] z-[70] h-0.5 overflow-hidden bg-indigo-500/10"
		aria-hidden="true"
	>
		<div class="nav-progress"></div>
	</div>
{/if}
