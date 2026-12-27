<script>
  import { G, GEAR, canGig, sum, targets, worth } from '../lib/engine.js';
  import { gc, tintParts } from '../lib/helpers.js';

  let {
    modal = null,
    S = null,
    p = null,
    me = -1,
    host = false,
    onClose,
    onMove,
    onOfferSwap,
    onAnswerSwap,
    onAgain,
    onPickStudio,
    onSwapChange,
  } = $props();

  let dlgEl = $state(null);

  $effect(() => {
    if (!dlgEl) return;
    if (modal) {
      if (!dlgEl.open) dlgEl.showModal();
    } else if (dlgEl.open) {
      dlgEl.close();
    }
  });

  const nonDismissible = $derived(modal?.type === 'swap-ask' || modal?.type === 'replaced');

  function handleBackdrop(e) {
    if (e.target === dlgEl && !nonDismissible) onClose();
  }

  function handleCancel(e) {
    if (nonDismissible) e.preventDefault();
    else {
      e.preventDefault();
      onClose();
    }
  }
</script>

<dialog id="dlg" bind:this={dlgEl} onclick={handleBackdrop} oncancel={handleCancel}>
  {#if modal}
    {#if modal.type === 'shop'}
      <h2>Record shop</h2>
      <p>Which genre? <span class="pays">−{'\u202f'}₹2</span></p>
      <div class="opts">
        {#each G as g, i (i)}
          <button type="button" class="opt" style={gc(i)} data-shop={i} onclick={() => onMove({ id: 'shop', g: i })}>
            {g}
            <small>You have {p.rec[i]} records and {p.mix[i]} mixes</small>
          </button>
        {/each}
      </div>
      <button type="button" class="close" data-x onclick={onClose}>Never mind</button>

    {:else if modal.type === 'studio'}
      {const cap = $derived(p.up.decks ? 4 : 3)}
      {const n = $derived(sum(modal.pick))}
      <h2>Studio</h2>
      <p>Pick up to {cap} records to turn into mixes. You’ve picked {n}.</p>
      <div class="opts">
        {#each G as g, i (i)}
          <button
            type="button"
            class="opt {modal.pick[i] ? 'on' : ''}"
            style={gc(i)}
            data-pick={i}
            disabled={!p.rec[i]}
            onclick={() => onPickStudio(i)}
          >
            {g}: using {modal.pick[i]} of {p.rec[i]}
          </button>
        {/each}
        <button
          type="button"
          class="go"
          data-mix
          disabled={!n}
          onclick={() => onMove({ id: 'studio', m: modal.pick })}
        >
          Make {n || ''} {n == 1 ? 'mix' : 'mixes'}
        </button>
      </div>
      <button type="button" class="close" data-x onclick={onClose}>Never mind</button>

    {:else if modal.type === 'gig'}
      <h2>Play a gig</h2>
      <div class="opts">
        {#each S.gigs as g, i (i)}
          {#if canGig(p, g)}
            <button type="button" class="opt" data-gig={i} onclick={() => onMove({ id: 'gig', i })}>
              {g.name}
              <small>{worth(S, p, g)} fans and <span class="earns">+{'\u202f'}₹{g.cash}</span></small>
            </button>
          {/if}
        {/each}
      </div>
      <button type="button" class="close" data-x onclick={onClose}>Never mind</button>

    {:else if modal.type === 'gear'}
      <h2>Gear shop</h2>
      <p>You have ₹{p.cash}.</p>
      <div class="opts">
        {#each Object.entries(GEAR) as [k, u] (k)}
          <button
            type="button"
            class="opt"
            data-gear={k}
            disabled={Boolean(p.up[k]) || p.cash < u[2]}
            onclick={() => onMove({ id: 'gear', u: k })}
          >
            {u[0]}
            {#if p.up[k]}
              (owned)
            {:else}
              <span class="pays">−{'\u202f'}₹{u[2]}</span>
            {/if}
            <small>{u[1]}</small>
          </button>
        {/each}
      </div>
      <button type="button" class="close" data-x onclick={onClose}>Never mind</button>

    {:else if modal.type === 'usb'}
      <h2>Steal a USB</h2>
      <p>You’ll get one of their mixes at random.</p>
      <div class="opts">
        {#each targets(S, me) as j (j)}
          <button type="button" class="opt" data-usb={j} onclick={() => onMove({ id: 'usb', t: j })}>
            {S.P[j].name}
            <small>
              {S.P[j].mix
                .map((n, g) => (n ? `${n} ${G[g]}` : ''))
                .filter(Boolean)
                .join(', ')}
            </small>
          </button>
        {/each}
      </div>
      <button type="button" class="close" data-x onclick={onClose}>Never mind</button>

    {:else if modal.type === 'swap'}
      {const q = $derived(modal.sw.j != null ? S.P[modal.sw.j] : null)}
      <h2>Swap records</h2>
      <p>Offer one record for one of theirs. You get one try per turn, and it doesn’t use up crew.</p>
      <div class="opts">
        <b>With</b>
        <div class="chips">
          {#each S.P as x, j (j)}
            {#if j != me}
              <button
                type="button"
                class="opt {modal.sw.j == j ? 'on' : ''}"
                data-sj={j}
                onclick={() => onSwapChange({ j, get: null })}
              >
                {x.name}
              </button>
            {/if}
          {/each}
        </div>
        <b>You give</b>
        <div class="chips">
          {#each G as g, i (i)}
            {#if p.rec[i]}
              <button
                type="button"
                class="opt {modal.sw.give == i ? 'on' : ''}"
                style={gc(i)}
                data-sg={i}
                onclick={() => onSwapChange({ give: i })}
              >
                {g}
              </button>
            {/if}
          {/each}
        </div>
        {#if q}
          <b>You get</b>
          <div class="chips">
            {#if sum(q.rec)}
              {#each G as g, i (i)}
                {#if q.rec[i]}
                  <button
                    type="button"
                    class="opt {modal.sw.get == i ? 'on' : ''}"
                    style={gc(i)}
                    data-st={i}
                    onclick={() => onSwapChange({ get: i })}
                  >
                    {g} ({q.rec[i]})
                  </button>
                {/if}
              {/each}
            {:else}
              They have no records.
            {/if}
          </div>
        {/if}
        <button
          type="button"
          class="go"
          data-offer
          disabled={
            modal.sw.j == null ||
            modal.sw.give == null ||
            modal.sw.get == null ||
            modal.sw.give == modal.sw.get
          }
          onclick={() => onOfferSwap(modal.sw.j, modal.sw.give, modal.sw.get)}
        >
          Make the offer
        </button>
      </div>
      <button type="button" class="close" data-x onclick={onClose}>Never mind</button>

    {:else if modal.type === 'swap-ask'}
      {const o = $derived(modal.offer)}
      <h2>Swap?</h2>
      <p>
        {S.P[o.by].name} wants 1 of your {G[o.get]} records for 1 of their {G[o.give]} records.
      </p>
      <div class="opts">
        <button type="button" class="go" data-ans="y" onclick={() => onAnswerSwap(true)}>Deal</button>
        <button type="button" class="opt" data-ans="n" onclick={() => onAnswerSwap(false)}>No way</button>
      </div>

    {:else if modal.type === 'swap-result'}
      <h2>{modal.res.yes ? 'Deal' : 'No deal'}</h2>
      <p>{modal.res.text}</p>
      <div class="opts">
        <button type="button" class="go" data-x onclick={onClose}>Back to the game</button>
      </div>

    {:else if modal.type === 'inspect'}
      {const q = $derived(S.P[modal.j])}
      {#if q}
        {const gear = $derived(Object.keys(q.up))}
        <h2>{q.name}{modal.j == me ? ' (you)' : ''}</h2>
        <p><b>{q.fans}</b> fans · <b>₹{q.cash}</b> cash · <b>{q.left}</b> of {q.crew} crew left</p>
        <div class="opts inspect">
          <div>
            <b>Records ({sum(q.rec)})</b>
            <div class="chips">
              {#if sum(q.rec)}
                {#each q.rec as n, genre (genre)}
                  {#if n}
                    <span class="chip" style={gc(genre)}>{n} {G[genre]}</span>
                  {/if}
                {/each}
              {:else}
                <span class="muted">None</span>
              {/if}
            </div>
          </div>
          <div>
            <b>Mixes ({sum(q.mix)})</b>
            <div class="chips">
              {#if sum(q.mix)}
                {#each q.mix as n, genre (genre)}
                  {#if n}
                    <span class="chip" style={gc(genre)}>{n} {G[genre]}</span>
                  {/if}
                {/each}
              {:else}
                <span class="muted">None</span>
              {/if}
            </div>
          </div>
          <div>
            <b>Gear</b>
            <p>{gear.length ? gear.map((k) => GEAR[k][0]).join(', ') : 'No upgrades yet.'}</p>
          </div>
        </div>
        <button type="button" class="go" data-x onclick={onClose}>Done</button>
      {/if}

    {:else if modal.type === 'log'}
      <h2>What just happened</h2>
      <ol class="loglist">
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
      <button type="button" class="go" data-x onclick={onClose}>Done</button>

    {:else if modal.type === 'rules'}
      <h2>How it works</h2>
      <ul>
        <li>Everyone takes turns sending one crew member to a spot. Spots fill up, so order matters.</li>
        <li>Records become mixes in the studio. Gigs need mixes, not records.</li>
        <li>The strip above the gigs shows the turn order, and dots are crew left to send. On a phone, read the DJs left to right and tap any DJ to inspect them.</li>
        <li>Gigs are first come, first served.</li>
        <li>Each night one genre is hot. Gigs that need it bring 2 extra fans.</li>
        <li>You can only steal from someone level with you or ahead of you.</li>
        <li>Most fans after six nights wins. Each unused mix counts as 1 fan at the end.</li>
      </ul>
      <button type="button" class="go" data-x onclick={onClose}>Got it</button>

    {:else if modal.type === 'results'}
      {const r = $derived([...S.P].sort((a, b) => b.fans - a.fans || b.cash - a.cash))}
      {const w = $derived(me >= 0 && r[0].name === S.P[me]?.name && r[0].fans === S.P[me]?.fans)}
      <h2>{w ? 'You own this city' : `${r[0].name} takes the city`}</h2>
      <p>Unused mixes added 1 fan each. Ties go to whoever has more cash.</p>
      <div class="opts">
        {#each r as pl, i (i + ':' + pl.name)}
          <div class="opt" style="border-radius:10px;{i ? '' : '--c:var(--g3)'}">
            {i + 1}. {pl.name}, {pl.fans} fans
            <small>{pl.gigs} gigs played, {pl.spare} unused mixes</small>
          </div>
        {/each}
        {#if host}
          <button type="button" class="go" data-again onclick={onAgain}>Play again</button>
        {:else}
          <p>The host can start another one.</p>
        {/if}
      </div>
      <button type="button" class="close" data-x onclick={onClose}>Look at the board</button>

    {:else if modal.type === 'quit'}
      <h2>End this game?</h2>
      <p>Everyone goes back to the lobby.</p>
      <div class="opts">
        <button type="button" class="go" data-again onclick={onAgain}>End it</button>
      </div>
      <button type="button" class="close" data-x onclick={onClose}>Never mind</button>

    {:else if modal.type === 'replaced'}
      <h2>The game moved to another tab</h2>
      <p>You have it open twice. Use the newer tab.</p>
    {/if}
  {/if}
</dialog>
