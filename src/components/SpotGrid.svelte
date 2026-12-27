<script>
  import SvgIcon from './SvgIcon.svelte';
  import { SPOTS, slotsOf, why } from '../lib/engine.js';
  import { PC, init, spotSummary } from '../lib/helpers.js';

  let { S, p, my = false, onSpot } = $props();
</script>

<section>
  <h2>Send your crew</h2>
  <div id="spots">
    {#each SPOTS as [id, n] (id)}
      {const u = $derived(S.used[id] || [])}
      {const k = $derived(slotsOf(S, id))}
      {const slotCount = $derived(k > 9 ? u.length + 1 : k)}
      {const disabled = $derived(!my || Boolean(why(S, id)))}
      <button
        type="button"
        class="spot"
        data-spot={id}
        aria-disabled={disabled}
        onclick={() => onSpot(id)}
      >
        <SvgIcon {id} />
        <h3>{n}</h3>
        <p>
          {#each spotSummary(id, p) as part}
            {#if part.pay != null}
              <span class="pays">−{'\u202f'}₹{part.pay}</span>
            {:else if part.earn != null}
              <span class="earns">+{'\u202f'}₹{part.earn}</span>
            {:else}
              {part.t}
            {/if}
          {/each}
        </p>
        <div class="slots">
          {#each Array(slotCount) as _, j (j)}
            {#if j < u.length}
              <span class="slot on" style="--p:{PC[u[j]]}" title={S.P[u[j]].name}>
                {init(S.P[u[j]].name)}
              </span>
            {:else}
              <span class="slot"></span>
            {/if}
          {/each}
        </div>
      </button>
    {/each}
  </div>
</section>
