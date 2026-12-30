<script lang="ts">
	import { getSkeletonVariant, type SkeletonVariant } from '#lib/loading.js';

	let { pathname }: { pathname: string } = $props();

	let variant: SkeletonVariant = $derived(getSkeletonVariant(pathname));
</script>

{#snippet bar(className: string, tone = 'bg-[var(--inset)]')}
	<div class="rounded-full {tone} {className}"></div>
{/snippet}

{#snippet field(labelClass: string)}
	<div>
		<div class="mb-2 h-3.5 rounded-full bg-[var(--inset)] {labelClass}"></div>
		<div class="h-11 w-full rounded-[10px] border border-[var(--line)] bg-[var(--raised)]"></div>
	</div>
{/snippet}

{#snippet chartBars(heights: string[])}
	<div class="flex h-44 items-end gap-2 border-b border-[var(--line)] sm:h-52">
		{#each heights as height, index (index)}
			<div class="min-w-0 flex-1 rounded-t-md bg-[var(--inset)] {height}"></div>
		{/each}
	</div>
{/snippet}

{#snippet pageHeader()}
	<header class="space-y-3">
		<div class="flex items-center gap-2">
			<span class="h-px w-5 bg-[var(--line-strong)]"></span>
			{@render bar('h-3 w-24')}
		</div>
		{@render bar('h-9 w-60 max-w-full sm:h-11 sm:w-72')}
		{@render bar('h-4 w-full max-w-xl')}
	</header>
{/snippet}

<div class="flex flex-1 flex-col motion-safe:animate-pulse" aria-hidden="true">
	{#if variant === 'dashboard'}
		<div class="space-y-6">
			<header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
				<div class="space-y-3">
					<div class="flex items-center gap-2">
						<span class="h-px w-5 bg-[var(--line-strong)]"></span>
						{@render bar('h-3 w-20')}
					</div>
					{@render bar('h-9 w-56 max-w-full sm:h-11 sm:w-72')}
					{@render bar('h-4 w-64 max-w-full')}
				</div>
				{@render bar('h-9 w-32 rounded-[10px]')}
			</header>

			<div
				class="grid grid-cols-2 gap-px overflow-hidden rounded-[18px] border border-[var(--line)] bg-[var(--line)] lg:grid-cols-4"
			>
				{#each [0, 1, 2, 3] as index (index)}
					<div class="bg-[var(--surface)] p-4 sm:p-5">
						<div class="flex items-center justify-between gap-2">
							{@render bar('h-3 w-16 sm:w-20')}
							<span class="h-2 w-2 rounded-full bg-[var(--inset)]"></span>
						</div>
						{@render bar('mt-4 h-6 w-24 sm:h-8 sm:w-32')}
					</div>
				{/each}
			</div>

			<div class="panel">
				<div class="flex items-center justify-between gap-3">
					{@render bar('h-4 w-28')}
					{@render bar('h-3 w-16')}
				</div>
				<div class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
					{#each [0, 1, 2, 3] as index (index)}
						<div class="h-14 rounded-xl bg-[var(--inset)]"></div>
					{/each}
				</div>
			</div>

			<div class="grid gap-5 lg:grid-cols-3">
				<div class="panel space-y-4 sm:col-span-2">
					<div class="flex items-center justify-between gap-3">
						{@render bar('h-4 w-32')}
						{@render bar('h-8 w-24 rounded-lg')}
					</div>
					<div class="space-y-3">
						{#each [0, 1, 2, 3] as index (index)}
							<div
								class="flex items-center gap-3 border-b border-[var(--line)] pb-3 last:border-0 last:pb-0"
							>
								<div class="h-9 w-9 shrink-0 rounded-lg bg-[var(--inset)]"></div>
								<div class="min-w-0 flex-1 space-y-2">
									{@render bar('h-3.5 w-2/5')}
									{@render bar('h-2.5 w-1/4')}
								</div>
								{@render bar('h-4 w-16 shrink-0')}
							</div>
						{/each}
					</div>
				</div>

				<div class="space-y-4">
					<div class="panel">
						{@render bar('h-4 w-28')}
						<div class="mt-4 space-y-3">
							{#each [0, 1, 2] as index (index)}
								<div class="flex items-center gap-3">
									<div class="h-8 w-8 shrink-0 rounded-full bg-[var(--inset)]"></div>
									<div class="min-w-0 flex-1 space-y-2">
										{@render bar('h-3 w-3/5')}
										{@render bar('h-2 w-full')}
									</div>
								</div>
							{/each}
						</div>
					</div>
					<div class="panel">
						{@render bar('h-4 w-24')}
						<div class="mt-4 space-y-3">
							{@render bar('h-10 w-full rounded-[10px]')}
							{@render bar('h-10 w-full rounded-[10px]')}
						</div>
					</div>
				</div>
			</div>
		</div>
	{:else if variant === 'reports'}
		<div class="space-y-6">
			<header class="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
				<div class="space-y-3">
					<div class="flex items-center gap-2">
						<span class="h-px w-5 bg-[var(--line-strong)]"></span>
						{@render bar('h-3 w-24')}
					</div>
					{@render bar('h-9 w-56 max-w-full sm:h-11 sm:w-64')}
				</div>
				<div class="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
					{@render bar('h-10 w-full rounded-[10px] sm:w-64')}
					<div class="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
						{@render bar('h-10 rounded-[10px] sm:w-28')}
						{@render bar('h-10 rounded-[10px] sm:w-24')}
					</div>
				</div>
			</header>

			<div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
				<div class="w-full space-y-2 sm:w-44">
					{@render bar('h-3 w-16')}
					{@render bar('h-10 w-full rounded-[10px]')}
				</div>
				<div class="w-full space-y-2 sm:w-40">
					{@render bar('h-3 w-14')}
					{@render bar('h-10 w-full rounded-[10px]')}
				</div>
				<div class="w-full space-y-2 sm:flex-1">
					{@render bar('h-3 w-14')}
					{@render bar('h-10 w-full rounded-[10px]')}
				</div>
				{@render bar('h-10 w-full rounded-[10px] sm:w-24')}
			</div>

			<div class="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
				{#each [0, 1, 2] as index (index)}
					<div class="panel">
						{@render bar('h-3 w-20')}
						{@render bar('mt-4 h-7 w-28 sm:h-8')}
					</div>
				{/each}
			</div>

			<div class="grid grid-cols-1 gap-6 lg:grid-cols-5">
				<section class="panel lg:col-span-3">
					<div class="flex flex-wrap items-center justify-between gap-2">
						{@render bar('h-4 w-32')}
						<div class="flex gap-3">
							{@render bar('h-3 w-14')}
							{@render bar('h-3 w-16')}
						</div>
					</div>
					<div class="mt-5">
						{@render chartBars(['h-20', 'h-32', 'h-24', 'h-40', 'h-28', 'h-36', 'h-20', 'h-32'])}
					</div>
				</section>
				<section class="panel lg:col-span-2">
					{@render bar('h-4 w-36')}
					<div class="mt-5 space-y-4">
						{#each [0, 1, 2, 3] as index (index)}
							<div class="space-y-2">
								<div class="flex items-center justify-between gap-3">
									{@render bar('h-3 w-2/5')}
									{@render bar('h-3 w-14')}
								</div>
								{@render bar('h-2 w-full')}
							</div>
						{/each}
					</div>
				</section>
			</div>

			<section class="panel">
				<div class="flex items-center justify-between gap-3">
					{@render bar('h-4 w-36')}
					{@render bar('h-6 w-24')}
				</div>
				<div class="mt-4 flex flex-col gap-3 border-b border-[var(--line)] pb-4 sm:flex-row">
					{@render bar('h-10 w-full rounded-[10px] sm:w-36')}
					{@render bar('h-10 w-full rounded-[10px] sm:w-32')}
					{@render bar('h-10 w-full rounded-[10px] sm:flex-1')}
				</div>
				<div class="mt-4 space-y-3">
					{#each [0, 1, 2, 3] as index (index)}
						<div
							class="flex items-center gap-3 border-b border-[var(--line)] pb-3 last:border-0 last:pb-0"
						>
							<div class="h-9 w-9 shrink-0 rounded-lg bg-[var(--inset)]"></div>
							<div class="min-w-0 flex-1 space-y-2">
								{@render bar('h-3.5 w-2/5')}
								{@render bar('h-2.5 w-1/4')}
							</div>
							{@render bar('h-4 w-16 shrink-0')}
						</div>
					{/each}
				</div>
			</section>
		</div>
	{:else if variant === 'recurring'}
		<div class="space-y-6">
			{@render pageHeader()}

			<div class="panel">
				<div class="flex items-center justify-between gap-3">
					{@render bar('h-4 w-36')}
					{@render bar('h-6 w-20')}
				</div>
				<div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
					{#each [0, 1, 2] as index (index)}
						<div class="rounded-xl bg-[var(--inset)] p-3">
							{@render bar('h-3 w-16', 'bg-[var(--line-strong)]')}
							{@render bar('mt-2 h-5 w-20', 'bg-[var(--line-strong)]')}
						</div>
					{/each}
				</div>
			</div>

			<section class="panel">
				{@render bar('mb-5 h-4 w-40')}
				<div class="grid gap-4 sm:grid-cols-2">
					{@render field('w-16')}
					{@render field('w-16')}
					{@render field('w-20')}
					{@render field('w-20')}
					{@render field('w-16')}
					{@render field('w-24')}
				</div>
				{@render bar('mt-5 h-11 w-full rounded-[10px] sm:w-36')}
			</section>

			<section class="panel">
				<div class="mb-4 flex items-center justify-between gap-3">
					{@render bar('h-4 w-32')}
					{@render bar('h-6 w-10')}
				</div>
				<div class="space-y-3">
					{#each [0, 1] as index (index)}
						<div class="rounded-xl border border-[var(--line)] p-4">
							<div class="flex items-center gap-2">
								{@render bar('h-4 w-32')}
								{@render bar('h-5 w-20')}
							</div>
							{@render bar('mt-3 h-3 w-2/3')}
							{@render bar('mt-2 h-3 w-1/3')}
						</div>
					{/each}
				</div>
			</section>
		</div>
	{:else if variant === 'profile'}
		<div class="mx-auto w-full max-w-2xl space-y-5">
			<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<div class="space-y-2">
					{@render bar('h-3 w-20')}
					{@render bar('h-9 w-52 max-w-full')}
				</div>
				{@render bar('h-9 w-28 rounded-[10px]')}
			</div>

			<div class="panel space-y-5">
				{@render field('w-16')}
				{@render field('w-16')}
				<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
					{@render field('w-24')}
					{@render field('w-32')}
				</div>
				{@render field('w-24')}
				{@render bar('h-11 w-full rounded-[10px] sm:w-32')}
			</div>

			<div class="panel space-y-4 border-[color-mix(in_srgb,var(--expense)_30%,transparent)]">
				{@render bar('h-4 w-28', 'bg-[var(--expense-soft)]')}
				{@render bar('h-3 w-full')}
				{@render bar('h-3 w-4/5 max-w-lg')}
				{@render bar('h-11 w-full rounded-[10px] bg-[var(--expense-soft)] sm:w-36')}
			</div>
		</div>
	{:else if variant === 'import'}
		<div class="mx-auto w-full max-w-3xl space-y-6">
			{@render pageHeader()}
			<section class="panel space-y-5">
				<div class="space-y-2">
					{@render bar('h-3.5 w-20')}
					{@render bar('h-12 w-full rounded-[10px]')}
					{@render bar('h-3 w-full max-w-md')}
				</div>
				<div class="grid gap-4 sm:grid-cols-2">
					{@render field('w-24')}
					{@render field('w-32')}
				</div>
				<div class="space-y-3 rounded-xl bg-[var(--inset)] p-4">
					{#each [0, 1] as index (index)}
						<div class="flex items-center gap-3">
							<div class="h-5 w-5 shrink-0 rounded bg-[var(--line-strong)]"></div>
							<div class="min-w-0 flex-1 space-y-1.5">
								{@render bar('h-3.5 w-2/5', 'bg-[var(--line-strong)]')}
								{@render bar('h-2.5 w-3/5', 'bg-[var(--line-strong)]')}
							</div>
						</div>
					{/each}
				</div>
				{@render bar('h-11 w-full rounded-[10px] sm:w-40')}
			</section>
		</div>
	{:else if variant === 'contact'}
		<div class="mx-auto w-full max-w-5xl space-y-6">
			<header class="max-w-3xl space-y-3">
				<div class="flex items-center gap-2">
					<span class="h-px w-5 bg-[var(--line-strong)]"></span>
					{@render bar('h-3 w-20')}
				</div>
				{@render bar('h-9 w-60 max-w-full sm:h-11 sm:w-72')}
				{@render bar('h-5 w-56 max-w-full')}
				{@render bar('h-4 w-full max-w-2xl')}
				{@render bar('h-4 w-2/3 max-w-xl')}
			</header>

			<div class="grid items-start gap-5 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-6">
				<aside class="panel space-y-5">
					{@render bar('h-4 w-44 max-w-full')}
					<div class="space-y-4">
						{#each [0, 1, 2] as index (index)}
							<div class="flex gap-3">
								<span class="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--line-strong)]"></span>
								<div class="min-w-0 flex-1 space-y-2">
									{@render bar('h-3.5 w-2/5')}
									{@render bar('h-3 w-full')}
									{@render bar('h-3 w-4/5')}
								</div>
							</div>
						{/each}
					</div>
				</aside>

				<section class="panel space-y-5">
					{@render bar('h-5 w-36')}
					{@render field('w-24')}
					<div>
						<div class="mb-2 h-3.5 w-20 rounded-full bg-[var(--inset)]"></div>
						<div
							class="h-32 w-full rounded-[10px] border border-[var(--line)] bg-[var(--raised)]"
						></div>
					</div>
					{@render field('w-28')}
					<div
						class="h-20 rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--inset)]"
					></div>
					{@render bar('h-11 w-full rounded-[10px] sm:w-36')}
				</section>
			</div>
		</div>
	{:else if variant === 'sign-in'}
		<div class="grid flex-1 place-items-center py-4 sm:py-8">
			<div
				class="grid w-full max-w-4xl overflow-hidden rounded-[20px] border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-soft)] md:grid-cols-[0.9fr_1.1fr]"
			>
				<section
					class="hidden flex-col justify-between gap-8 border-e border-[var(--line)] bg-[var(--inset)] p-8 md:flex"
				>
					{@render bar('h-5 w-36')}
					<div class="space-y-4">
						{@render bar('h-8 w-4/5')}
						{@render bar('h-8 w-3/5')}
						{@render bar('h-4 w-full')}
						{@render bar('h-4 w-5/6')}
						{@render bar('h-4 w-2/3')}
					</div>
					{@render bar('h-3 w-40')}
				</section>

				<div class="p-5 sm:p-9">
					<div class="mb-6 space-y-2">
						{@render bar('h-4 w-24')}
						{@render bar('h-8 w-52 max-w-full')}
					</div>
					<div class="space-y-4">
						{@render field('w-24')}
						{@render field('w-16')}
						{@render bar('h-11 w-full rounded-[10px]', 'bg-[var(--primary-soft)]')}
					</div>
					<div class="mt-6 flex justify-center gap-2">
						{@render bar('h-4 w-36')}
						{@render bar('h-4 w-14')}
					</div>
				</div>
			</div>
		</div>
	{:else if variant === 'sign-up'}
		<div class="flex flex-1 flex-col py-3 sm:py-7">
			<div
				class="mx-auto w-full max-w-xl rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-soft)] sm:p-9"
			>
				<div class="mb-6 space-y-2">
					{@render bar('h-4 w-44 max-w-full')}
					{@render bar('h-8 w-52 max-w-full')}
				</div>
				<div class="space-y-4">
					{@render bar('h-3 w-24')}
					{@render field('w-16')}
					{@render field('w-16')}
				</div>
				<div class="mt-6 space-y-4 border-t border-[var(--line)] pt-6">
					{@render bar('h-3 w-32')}
					<div class="grid grid-cols-2 gap-3 sm:gap-4">
						{@render field('w-20')}
						{@render field('w-28')}
					</div>
					{@render field('w-24')}
				</div>
				{@render bar('mt-6 h-11 w-full rounded-[10px]', 'bg-[var(--primary-soft)]')}
				<div class="mt-6 flex justify-center gap-2">
					{@render bar('h-4 w-36')}
					{@render bar('h-4 w-14')}
				</div>
			</div>
		</div>
	{:else}
		<div class="space-y-6">
			{@render pageHeader()}
			<div class="grid gap-4 md:grid-cols-2">
				{#each [0, 1] as index (index)}
					<div class="panel space-y-4">
						{@render bar('h-4 w-32')}
						{@render bar('h-3 w-full')}
						{@render bar('h-3 w-4/5')}
						{@render bar('h-11 w-full rounded-[10px]')}
					</div>
				{/each}
			</div>
		</div>
	{/if}
</div>
