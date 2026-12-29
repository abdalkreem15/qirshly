<script lang="ts">
	import { getSkeletonVariant, type SkeletonVariant } from '#lib/loading.js';

	let { pathname }: { pathname: string } = $props();

	let variant: SkeletonVariant = $derived(getSkeletonVariant(pathname));
</script>

{#snippet bar(className: string)}
	<div class="rounded-full bg-slate-800/80 {className}"></div>
{/snippet}

{#snippet field(labelClass: string)}
	<div>
		<div class="mb-2 h-3.5 rounded-full bg-slate-800/80 {labelClass}"></div>
		<div class="h-12 w-full rounded-xl border border-slate-800/70 bg-slate-950/50"></div>
	</div>
{/snippet}

{#snippet chartBars(heights: string[])}
	<div class="flex h-44 items-end gap-2 sm:h-52">
		{#each heights as height, index (index)}
			<div class="min-w-0 flex-1 rounded-t-md bg-slate-800/60 {height}"></div>
		{/each}
	</div>
{/snippet}

<div class="flex flex-1 flex-col motion-safe:animate-pulse" aria-hidden="true">
	{#if variant === 'dashboard'}
		<div class="space-y-5 sm:space-y-6">
			<header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
				<div class="space-y-3">
					<div class="flex items-center gap-2">
						<span class="h-px w-5 bg-slate-700"></span>
						{@render bar('h-3 w-20')}
					</div>
					{@render bar('h-9 w-56 max-w-full sm:h-11 sm:w-72')}
					{@render bar('h-4 w-64 max-w-full')}
				</div>
				{@render bar('h-9 w-32 rounded-full border border-slate-800/80 bg-slate-900/50')}
			</header>

			<div class="flex flex-col gap-3 sm:flex-row sm:items-end">
				<div class="w-full space-y-2 sm:w-44">
					{@render bar('h-3 w-20')}
					<div class="h-10 w-full rounded-lg border border-slate-800/70 bg-slate-900/50"></div>
				</div>
				<div class="h-10 w-full rounded-lg bg-slate-800/80 sm:w-28"></div>
			</div>

			<div class="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
				{#each [0, 1, 2, 3] as index (index)}
					<div class="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-3.5 sm:p-5">
						<div class="flex items-center justify-between gap-2">
							{@render bar('h-3 w-16 sm:w-20')}
							<div class="h-7 w-7 shrink-0 rounded-lg bg-slate-800/70"></div>
						</div>
						{@render bar('mt-3 h-6 w-24 sm:mt-4 sm:h-8 sm:w-32')}
					</div>
				{/each}
			</div>

			<div class="rounded-xl border border-slate-800/80 bg-slate-900/60 p-3.5 sm:p-6">
				<div class="flex items-center justify-between gap-3">
					{@render bar('h-4 w-28')}
					{@render bar('h-3 w-16')}
				</div>
				<div class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
					{#each [0, 1, 2, 3] as index (index)}
						<div class="h-14 rounded-xl border border-slate-800/70 bg-slate-950/50"></div>
					{/each}
				</div>
			</div>

			<div class="grid gap-5 lg:grid-cols-3">
				<div
					class="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 sm:col-span-2 sm:p-6"
				>
					<div class="flex items-center justify-between gap-3">
						{@render bar('h-4 w-32')}
						{@render bar('h-8 w-24 rounded-lg')}
					</div>
					<div class="space-y-3">
						{#each [0, 1, 2, 3] as index (index)}
							<div
								class="flex items-center gap-3 rounded-xl border border-slate-800/70 bg-slate-950/40 p-3"
							>
								<div class="h-9 w-9 shrink-0 rounded-xl bg-slate-800/70"></div>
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
					<div class="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
						{@render bar('h-4 w-28')}
						<div class="mt-4 space-y-3">
							{#each [0, 1, 2] as index (index)}
								<div class="flex items-center gap-3">
									<div class="h-8 w-8 shrink-0 rounded-full bg-slate-800/70"></div>
									<div class="min-w-0 flex-1 space-y-2">
										{@render bar('h-3 w-3/5')}
										{@render bar('h-2 w-full')}
									</div>
								</div>
							{/each}
						</div>
					</div>
					<div class="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
						{@render bar('h-4 w-24')}
						<div class="mt-4 space-y-3">
							{@render bar('h-10 w-full rounded-xl')}
							{@render bar('h-10 w-full rounded-xl')}
						</div>
					</div>
				</div>
			</div>

			<div class="grid gap-4 md:grid-cols-2">
				{#each [['h-24', 'h-32', 'h-20', 'h-36', 'h-28', 'h-40'], ['h-32', 'h-20', 'h-36', 'h-24', 'h-40', 'h-28']] as heights, panelIndex (panelIndex)}
					<div class="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
						{@render bar('h-4 w-32')}
						<div class="mt-5">
							{@render chartBars(heights)}
						</div>
					</div>
				{/each}
			</div>
		</div>
	{:else if variant === 'reports'}
		<div class="space-y-6">
			<header class="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
				<div class="space-y-3">
					<div class="flex items-center gap-2">
						<span class="h-px w-5 bg-slate-700"></span>
						{@render bar('h-3 w-24')}
					</div>
					{@render bar('h-9 w-56 max-w-full sm:h-11 sm:w-64')}
				</div>
				<div class="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
					<div
						class="grid w-full grid-cols-3 gap-1 rounded-xl border border-slate-800/80 bg-slate-900/50 p-1 sm:w-64"
					>
						{#each [0, 1, 2] as index (index)}
							<div class="h-8 rounded-lg bg-slate-800/70"></div>
						{/each}
					</div>
					<div class="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
						<div class="h-9 rounded-lg border border-slate-800/80 bg-slate-900/50 sm:w-28"></div>
						<div class="h-9 rounded-lg border border-slate-800/80 bg-slate-900/50 sm:w-24"></div>
					</div>
				</div>
			</header>

			<div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
				<div class="w-full space-y-2 sm:w-44">
					{@render bar('h-3 w-16')}
					<div class="h-10 w-full rounded-lg border border-slate-800/70 bg-slate-900/50"></div>
				</div>
				<div class="w-full space-y-2 sm:w-40">
					{@render bar('h-3 w-14')}
					<div class="h-10 w-full rounded-lg border border-slate-800/70 bg-slate-900/50"></div>
				</div>
				<div class="w-full space-y-2 sm:flex-1">
					{@render bar('h-3 w-14')}
					<div class="h-10 w-full rounded-lg border border-slate-800/70 bg-slate-900/50"></div>
				</div>
				<div class="h-10 w-full rounded-lg bg-slate-800/80 sm:w-24"></div>
			</div>

			<div class="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
				{#each [0, 1, 2] as index (index)}
					<div class="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 sm:p-5">
						{@render bar('h-3 w-20')}
						{@render bar('mt-3 h-7 w-28 sm:h-8')}
					</div>
				{/each}
			</div>

			<div class="grid grid-cols-1 gap-6 lg:grid-cols-5">
				<section class="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 lg:col-span-3">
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
				<section class="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 lg:col-span-2">
					{@render bar('h-4 w-36')}
					<div class="mt-5 space-y-4">
						{#each [0, 1, 2, 3] as index (index)}
							<div class="space-y-2">
								<div class="flex items-center justify-between gap-3">
									{@render bar('h-3 w-2/5')}
									{@render bar('h-3 w-14')}
								</div>
								{@render bar('h-2 w-full rounded-full')}
							</div>
						{/each}
					</div>
				</section>
			</div>

			<section class="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 sm:p-5">
				<div class="flex items-center justify-between gap-3">
					{@render bar('h-4 w-36')}
					{@render bar('h-6 w-24 rounded-full')}
				</div>
				<div class="mt-4 flex flex-col gap-3 border-b border-slate-800/70 pb-4 sm:flex-row">
					<div
						class="h-10 w-full rounded-lg border border-slate-800/70 bg-slate-950/50 sm:w-36"
					></div>
					<div
						class="h-10 w-full rounded-lg border border-slate-800/70 bg-slate-950/50 sm:w-32"
					></div>
					<div
						class="h-10 w-full rounded-lg border border-slate-800/70 bg-slate-950/50 sm:flex-1"
					></div>
				</div>
				<div class="mt-4 space-y-3">
					{#each [0, 1, 2, 3] as index (index)}
						<div
							class="flex items-center gap-3 rounded-xl border border-slate-800/70 bg-slate-950/40 p-3"
						>
							<div class="h-9 w-9 shrink-0 rounded-xl bg-slate-800/70"></div>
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
			<header class="space-y-3">
				<div class="flex items-center gap-2">
					<span class="h-px w-5 bg-slate-700"></span>
					{@render bar('h-3 w-32')}
				</div>
				{@render bar('h-9 w-64 max-w-full sm:h-11 sm:w-80')}
				{@render bar('h-4 w-full max-w-xl')}
			</header>

			<div class="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 sm:p-6">
				<div class="flex items-center justify-between gap-3">
					{@render bar('h-4 w-36')}
					{@render bar('h-6 w-20 rounded-full')}
				</div>
				<div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
					{#each [0, 1, 2] as index (index)}
						<div class="rounded-xl border border-slate-800/70 bg-slate-950/40 p-3">
							{@render bar('h-3 w-16')}
							{@render bar('mt-2 h-5 w-20')}
						</div>
					{/each}
				</div>
			</div>

			<section class="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 sm:p-6">
				{@render bar('mb-5 h-4 w-40')}
				<div class="grid gap-4 sm:grid-cols-2">
					{@render field('w-16')}
					{@render field('w-16')}
					{@render field('w-20')}
					{@render field('w-20')}
					{@render field('w-16')}
					{@render field('w-24')}
				</div>
				{@render bar('mt-5 h-11 w-full rounded-xl sm:w-36')}
			</section>

			<section class="space-y-4">
				<div class="flex items-center justify-between gap-3">
					{@render bar('h-4 w-32')}
					{@render bar('h-6 w-10 rounded-full')}
				</div>
				<div class="space-y-3">
					{#each [0, 1] as index (index)}
						<div
							class="flex flex-col gap-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
						>
							<div class="min-w-0 flex-1 space-y-2">
								<div class="flex items-center gap-2">
									{@render bar('h-4 w-32')}
									{@render bar('h-5 w-20 rounded-full')}
								</div>
								{@render bar('h-3 w-2/3')}
								{@render bar('h-3 w-1/3')}
							</div>
							<div class="flex gap-2">
								{@render bar('h-9 w-20 rounded-lg')}
								{@render bar('h-9 w-16 rounded-lg')}
							</div>
						</div>
					{/each}
				</div>
			</section>
		</div>
	{:else if variant === 'profile'}
		<div class="mx-auto w-full max-w-2xl">
			<div class="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<div class="space-y-2">
					{@render bar('h-3 w-20')}
					{@render bar('h-9 w-52 max-w-full')}
				</div>
				{@render bar('h-9 w-28 rounded-lg')}
			</div>

			<div class="space-y-5 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 sm:p-6">
				{@render field('w-16')}
				{@render field('w-16')}
				<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
					{@render field('w-24')}
					{@render field('w-32')}
				</div>
				{@render field('w-24')}
				{@render bar('h-11 w-full rounded-xl sm:w-32')}
			</div>

			<div class="mt-6 space-y-4 rounded-2xl border border-rose-500/20 bg-rose-500/5 p-5 sm:p-6">
				{@render bar('h-4 w-28 bg-rose-500/20')}
				{@render bar('h-3 w-full')}
				{@render bar('h-3 w-4/5 max-w-lg')}
				{@render bar('h-11 w-full rounded-xl bg-rose-500/20 sm:w-36')}
			</div>
		</div>
	{:else if variant === 'import'}
		<div class="mx-auto w-full max-w-3xl space-y-6">
			<header class="space-y-4">
				{@render bar('h-4 w-32')}
				<div class="space-y-3">
					<div class="flex items-center gap-2">
						<span class="h-px w-5 bg-slate-700"></span>
						{@render bar('h-3 w-24')}
					</div>
					{@render bar('h-9 w-64 max-w-full sm:h-11 sm:w-80')}
					{@render bar('h-4 w-full max-w-2xl')}
					{@render bar('h-4 w-3/4 max-w-xl')}
				</div>
			</header>

			<section class="space-y-5 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 sm:p-6">
				<div class="space-y-2">
					{@render bar('h-3.5 w-20')}
					<div class="h-12 w-full rounded-lg border border-slate-800/70 bg-slate-950/50"></div>
					{@render bar('h-3 w-full max-w-md')}
				</div>
				<div class="grid gap-4 sm:grid-cols-2">
					{@render field('w-24')}
					{@render field('w-32')}
				</div>
				<div class="space-y-3 rounded-xl border border-slate-800/70 bg-slate-950/40 p-4">
					{#each [0, 1] as index (index)}
						<div class="flex items-center gap-3">
							<div class="h-5 w-5 shrink-0 rounded bg-slate-800/70"></div>
							<div class="min-w-0 flex-1 space-y-1.5">
								{@render bar('h-3.5 w-2/5')}
								{@render bar('h-2.5 w-3/5')}
							</div>
						</div>
					{/each}
				</div>
				{@render bar('h-11 w-full rounded-xl sm:w-40')}
			</section>
		</div>
	{:else if variant === 'contact'}
		<div class="mx-auto w-full max-w-5xl space-y-6">
			<header class="max-w-3xl space-y-3">
				<div class="flex items-center gap-2">
					<span class="h-px w-5 bg-slate-700"></span>
					{@render bar('h-3 w-20')}
				</div>
				{@render bar('h-9 w-60 max-w-full sm:h-11 sm:w-72')}
				{@render bar('h-5 w-56 max-w-full')}
				{@render bar('h-4 w-full max-w-2xl')}
				{@render bar('h-4 w-2/3 max-w-xl')}
			</header>

			<div class="grid items-start gap-5 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-6">
				<aside class="space-y-5 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 sm:p-6">
					{@render bar('h-4 w-44 max-w-full')}
					<div class="space-y-4">
						{#each [0, 1, 2] as index (index)}
							<div class="flex gap-3">
								<span class="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-700"></span>
								<div class="min-w-0 flex-1 space-y-2">
									{@render bar('h-3.5 w-2/5')}
									{@render bar('h-3 w-full')}
									{@render bar('h-3 w-4/5')}
								</div>
							</div>
						{/each}
					</div>
					<div class="space-y-2 border-t border-slate-800/70 pt-4">
						{@render bar('h-3 w-full')}
						{@render bar('h-3 w-3/4')}
					</div>
				</aside>

				<section
					class="space-y-5 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 sm:p-6"
				>
					{@render bar('h-5 w-36')}
					{@render field('w-24')}
					<div>
						<div class="mb-2 h-3.5 w-20 rounded-full bg-slate-800/80"></div>
						<div class="h-32 w-full rounded-xl border border-slate-800/70 bg-slate-950/50"></div>
					</div>
					{@render field('w-28')}
					<div
						class="h-20 rounded-xl border border-dashed border-slate-800/80 bg-slate-950/30"
					></div>
					{@render bar('h-11 w-full rounded-xl sm:w-36')}
				</section>
			</div>
		</div>
	{:else if variant === 'sign-in'}
		<div class="flex flex-1 flex-col items-center justify-center py-3 sm:py-6">
			<div
				class="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 shadow-2xl shadow-black/20 md:grid-cols-[0.9fr_1.1fr]"
			>
				<section
					class="hidden min-h-127.5 flex-col justify-between border-e border-slate-800/80 p-8 md:flex"
				>
					{@render bar('h-6 w-44 rounded-full')}
					<div class="space-y-4">
						{@render bar('h-9 w-4/5 rounded-lg')}
						{@render bar('h-9 w-3/5 rounded-lg')}
						{@render bar('h-4 w-full')}
						{@render bar('h-4 w-5/6')}
						{@render bar('h-4 w-2/3')}
					</div>
					{@render bar('h-3 w-40')}
				</section>

				<div class="p-4 sm:p-9">
					<div class="mb-6 space-y-2 sm:mb-8">
						{@render bar('h-4 w-24')}
						{@render bar('h-8 w-52 max-w-full sm:h-9 sm:w-64')}
					</div>
					<div class="space-y-4 sm:space-y-5">
						{@render field('w-24')}
						{@render field('w-16')}
						{@render bar('h-12 w-full rounded-xl bg-indigo-500/30')}
					</div>
					<div class="mt-6 flex justify-center gap-2">
						{@render bar('h-4 w-40')}
						{@render bar('h-4 w-14')}
					</div>
				</div>
			</div>
		</div>
	{:else if variant === 'sign-up'}
		<div class="flex flex-1 flex-col py-2 sm:py-6">
			<div
				class="mx-auto w-full max-w-xl rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 shadow-2xl shadow-black/20 sm:p-9"
			>
				<div class="mb-6 space-y-2 sm:mb-7">
					{@render bar('h-4 w-44 max-w-full')}
					{@render bar('h-8 w-52 max-w-full sm:h-9 sm:w-60')}
				</div>
				<div class="space-y-4">
					{@render bar('h-3.5 w-28')}
					{@render field('w-16')}
					{@render field('w-16')}
					{@render field('w-20')}
				</div>
				<div class="mt-6 space-y-4 border-t border-slate-800/70 pt-6">
					{@render bar('h-3.5 w-36')}
					<div class="grid grid-cols-2 gap-3 sm:gap-4">
						{@render field('w-24')}
						{@render field('w-32')}
					</div>
					{@render field('w-28')}
				</div>
				{@render bar('mt-6 h-12 w-full rounded-xl bg-indigo-500/30')}
				<div class="mt-6 flex justify-center gap-2">
					{@render bar('h-4 w-40')}
					{@render bar('h-4 w-14')}
				</div>
			</div>
		</div>
	{:else}
		<div class="space-y-6">
			<header class="space-y-3">
				<div class="flex items-center gap-2">
					<span class="h-px w-5 bg-slate-700"></span>
					{@render bar('h-3 w-20')}
				</div>
				{@render bar('h-9 w-60 max-w-full sm:h-11 sm:w-72')}
				{@render bar('h-4 w-64 max-w-full')}
			</header>
			<div class="grid gap-4 md:grid-cols-2">
				{#each [0, 1] as index (index)}
					<div class="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 sm:p-6">
						{@render bar('h-4 w-32')}
						{@render bar('h-3 w-full')}
						{@render bar('h-3 w-4/5')}
						{@render bar('h-11 w-full rounded-xl')}
					</div>
				{/each}
			</div>
		</div>
	{/if}
</div>
