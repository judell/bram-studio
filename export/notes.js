
(function () {
  // Click or tap the ⓘ to open its note, Escape or a click elsewhere to
  // close it. Capture phase, so a click here never reaches the sentence's
  // click-to-play. The popup is kept inside the window.
  function place(nw) {
    var p = nw.querySelector('.np');
    p.style.left = '0px';
    var r = p.getBoundingClientRect(), shift = 0, w = document.documentElement.clientWidth;
    if (r.right > w - 8) shift = w - 8 - r.right;
    if (r.left + shift < 8) shift = 8 - r.left;
    p.style.left = shift + 'px';
  }
  function close(except) {
    document.querySelectorAll('.nw.open').forEach(function (n) {
      if (n === except) return;
      n.classList.remove('open');
      n.querySelector('.ni').setAttribute('aria-expanded', 'false');
    });
  }
  document.addEventListener('click', function (e) {
    var nw = e.target.closest('.nw');
    close(nw);
    if (!nw) return;
    e.stopPropagation();
    if (e.target.closest('.np')) return;
    var on = !nw.classList.contains('open');
    nw.classList.toggle('open', on);
    nw.querySelector('.ni').setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) place(nw);
  }, true);
  document.addEventListener('mouseover', function (e) {
    var nw = e.target.closest('.nw');
    if (nw) place(nw);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(null); });
})();
