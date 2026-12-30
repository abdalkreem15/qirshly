<script lang="ts">
	import type { IconName } from '#lib/icons.js';

	let { name, class: className = 'h-5 w-5' }: { name: IconName; class?: string } = $props();
</script>

<svg
	aria-hidden="true"
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="1.75"
	stroke-linecap="round"
	stroke-linejoin="round"
	class={className}
>
	{#if name === 'home'}
		<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z" />
	{:else if name === 'reports'}
		<path d="M5 20V10M12 20V4M19 20v-7" />
	{:else if name === 'recurring'}
		<path d="M4 12a8 8 0 0 1 13.7-5.6M20 12a8 8 0 0 1-13.7 5.6M17 3v4h-4M7 21v-4h4" />
	{:else if name === 'repeat'}
		<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3" />
	{:else if name === 'contact'}
		<path
			d="M4.5 6.5A2.5 2.5 0 0 1 7 4h10a2.5 2.5 0 0 1 2.5 2.5v6.8A2.5 2.5 0 0 1 17 15.8h-5.8L7 19.5v-3.7h-.1a2.5 2.5 0 0 1-2.4-2.5z"
		/>
		<path d="M8 8.8h8M8 12h5" />
	{:else if name === 'profile'}
		<circle cx="12" cy="8" r="3.5" />
		<path d="M5 20c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5" />
	{:else if name === 'plus'}
		<path d="M12 5v14M5 12h14" />
	{:else if name === 'minus'}
		<path d="M5 12h14" />
	{:else if name === 'arrow-left'}
		<path d="M19 12H5m0 0 6-6m-6 6 6 6" />
	{:else if name === 'arrow-right'}
		<path d="M5 12h14m0 0-6-6m6 6-6 6" />
	{:else if name === 'chevron-left'}
		<path d="m14.5 6-6 6 6 6" />
	{:else if name === 'chevron-right'}
		<path d="m9.5 6 6 6-6 6" />
	{:else if name === 'chevron-down'}
		<path d="m6 9.5 6 6 6-6" />
	{:else if name === 'calendar'}
		<rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
		<path d="M8 3v4M16 3v4M3.5 10h17" />
	{:else if name === 'clock'}
		<circle cx="12" cy="12" r="8.5" />
		<path d="M12 7.5V12l3 2" />
	{:else if name === 'receipt'}
		<path d="M6 3.5h12v17l-2.5-1.5-2.5 1.5-2.5-1.5L8 20.5l-2-1.2z" />
		<path d="M9 8h6M9 12h6M9 16h3" />
	{:else if name === 'edit'}
		<path d="m4 20 4.2-1 10.5-10.5a2.1 2.1 0 0 0-3-3L5.2 16zM14 7l3 3" />
	{:else if name === 'trash'}
		<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5" />
	{:else if name === 'check'}
		<path d="m5 12.5 4.3 4.3L19 6.8" />
	{:else if name === 'alert'}
		<path d="M10.3 4.3 2.8 17.5A2 2 0 0 0 4.5 20.5h15a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0z" />
		<path d="M12 9v4.5M12 17h.01" />
	{:else if name === 'info'}
		<circle cx="12" cy="12" r="9" />
		<path d="M12 11v5M12 8h.01" />
	{:else if name === 'x'}
		<path d="m6 6 12 12M18 6 6 18" />
	{:else if name === 'search'}
		<circle cx="10.5" cy="10.5" r="6.5" />
		<path d="m15.5 15.5 5 5" />
	{:else if name === 'filter'}
		<path d="M4 6h16M7 12h10M10 18h4" />
	{:else if name === 'download'}
		<path d="M12 4v11m0 0 4-4m-4 4-4-4M4 19.5h16" />
	{:else if name === 'upload'}
		<path d="M12 16V5m0 0 4 4m-4-4L8 9M4 19.5h16" />
	{:else if name === 'globe'}
		<circle cx="12" cy="12" r="9" />
		<path d="M3.5 12h17M12 3c2.6 2.5 4 5.5 4 9s-1.4 6.5-4 9c-2.6-2.5-4-5.5-4-9s1.4-6.5 4-9z" />
	{:else if name === 'sun'}
		<circle cx="12" cy="12" r="4" />
		<path
			d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"
		/>
	{:else if name === 'moon'}
		<path d="M20 15.2A8.5 8.5 0 0 1 8.8 4 8.6 8.6 0 1 0 20 15.2z" />
	{:else if name === 'monitor'}
		<rect x="3" y="4" width="18" height="13" rx="2" />
		<path d="M8 21h8M12 17v4" />
	{:else if name === 'sign-out'}
		<path d="M15 12H4m0 0 3.5-3.5M4 12l3.5 3.5M14 5h5a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-5" />
	{:else if name === 'more'}
		<circle cx="5" cy="12" r="1" fill="currentColor" stroke="none" />
		<circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
		<circle cx="19" cy="12" r="1" fill="currentColor" stroke="none" />
	{:else if name === 'wallet'}
		<path
			d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v10a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5z"
		/>
		<path d="M4 9h16M15.5 14h1.5" />
	{:else if name === 'target'}
		<circle cx="12" cy="12" r="8.5" />
		<circle cx="12" cy="12" r="4.5" />
		<circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
	{:else if name === 'pie'}
		<path d="M12 3a9 9 0 1 0 9 9h-9z" />
		<path d="M15 3.5A9 9 0 0 1 20.5 9H15z" />
	{:else if name === 'list'}
		<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
	{:else if name === 'mail'}
		<rect x="3" y="5" width="18" height="14" rx="2.5" />
		<path d="m4 7 8 6 8-6" />
	{:else if name === 'image'}
		<rect x="3" y="4" width="18" height="16" rx="2.5" />
		<circle cx="8.5" cy="9" r="1.5" />
		<path d="m4 17 5-5 4 4 2.5-2.5L20 17.5" />
	{:else if name === 'lock'}
		<rect x="4.5" y="10" width="15" height="10.5" rx="2.5" />
		<path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
	{:else if name === 'eye'}
		<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z" />
		<circle cx="12" cy="12" r="2.8" />
	{:else if name === 'eye-off'}
		<path
			d="M3 3l18 18M10.6 6.2A9.6 9.6 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3 3.8M6.3 7.3A16 16 0 0 0 2.5 12s3.5 6 9.5 6a9 9 0 0 0 3.4-.6M9.9 9.9a3 3 0 0 0 4.2 4.2"
		/>
	{:else if name === 'paperclip'}
		<path d="M21 12.5 12.5 21a5 5 0 0 1-7-7l8-8a3.5 3.5 0 0 1 5 5l-8 8a2 2 0 0 1-3-3l7-7" />
	{:else if name === 'tag'}
		<path
			d="M3.5 11V4.5a1 1 0 0 1 1-1H11l9.3 9.3a1.5 1.5 0 0 1 0 2.1l-6.4 6.4a1.5 1.5 0 0 1-2.1 0z"
		/>
		<circle cx="8" cy="8" r="1.2" />
	{:else if name === 'cart'}
		<path d="M3 4h2l2.2 10.5a1.5 1.5 0 0 0 1.5 1.2h8.7a1.5 1.5 0 0 0 1.5-1.2L20 7H6" />
		<circle cx="9" cy="20" r="1.2" />
		<circle cx="17" cy="20" r="1.2" />
	{:else if name === 'utensils'}
		<path
			d="M7 3v7m-2.5-7v4a2.5 2.5 0 0 0 5 0V3M7 10v11M16 3c-1.8 1.5-2.5 4-2.5 7 0 1.8.8 2.5 2.5 2.5h1.5V3zM17.5 12.5V21"
		/>
	{:else if name === 'car'}
		<path
			d="m5 16-1 2v2h2v-2h12v2h2v-2l-1-2M3 16v-4l2.2-5h13.6L21 12v4zM5 12h14M7.5 14h.01M16.5 14h.01"
		/>
	{:else if name === 'book'}
		<path
			d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5zM4 19a2.5 2.5 0 0 1 2.5-2.5H20"
		/>
	{:else if name === 'bag'}
		<path d="M5 8h14l1 13H4zM8.5 9V6.5a3.5 3.5 0 0 1 7 0V9" />
	{:else if name === 'briefcase'}
		<rect x="3" y="7" width="18" height="13" rx="2" />
		<path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12.5c6 2.7 12 2.7 18 0M10 13.5h4" />
	{:else if name === 'gift'}
		<rect x="3.5" y="8" width="17" height="4" rx="1" />
		<path
			d="M5 12v8.5h14V12M12 8v12.5M12 8C10.5 4.5 7 4 7 6.2S9.5 8 12 8zm0 0c1.5-3.5 5-4 5-1.8S14.5 8 12 8z"
		/>
	{:else if name === 'heart'}
		<path
			d="M20.8 5.8a5 5 0 0 0-7.1 0L12 7.5l-1.7-1.7a5 5 0 0 0-7.1 7.1L12 21l8.8-8.1a5 5 0 0 0 0-7.1z"
		/>
	{:else if name === 'coffee'}
		<path
			d="M4 8h13v6.5a4.5 4.5 0 0 1-4.5 4.5h-4A4.5 4.5 0 0 1 4 14.5zM17 9h1.5a2.5 2.5 0 0 1 0 5H17M7 3.5v1.5M11 3.5v1.5M15 3.5v1.5M3 21.5h16"
		/>
	{:else if name === 'home-spend'}
		<path d="M3 11 12 3l9 8M5.5 9.5V20h13V9.5M10 20v-5h4v5" />
	{:else if name === 'arrow-down'}
		<path d="M12 4v16m0 0 5-5m-5 5-5-5" />
	{:else if name === 'arrow-up'}
		<path d="M12 20V4m0 0 5 5m-5-5-5 5" />
	{:else if name === 'menu'}
		<path d="M4 7h16M4 12h16M4 17h16" />
	{:else if name === 'send'}
		<path d="m21 3-7.5 18-3.2-7.3L3 10.5zM21 3 10.3 13.7" />
	{/if}
</svg>
