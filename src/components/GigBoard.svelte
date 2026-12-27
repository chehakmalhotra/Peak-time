<script>
  import { G, canGig, free, worth } from '../lib/engine.js';
  import { gc } from '../lib/helpers.js';

  let { S, p, my = false, onPlayGig } = $props();
</script>

<section>
  <h2>Gigs</h2>
  <div id="gigs">
    {#each S.gigs as g, i (i + ':' + g.name)}
      {const c = $derived(canGig(p, g))}
      {const ok = $derived(my && c && free(S, 'gig'))}
      <button
        type="button"
        class="gig {c ? 'can' : ''}"
        data-gig={i}
        disabled={!ok}
        style={gc(g.need.indexOf(Math.max(...g.need)))}
        onclick={() => onPlayGig(i)}
      >
        <h3>{g.name}</h3>
        <div class="chips">
          {#each g.need as n, genre (genre)}
            {#if n}
              <span class="chip" style={gc(genre)}>{n} {G[genre]}</span>
            {/if}
          {/each}
        </div>
        <div class="pay">
          <span><b>{worth(S, p, g)}</b> fans</span>
          <span class="earns">+{'\u202f'}₹{g.cash}</span>
        </div>
      </button>
    {/each}
  </div>
</section>
