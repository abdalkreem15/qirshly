<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();
	let user = $derived(data.user);
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{#if user}
	<div class="min-h-screen bg-slate-950 text-slate-100 lg:grid lg:grid-cols-[260px_1fr]">
		<aside
			class="border-b border-slate-800 bg-slate-950/95 px-4 py-3 backdrop-blur lg:sticky lg:top-0 lg:h-screen lg:border-r lg:border-b-0 lg:px-5 lg:py-6"
		>
			<div
				class="mx-auto flex max-w-6xl items-center justify-between lg:h-full lg:max-w-none lg:flex-col lg:items-stretch"
			>
				<div>
					<a href={resolve('/')} class="flex items-center gap-3" aria-label="Bling dashboard">
						<span
							class="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-lg font-bold text-white shadow-lg shadow-indigo-950/40"
						>
							B
						</span>
						<div>
							<p class="text-lg font-bold tracking-tight text-white">Bling</p>
							<p class="hidden text-xs text-slate-500 lg:block">Personal finance</p>
						</div>
					</a>

					<nav class="mt-4 hidden gap-2 lg:flex lg:flex-col" aria-label="Main navigation">
						<a
							href={resolve('/')}
							class="flex items-center gap-3 rounded-lg bg-slate-800 px-3 py-2.5 text-sm font-medium text-white"
						>
							<span class="text-slate-400">▦</span>
							Dashboard
						</a>
						<a
							href={resolve('/profile')}
							class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-400 transition hover:bg-slate-800/70 hover:text-white"
						>
							<span class="text-slate-500">◎</span>
							Profile
						</a>
					</nav>
				</div>

				<div class="flex items-center gap-3 lg:block">
					<a
						href={resolve('/profile')}
						class="hidden rounded-lg px-3 py-2 text-right transition hover:bg-slate-800 lg:block"
					>
						<p class="max-w-36 truncate text-sm font-medium text-slate-200">{user.name}</p>
						<p class="text-xs text-slate-500">Account settings</p>
					</a>

					<a
						href={resolve('/profile')}
						class="rounded-lg px-3 py-2 text-sm text-slate-400 transition hover:bg-slate-800 hover:text-white lg:hidden"
					>
						Profile
					</a>

					<form method="POST" action="/sign-out?/signOut" use:enhance>
						<button
							type="submit"
							class="cursor-pointer rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 transition hover:border-rose-500/50 hover:bg-rose-500/10 hover:text-rose-300"
						>
							Sign out
						</button>
					</form>
				</div>
			</div>
		</aside>

		<main class="min-h-screen px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
			<div class="mx-auto max-w-6xl">
				{@render children()}
			</div>
		</main>
	</div>
{:else}
	<div
		class="min-h-screen bg-slate-950 bg-[radial-gradient(circle_at_top,_rgba(79,70,229,0.16),_transparent_38rem)] text-slate-100"
	>
		<header class="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
			<a href={resolve('/')} class="flex items-center gap-3" aria-label="Bling home">
				<span
					class="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-base font-bold text-white"
				>
					B
				</span>
				<span class="font-bold text-white">Bling</span>
			</a>
			<nav class="flex items-center gap-4 text-sm" aria-label="Account navigation">
				<a href={resolve('/sign-in')} class="text-slate-400 transition hover:text-white">Sign in</a>
				<a
					href={resolve('/sign-up')}
					class="rounded-lg bg-indigo-600 px-3 py-2 font-medium text-white transition hover:bg-indigo-500"
				>
					Sign up
				</a>
			</nav>
		</header>
		<main class="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
			{@render children()}
		</main>
	</div>
{/if}
