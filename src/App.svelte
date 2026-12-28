<script>
  import { onMount } from 'svelte';
  import StartScreen from './components/StartScreen.svelte';
  import TopBar from './components/TopBar.svelte';
  import TurnOrder from './components/TurnOrder.svelte';
  import GigBoard from './components/GigBoard.svelte';
  import SpotGrid from './components/SpotGrid.svelte';
  import Sidebar from './components/Sidebar.svelte';
  import KitBar from './components/KitBar.svelte';
  import Modal from './components/Modal.svelte';
  import { G, NIGHTS, sum, why } from './lib/engine.js';
  import { BLANK } from './lib/helpers.js';
  import { toggleSound, unlockAudio, warm } from './lib/music.js';
  import { IS_MULTIPLAYER, IS_ONLINE, createController, load } from './lib/net.js';

  let snap = $state({
    host: !IS_MULTIPLAYER,
    room: null,
    S: null,
    myId: 'me',
    me: -1,
    online: new Set(['me']),
    joinLink: '',
    code: '',
    netNote: '',
    replaced: false,
    hasSave: false,
    soundOn: !IS_MULTIPLAYER,
    statusOverride: null,
  });

  let playerName = $state(load('pname'));
  let modal = $state(null);
  let statusHint = $state('');

  const inGame = $derived(Boolean(snap.room && snap.room.phase === 'game' && snap.S));
  const S = $derived(snap.S);
  const p = $derived(S && snap.me >= 0 ? S.P[snap.me] || BLANK : BLANK);
  const my = $derived(Boolean(S && !S.over && S.turn == snap.me));
  const nt = $derived(S ? Math.min(S.night, NIGHTS - 1) : 0);
  const hot = $derived(S ? S.hot[nt] : 0);
  const nextHot = $derived(S && nt < NIGHTS - 1 ? S.hot[nt + 1] : -1);
  const joined = $derived(Boolean(snap.room && snap.room.seats.some((s) => s.id == snap.myId)));

  const ctrl = createController((next) => {
    snap = next;
    statusHint = next.statusOverride || '';
    if (next.event === 'lobby' || next.event === 'enter-game' || next.lostTurn) {
      if (modal?.type !== 'replaced') modal = null;
    }
    if (next.event === 'replaced') {
      modal = { type: 'replaced' };
      return;
    }
    if (next.S?.offer && next.S.offer.to == next.me) {
      if (modal?.type !== 'swap-ask') modal = { type: 'swap-ask', offer: next.S.offer };
    } else if (modal?.type === 'swap-ask') {
      modal = null;
    }
    if (next.swapResult) {
      modal = { type: 'swap-result', res: next.swapResult };
    }
    if (next.event === 'show-results') {
      modal = { type: 'results' };
    }
  });

  onMount(() => {
    ctrl.start();
    const onPointerDown = () => unlockAudio();
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      ctrl.destroy();
    };
  });

  function handleJoin(name) {
    warm();
    ctrl.join(name);
  }

  function handleCreate(name) {
    warm();
    ctrl.createRoom(name);
  }

  function handleEnter(name, code) {
    warm();
    ctrl.enterRoom(name, code);
  }

  function handleToggleSound() {
    snap.soundOn = toggleSound();
  }

  function handleMove(a) {
    modal = null;
    if (my) ctrl.send({ k: 'move', a });
  }

  function handleSpot(id) {
    if (!my || !S) return;
    const w = why(S, id);
    if (w) {
      const names = (S.used[id] || []).map((j) => S.P[j].name).join(', ');
      statusHint = w === 'Full tonight' && names ? `${w} (${names}).` : `${w}.`;
      return;
    }
    statusHint = '';
    if (id === 'shop') modal = { type: 'shop' };
    else if (id === 'studio') {
      const cap = p.up.decks ? 4 : 3;
      const pick = sum(p.rec) <= cap ? [...p.rec] : [0, 0, 0, 0];
      modal = { type: 'studio', pick };
    } else if (id === 'gig') modal = { type: 'gig' };
    else if (id === 'gear') modal = { type: 'gear' };
    else if (id === 'usb') modal = { type: 'usb' };
    else handleMove({ id });
  }

  function handlePickStudio(i) {
    if (modal?.type !== 'studio') return;
    const cap = p.up.decks ? 4 : 3;
    const pick = [...modal.pick];
    pick[i] = pick[i] >= p.rec[i] || sum(pick) >= cap ? 0 : pick[i] + 1;
    modal = { type: 'studio', pick };
  }

  function handleSwapChange(patch) {
    if (modal?.type !== 'swap') return;
    modal = { type: 'swap', sw: { ...modal.sw, ...patch } };
  }

  function handleOfferSwap(j, give, get) {
    modal = null;
    ctrl.send({ k: 'swap', j, give, get });
  }

  function handleAnswerSwap(yes) {
    modal = null;
    ctrl.send({ k: 'answer', yes });
  }

  function handleNextHint() {
    if (nextHot >= 0) statusHint = `Tomorrow: ${G[nextHot]} is hot (+2 fans).`;
  }

  function handleAgain() {
    modal = null;
    if (snap.host) ctrl.toLobby();
  }
</script>

<StartScreen
  hidden={inGame}
  bind:name={playerName}
  {joined}
  isMultiplayer={IS_MULTIPLAYER}
  isOnline={IS_ONLINE}
  code={snap.code}
  host={snap.host}
  room={snap.room}
  myId={snap.myId}
  online={snap.online}
  joinLink={snap.joinLink}
  hasSave={snap.hasSave}
  netNote={snap.netNote}
  onJoin={handleJoin}
  onCreate={handleCreate}
  onEnter={handleEnter}
  onResume={() => ctrl.resumeSolo()}
  onStart={() => ctrl.startGame()}
  onSetBots={(n) => ctrl.setBots(n)}
  onKick={(id) => ctrl.removePlayer(id)}
/>

{#if inGame && S}
  <main id="game" style="--hot:var(--g{hot})">
    <TopBar
      {nt}
      {hot}
      {nextHot}
      soundOn={snap.soundOn}
      host={snap.host}
      onToggleSound={handleToggleSound}
      onHelp={() => (modal = { type: 'rules' })}
      onQuit={() => (modal = { type: 'quit' })}
      onNext={handleNextHint}
    />
    <div id="board">
      <div id="main">
        <TurnOrder {S} />
        <GigBoard {S} {p} {my} onPlayGig={(i) => handleMove({ id: 'gig', i })} />
        <SpotGrid {S} {p} {my} onSpot={handleSpot} />
      </div>
      <Sidebar {S} onInspect={(j) => (modal = { type: 'inspect', j })} />
    </div>
    <KitBar
      {S}
      {p}
      me={snap.me}
      {my}
      host={snap.host}
      statusText={statusHint}
      onOpenLog={() => (modal = { type: 'log' })}
      onResults={() => (modal = { type: 'results' })}
      onSkip={() => S.turn != snap.me && ctrl.playForThem()}
      onOpenSwap={() => (modal = { type: 'swap', sw: {} })}
    />
  </main>
{:else}
  <main id="game" hidden></main>
{/if}

<Modal
  {modal}
  {S}
  {p}
  me={snap.me}
  host={snap.host}
  onClose={() => (modal = null)}
  onMove={handleMove}
  onPickStudio={handlePickStudio}
  onSwapChange={handleSwapChange}
  onOfferSwap={handleOfferSwap}
  onAnswerSwap={handleAnswerSwap}
  onAgain={handleAgain}
/>
