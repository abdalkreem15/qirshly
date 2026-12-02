<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';

	interface ActionFormResult {
		error?: string;
		name?: string;
	}

	let { form }: { form: ActionFormResult | null } = $props();

	let name = $state('');
	let password = $state('');
</script>

<div class="flex min-h-[calc(100vh-88px)] items-center justify-center py-8">
	<div
		class="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 shadow-2xl shadow-black/20 backdrop-blur md:grid-cols-[0.9fr_1.1fr]"
	>
		<section
			class="relative hidden min-h-[510px] flex-col justify-between overflow-hidden border-r border-slate-800 p-8 md:flex"
		>
			<div
				class="absolute -top-24 -right-24 h-64 w-64 rounded-full bg-indigo-500/15 blur-3xl"
			></div>
			<div class="relative">
				<span
					class="inline-flex rounded-full border border-indigo-400/20 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300"
				>
					Personal finance, simplified
				</span>
			</div>
			<div class="relative">
				<h2 class="max-w-xs text-4xl leading-tight font-bold tracking-tight text-white">
					Know where every dollar goes.
				</h2>
				<p class="mt-4 max-w-sm text-sm leading-6 text-slate-400">
					Track spending, build savings, and keep your monthly budget moving in the right direction.
				</p>
			</div>
			<div class="relative flex items-center gap-3 text-xs text-slate-500">
				<span class="h-px w-8 bg-slate-700"></span>
				qirshly budget workspace
			</div>
		</section>

		<div class="p-6 sm:p-9">
			<div class="mb-8">
				<p class="text-sm font-medium text-indigo-400">Welcome back</p>
				<h1 class="mt-1 text-3xl font-bold tracking-tight text-white">Sign in to qirshly</h1>
			</div>

			{#if form?.error}
				<div
					role="alert"
					class="mb-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
				>
					{form.error}
				</div>
			{/if}

			<form method="POST" action="?/signin" use:enhance class="space-y-5">
				<div>
					<label for="signin-name" class="mb-2 block text-sm font-medium text-slate-300">
						Name
					</label>
					<input
						id="signin-name"
						type="text"
						name="name"
						bind:value={name}
						required
						placeholder="Your name"
						class="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-3 text-slate-100 transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
					/>
				</div>

				<div>
					<label for="signin-password" class="mb-2 block text-sm font-medium text-slate-300">
						Password
					</label>
					<input
						id="signin-password"
						type="password"
						name="password"
						bind:value={password}
						required
						placeholder="••••••••"
						class="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-3 text-slate-100 transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
					/>
				</div>

				<button
					type="submit"
					class="w-full cursor-pointer rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-950/30 transition hover:bg-indigo-500 active:scale-[0.99]"
				>
					Sign in
				</button>
			</form>

			<p class="mt-7 text-center text-sm text-slate-400">
				Don't have an account?
				<a
					href={resolve('/sign-up')}
					class="font-medium text-indigo-400 transition hover:text-indigo-300"
				>
					Sign up
				</a>
			</p>
		</div>
	</div>
</div>
