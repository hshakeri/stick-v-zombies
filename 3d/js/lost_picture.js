// A phone short of memory can take the 3D picture away from a page. The game stops until it
// is back: nobody is hit in the dark. Three.js redraws everything by itself afterwards.
const HELP_AFTER = 3500; // ms until the note offers another way

export function guardPicture(game, canvas, doc = globalThis.document) {
  if (!canvas?.addEventListener || !doc?.createElement) return;
  let note = null;
  let timer = 0;

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); // the browser may give it back
    if (game.state === 'PLAYING') game.pauseGame();
    game.pictureLost = true;
    if (!note) {
      note = doc.createElement('div');
      note.id = 'lost-picture';
      note.setAttribute('role', 'alert');
      note.innerHTML = '<b>The 3D picture went away</b><p>The game waits. It should be back in a moment.</p><span hidden><a href="">Load again</a><a href="../index.html">Play in 2D</a></span>';
      doc.getElementById('game-container')?.appendChild(note);
    }
    note.hidden = false;
    note.querySelector('span').hidden = true;
    clearTimeout(timer);
    timer = setTimeout(() => { note.querySelector('span').hidden = false; }, HELP_AFTER);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(timer);
    game.pictureLost = false;
    if (note) note.hidden = true;
  });
}
