<script>
  import { G, sum } from '../lib/engine.js';
  import { PC, gc, tintParts } from '../lib/helpers.js';

  let {
    S,
    p,
    me = -1,
    my = false,
    host = false,
    statusText = '',
    onOpenLog,
    onResults,
    onSkip,
    onOpenSwap,
  } = $props();

  const latest = $derived(S.log[0] || 'Night one. Send someone out.');
  const prompt = $derived(
    statusText ||
      (S.over
        ? 'That’s a wrap.'
        : my
          ? S.offer
            ? `Waiting for ${S.P[S.offer.to].name} to answer…`
            : 'Your move. Pick a spot.'
          : `${me < 0 ? 'You’re watching. ' : ''}${S.P[S.turn].name} is moving…`),
  );
  const canSwapNow = $derived(my && !S.swapped && sum(p.rec) > 0);
</script>

<div id="kit" class={my ? 'mine' : ''} style="--p:{PC[S.over ? 0 : S.turn]}">
  <div id="say">
    <div class="txt">
      <span>{prompt}</span>
      <button type="button" class="logbtn" data-log aria-label="View recent activity" onclick={onOpenLog}>
        <span class="logtxt">
          {#each tintParts(latest) as part}
            {#if part.pay != null}
              <span class="pays">−{'\u202f'}₹{part.pay}</span>
            {:else if part.earn != null}
              <span class="earns">+{'\u202f'}₹{part.earn}</span>
            {:else}
              {part.t}
            {/if}
          {/each}
        </span>
        <span class="logmore">Log</span>
      </button>
    </div>
    {#if S.over}
      <button type="button" class="go" id="res" onclick={onResults}>See results</button>
    {:else if host && !my && !S.P[S.turn].bot}
      <button type="button" class="quiet" id="skip" onclick={onSkip}>Play for them</button>
    {/if}
  </div>
  <div class="stats">
    <span><b>{p.fans}</b> fans</span>
    <span><b>₹{p.cash}</b> cash</span>
    <span><b>{p.left}</b> crew left</span>
  </div>
  <div class="row">
    {#each G as g, i (i)}
      <div class="gen" style={gc(i)}>
        <b>{g}</b>
        <span>{p.rec[i]} rec</span>{' '}<span>{p.mix[i]} mix</span>
      </div>
    {/each}
    <button
      type="button"
      id="swap"
      title="Swap a record with a rival"
      disabled={!canSwapNow}
      onclick={onOpenSwap}
    >
      Swap
    </button>
  </div>
</div>
