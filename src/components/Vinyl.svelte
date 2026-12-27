<script>
  import { VINYL_SVG } from '../lib/icons.js';
  let { genre = 0, className = '', label = '' } = $props();
</script>

<span
  class="vinyl-wrap {className}"
  style="--disc-c:var(--g{genre})"
  role={label ? 'img' : undefined}
  aria-label={label || undefined}
  aria-hidden={label ? undefined : 'true'}
>
  {@html VINYL_SVG}
</span>
