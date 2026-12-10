// input.js — keyboard turns only. Arrows/WASD move or strike, Q/E spend the
// tool in that hand, Z/X ready a pack tool (costing the turn), M the pass
// map, . wait, R a new seed. Mouse clicks ready hands too.

export function bindInput(onAction, onView, onRestart) {
  const moves = {
    ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
    w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
    k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  };
  addEventListener('keydown', (ev) => {
    const key = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    if (moves[key]) { ev.preventDefault(); onAction({ type: 'move', dx: moves[key][0], dy: moves[key][1] }); }
    else if (key === 'q') onAction({ type: 'use', hand: 0 });
    else if (key === 'e') onAction({ type: 'use', hand: 1 });
    else if (key === 'z') onAction({ type: 'cycle', hand: 0 });
    else if (key === 'x') onAction({ type: 'cycle', hand: 1 });
    else if (key === '.') onAction({ type: 'wait' });
    else if (key === 'm') onView('map');
    else if (key === 'r') onRestart();
  });
  document.getElementById('panel').addEventListener('click', (ev) => {
    const hand = ev.target.closest('.hand');
    if (hand) onAction({ type: 'use', hand: [...hand.parentNode.children].indexOf(hand) });
  });
}
