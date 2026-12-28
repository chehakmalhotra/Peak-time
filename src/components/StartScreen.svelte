<script>
  import { HERO_SVG } from '../lib/icons.js';
  import { qrSvg } from '../lib/helpers.js';
  import { MAX_PLAYERS } from '../lib/net.js';

  let {
    hidden = false,
    name = $bindable(''),
    joined = false,
    isMultiplayer = false,
    isOnline = false,
    code = '',
    host = true,
    room = null,
    myId = 'me',
    online = new Set(),
    joinLink = '',
    hasSave = false,
    netNote = '',
    onJoin,
    onCreate,
    onEnter,
    onResume,
    onStart,
    onSetBots,
    onKick,
  } = $props();

  const people = $derived(room ? room.seats.length : 0);
  const choices = $derived(
    Array.from({ length: MAX_PLAYERS }, (_, n) => n).filter(
      (n) => n + people <= MAX_PLAYERS && n + people > 1,
    ),
  );
  const lobbyVisible = $derived(Boolean(room) && (joined || (host && isMultiplayer)));
  const atHome = $derived(isOnline && !code); // online, and not in a room yet
  const showLink = $derived(isMultiplayer && (host || isOnline));
  const qrMarkup = $derived(showLink ? qrSvg(joinLink) : '');
  let typedCode = $state('');
  let copied = $state(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(joinLink);
      copied = true;
      setTimeout(() => (copied = false), 2000);
    } catch {}
  }
</script>

<main id="start" {hidden}>
  <div class="art" id="art">{@html HERO_SVG}</div>
  <div class="wrap">
    <div>
      <h1>Peak Time</h1>
      <p style="max-width: 60ch; margin-top: 10px">
        You’re one of a few DJs fighting over the same city. You have six nights to end up with the most
        fans.
      </p>
    </div>
    <ol class="how">
      <li><b>Dig records</b>Grab records in four genres.</li>
      <li><b>Make mixes</b>Take them to the studio.</li>
      <li><b>Play gigs</b>Trade mixes for fans before someone grabs your slot.</li>
    </ol>
    <form
      id="setup"
      onsubmit={(e) => {
        e.preventDefault();
        if (!atHome) onJoin(name);
        else if (typedCode.trim()) onEnter(name, typedCode);
        else onCreate(name);
      }}
    >
      <label for="nm">
        Your DJ name
        <input
          type="text"
          id="nm"
          maxlength="14"
          autocomplete="off"
          placeholder="DJ You"
          bind:value={name}
        />
      </label>
      {#if atHome}
        <label for="code">
          Got a code?
          <input
            type="text"
            id="code"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck="false"
            placeholder="ABCDE"
            bind:value={typedCode}
          />
        </label>
      {/if}
      <button class="go" id="play" type="submit">
        {atHome
          ? typedCode.trim()
            ? 'Join the room'
            : 'Create a room'
          : joined
            ? 'Change name'
            : isMultiplayer
              ? 'Join the game'
              : 'Play'}
      </button>
      <button
        class="quiet"
        id="resume"
        type="button"
        hidden={isMultiplayer || joined || !hasSave}
        onclick={onResume}
      >
        Resume last game
      </button>
    </form>

    <div id="lobby" hidden={!lobbyVisible}>
      {#if room}
        <div>
          <h2>{joined ? 'You’re in' : 'Waiting for players'}</h2>
          <ul>
            {#each room.seats as s (s.id)}
              {const away = $derived(host && !online.has(s.id) ? ' (away)' : '')}
              <li>
                {s.name}{s.id == myId ? ' (you)' : away}
                {#if host && s.id != myId}
                  <button
                    class="kick"
                    type="button"
                    data-kick={s.id}
                    aria-label="Remove {s.name}"
                    onclick={() => onKick(s.id)}
                  >
                    ×
                  </button>
                {/if}
              </li>
            {/each}
            {#each Array(room.bots) as _, bi (bi)}
              <li style="opacity:.6">Bot</li>
            {/each}
          </ul>
          {#if host}
            <div class="row2">
              <fieldset>
                <legend>Bots</legend>
                <div class="pick">
                  {#each choices as n (n)}
                    <button
                      type="button"
                      class="quiet botn"
                      data-bots={n}
                      aria-pressed={n == room.bots}
                      onclick={() => onSetBots(n)}
                    >
                      {n}
                    </button>
                  {/each}
                </div>
              </fieldset>
              <button
                type="button"
                class="go"
                id="startg"
                disabled={!people}
                onclick={onStart}
              >
                Start the night
              </button>
            </div>
          {:else}
            <p>The game starts when the host taps Start.</p>
          {/if}
        </div>
        {#if showLink}
          <div class="qr">
            {#if isOnline}
              Send this link to your friends<br /><b>{joinLink}</b>
              <button type="button" class="go" id="copy" onclick={copyLink}>{copied ? 'Copied' : 'Copy link'}</button>
              {@html qrMarkup}
            {:else}
              {@html qrMarkup}
              Friends on your Wi-Fi scan this or open<br /><b>{joinLink}</b>
            {/if}
          </div>
        {/if}
      {/if}
    </div>

    <p id="net" role="status">{netNote}</p>
  </div>
</main>
