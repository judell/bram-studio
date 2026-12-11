
document.addEventListener('click', function (e) {
  var a = e.target.closest('a.t, .s');
  if (!a) return;
  var v = document.getElementById('video');
  if (!v) return;
  e.preventDefault();
  v.currentTime = Number(a.dataset.t);
  var p = v.play();
  if (p && p.catch) p.catch(function () {});
});
(function () {
  var app = document.querySelector('.app'), split = document.querySelector('.split');
  var KEY = 'transcript-split', pct = null;
  function set(p) {
    pct = Math.min(80, Math.max(20, p));
    app.style.setProperty('--left', pct + '%');
    split.setAttribute('aria-valuenow', Math.round(pct));
  }
  try { var saved = Number(localStorage.getItem(KEY)); if (saved) set(saved); } catch (e) {}
  function save() { try { if (pct !== null) localStorage.setItem(KEY, String(pct)); } catch (e) {} }
  split.addEventListener('pointerdown', function (e) {
    split.setPointerCapture(e.pointerId); split.classList.add('drag'); e.preventDefault();
  });
  split.addEventListener('pointermove', function (e) {
    if (!split.hasPointerCapture(e.pointerId)) return;
    var r = app.getBoundingClientRect();
    set((e.clientX - r.left) / r.width * 100);
  });
  split.addEventListener('pointerup', function (e) {
    split.releasePointerCapture(e.pointerId); split.classList.remove('drag'); save();
  });
  split.addEventListener('keydown', function (e) {
    var now = pct === null ? 45 : pct;
    if (e.key === 'ArrowLeft') { set(now - 2); save(); e.preventDefault(); }
    if (e.key === 'ArrowRight') { set(now + 2); save(); e.preventDefault(); }
  });
  // Show / hide the transcript: the page's default (the project's
  // setting, data-show-transcript), unless this viewer chose otherwise on
  // this page (remembered per page address).
  var toggle = document.querySelector('.toggle'), SOLO = 'transcript-hidden:' + location.pathname;
  function solo(on) {
    app.classList.toggle('solo', on);
    toggle.textContent = on ? 'Show transcript' : 'Hide transcript';
    toggle.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  var hidden = app.dataset.showTranscript !== '1';
  try { var mine = localStorage.getItem(SOLO); if (mine !== null) hidden = mine === '1'; } catch (e) {}
  solo(hidden);
  toggle.addEventListener('click', function () {
    var on = !app.classList.contains('solo');
    solo(on);
    try { localStorage.setItem(SOLO, on ? '1' : '0'); } catch (e) {}
    cur = -1; follow();
  });
  // Follow the video: the turn it has reached is marked and put at the top
  // of the transcript, and stays there until the next turn starts.
  var v = document.getElementById('video'), left = document.querySelector('.left');
  var turns = Array.prototype.slice.call(document.querySelectorAll('.turn'));
  var times = turns.map(function (t) { return Number(t.querySelector('a.t').dataset.t); });
  var cur = -1, said = null, right = document.querySelector('.right');
  function last(list, t) {
    var k = -1, lo = 0, hi = list.length - 1;
    while (lo <= hi) { var m = (lo + hi) >> 1; if (list[m] <= t) { k = m; lo = m + 1; } else hi = m - 1; }
    return k;
  }
  function pinned() { return getComputedStyle(left).position === 'sticky'; }
  // Stacked (narrow): the video sits pinned above, so stop below it.
  function margin(el) { el.style.scrollMarginTop = pinned() ? left.offsetHeight + 'px' : '0px'; }
  function follow() {
    if (app.classList.contains('solo') || !turns.length) return;
    var t = v.currentTime + 0.05, k = last(times, t);
    if (k !== cur) {
      if (cur >= 0) turns[cur].classList.remove('now');
      cur = k;
      if (k >= 0) {
        turns[k].classList.add('now');
        margin(turns[k]);
        turns[k].scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
    }
    // The sentence being spoken, within the turn: marked; scrolled to only
    // when it has gone below the visible part of the transcript (a long
    // turn), so the text doesn't move with every sentence.
    var s = null;
    if (k >= 0) {
      var spans = turns[k].querySelectorAll('.s');
      var j = last(Array.prototype.map.call(spans, function (x) { return Number(x.dataset.t); }), t);
      s = j >= 0 ? spans[j] : null;
    }
    if (s === said) return;
    if (said) said.classList.remove('said');
    said = s;
    if (!s) return;
    s.classList.add('said');
    var r = s.getBoundingClientRect();
    var bottom = pinned() ? window.innerHeight : right.getBoundingClientRect().bottom;
    if (r.bottom > bottom) { margin(s); s.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  }
  v.addEventListener('timeupdate', follow);
  v.addEventListener('seeked', follow);
})();
