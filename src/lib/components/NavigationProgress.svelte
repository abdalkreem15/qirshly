<script lang="ts">
	let { active }: { active: boolean } = $props();
</script>

{#if active}
	<div class="nav-progress-track" aria-hidden="true">
		<div class="nav-progress"></div>
	</div>
{/if}
