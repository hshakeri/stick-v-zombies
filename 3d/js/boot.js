// Runs before the game's own files (a plain script, on both title screens). It says that
// they are on the way, says so when they do not arrive, and on the 3D page looks first
// whether this device can draw in 3D at all: if not, it offers the 2D edition instead of
// a title without buttons. css/boot.css has the looks.
(function boot() {
  var note = document.getElementById('boot');
  if (!note) return;
  var needs3D = document.currentScript && document.currentScript.hasAttribute('data-3d');
  var SLOW = 14000; // ms until it is no longer just slow

  function say(title, text, links) {
    note.className = 'stuck';
    note.innerHTML = '<b></b><p></p>';
    note.querySelector('b').textContent = title;
    note.querySelector('p').textContent = text;
    links.forEach(function add(link) {
      var a = document.createElement('a');
      a.textContent = link[0];
      a.href = link[1];
      note.appendChild(a);
    });
  }
  function ready() { return Boolean(document.querySelector('#title-screen.menu-ready')); }

  if (needs3D) {
    var gl = null;
    try {
      gl = document.createElement('canvas').getContext('webgl2');
    } catch (e) { /* the same as none */ }
    if (!gl) {
      window.__no3D = true; // game3d.js leaves it at that
      say('No 3D on this device', 'The same campaign runs in 2D, with the progress you have.', [['Play in 2D', '../index.html'], ['Try again', location.href]]);
      return;
    }
    var spare = gl.getExtension('WEBGL_lose_context');
    if (spare) spare.loseContext();
  }

  var again = [['Load again', location.href]];
  window.addEventListener('error', function failed(e) {
    var from = e.target;
    if (from && from.tagName === 'SCRIPT' && !ready()) say('Part of the game did not arrive', 'That is usually the connection.', again);
  }, true);
  setTimeout(function late() {
    if (!ready()) say('This takes longer than it should', 'It may still come. Or fetch it again.', again);
  }, SLOW);
}());
