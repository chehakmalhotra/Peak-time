<script>
  import { PC } from '../lib/helpers.js';
  let { S } = $props();

  const order = $derived.by(() => {
    const N = S.P.length;
    const nx = S.P.map((_, k) => (S.turn + k + 1) % N).find((j) => S.P[j].left > 0 && j != S.turn);
    return S.P.map((_, k) => (S.first + k) % N).map((j) => {
      const q = S.P[j];
      const cls = S.over ? '' : j == S.turn ? 'up' : !q.left ? 'done' : j == nx ? 'next' : '';
      return { j, q, cls };
    });
  });
</script>

<ol id="order" aria-label="Turn order">
  {#each order as { j, q, cls } (j)}
    <li
      class={cls}
      style="--p:{PC[j]}"
      aria-current={cls == 'up' ? 'step' : undefined}
      title="{q.name}: {q.left} crew left"
    >
      <span class="nm">{q.name}</span>
      <span class="left">
        {#each Array(q.left) as _, i (i)}
          <i></i>
        {/each}
      </span>
    </li>
  {/each}
</ol>
