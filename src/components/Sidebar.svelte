<script>
  import { G, sum } from '../lib/engine.js';
  import { GN, PC, gc, init, tintParts } from '../lib/helpers.js';

  let { S, onInspect } = $props();

  const ranked = $derived(S.P.map((q, j) => ({ q, j })).sort((a, b) => b.q.fans - a.q.fans));
</script>

<aside>
  <section>
    <h2>Leaderboard</h2>
    <div id="djs">
      {#each ranked as { q, j } (j)}
        {const o = $derived((j - S.first + S.P.length) % S.P.length)}
        {const cls = $derived(S.over ? '' : j == S.turn ? 'now' : q.left ? '' : 'out')}
        {const recCount = $derived(sum(q.rec))}
        {const mixCount = $derived(sum(q.mix))}
        {const ups = $derived(Object.keys(q.up))}
        <button
          type="button"
          class="dj o{o} {cls}"
          data-dj={j}
          style="--p:{PC[j]};--o:{o}"
          aria-label="{q.name}: {q.fans} fans, tap for details"
          onclick={() => onInspect(j)}
        >
          <span class="face">{init(q.name)}</span>
          <b>{q.name}</b>
          <div class="fan">{q.fans}<small> fans</small></div>
          <div class="more">
            <span class="x">₹{q.cash}</span>
            <span class="x">{recCount} record{recCount == 1 ? '' : 's'}</span>
            {#if mixCount}
              <span class="chips">
                <span class="x ml">Mixes</span>
                {#each q.mix as n, genre (genre)}
                  {#if n}
                    <span
                      class="chip"
                      style={gc(genre)}
                      title="{n} {G[genre]}"
                      aria-label="{n} {G[genre]}"
                    >
                      {n}
                    </span>
                  {/if}
                {/each}
              </span>
            {/if}
            {#if ups.length}
              <span class="x">Has {ups.map((k) => GN[k]).join(', ')}</span>
            {/if}
          </div>
        </button>
      {/each}
    </div>
  </section>
  <section id="logs">
    <h2>What just happened</h2>
    <ol id="log" aria-live="polite">
      {#if S.log.length}
        {#each S.log as line, i (i + ':' + line)}
          <li>
            {#each tintParts(line) as part}
              {#if part.pay != null}
                <span class="pays">−{'\u202f'}₹{part.pay}</span>
              {:else if part.earn != null}
                <span class="earns">+{'\u202f'}₹{part.earn}</span>
              {:else}
                {part.t}
              {/if}
            {/each}
          </li>
        {/each}
      {:else}
        <li>Night one. Send someone out.</li>
      {/if}
    </ol>
  </section>
</aside>
