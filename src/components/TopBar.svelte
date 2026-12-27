<script>
  import Vinyl from './Vinyl.svelte';
  import { G, NIGHTS } from '../lib/engine.js';

  let {
    nt = 0,
    hot = 0,
    nextHot = -1,
    soundOn = false,
    host = false,
    onToggleSound,
    onHelp,
    onQuit,
    onNext,
  } = $props();
</script>

<header id="top">
  <div id="stage">
    <Vinyl genre={hot} className="stage-disc" />
    <div class="stage-main">
      <div class="big">{G[hot]} is hot</div>
      <p class="stage-sub">
        <span class="nt-long">Night {nt + 1} of {NIGHTS}</span><span class="nt-short">N{nt + 1}/{NIGHTS}</span><span class="xt">. {G[hot]} gigs get 2 extra fans.</span>
        {#if nextHot >= 0}
          <button
            type="button"
            class="nx-inline"
            style="--c:var(--g{nextHot})"
            aria-label="Tomorrow: {G[nextHot]}"
            onclick={onNext}
          >
            Next: {G[nextHot]}
          </button>
        {/if}
      </p>
    </div>
    <button
      type="button"
      class="nx"
      data-next
      hidden={nextHot < 0}
      title={nextHot >= 0 ? `Tomorrow: ${G[nextHot]}` : ''}
      aria-label={nextHot >= 0 ? `Tomorrow: ${G[nextHot]}` : ''}
      onclick={onNext}
    >
      <Vinyl genre={nextHot >= 0 ? nextHot : 0} label={nextHot >= 0 ? `Tomorrow: ${G[nextHot]}` : ''} />
      <span>Tomorrow<br />{nextHot >= 0 ? G[nextHot] : ''}</span>
    </button>
  </div>
  <div class="btns">
    <button type="button" class="quiet" id="snd" onclick={onToggleSound}>
      {soundOn ? 'Sound on' : 'Sound off'}
    </button>
    <button type="button" class="quiet" id="help" onclick={onHelp}>Rules</button>
    <button type="button" class="quiet" id="quit" hidden={!host} onclick={onQuit}>Restart</button>
  </div>
</header>
