<script lang="ts">
	let {
		width = '100%',
		height = '1rem',
		radius = '10px',
		style = ''
	}: {
		width?: string;
		height?: string;
		radius?: string;
		style?: string;
	} = $props();
</script>

<span
	class="skel"
	style="width:{width};height:{height};border-radius:{radius};{style}"
	aria-hidden="true"
></span>
