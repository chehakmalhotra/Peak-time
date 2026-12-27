<script>
  import { SPOT_ICONS } from '../lib/icons.js';
  let { id } = $props();
</script>

{@html SPOT_ICONS[id] || ''}
