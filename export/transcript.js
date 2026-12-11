
// The address is the sentence's time: #t=<seconds>, set in place (no
// history entries, no scroll, no hashchange).
function setHash(t) {
  var h = '#t=' + t;
  if (location.hash !== h) history.replaceState(null, '', h);
}
// Each sentence is a real link (right-click, Copy Link): the span the page
// is written with becomes an anchor to its time, nothing added to the text.
// A plain click plays from it, as before; it's out of the tab order, so the
// turn times stay the keyboard's way through the page.
Array.prototype.forEach.call(document.querySelectorAll('span.s'), function (s) {
  var a = document.createElement('a');
  a.className = s.className;
  a.dataset.t = s.dataset.t;
  a.href = '#t=' + s.dataset.t;
  a.tabIndex = -1;
  // Not draggable: a drag across sentences selects their text (a range
  // address, below) instead of dragging the link.
  a.draggable = false;
  while (s.firstChild) a.appendChild(s.firstChild);
  s.parentNode.replaceChild(a, s);
});
document.addEventListener('click', function (e) {
  var a = e.target.closest('a.t, .s');
  if (!a) return;
  var v = document.getElementById('video');
  if (!v) return;
  e.preventDefault();
  // The click that ends a text selection makes a range address (below),
  // and plays nothing.
  var sel = window.getSelection();
  if (sel && !sel.isCollapsed && sel.toString().trim()) return;
  setHash(a.dataset.t);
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
  // A time cued from a link before the media could seek to it.
  var pending = null;
  function follow(at, force) {
    if (app.classList.contains('solo') || !turns.length) return;
    if (typeof at !== 'number') at = pending !== null ? pending : v.currentTime;
    var t = at + 0.05, k = last(times, t);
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
    if (!range) setHash(s.dataset.t);
    var r = s.getBoundingClientRect();
    var bottom = pinned() ? window.innerHeight : right.getBoundingClientRect().bottom;
    var top = pinned() ? left.offsetHeight : right.getBoundingClientRect().top;
    if (r.bottom > bottom || (force && r.top < top)) {
      margin(s); s.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }
  // A range: #t=<start>,<end>, the sentences from start up to end. Marked
  // (.quoted) while it holds, and the address stays the range (follow
  // doesn't rewrite it). Cued from the address, played from start, the
  // player pauses once at end (stopAt). The range goes on a click on a
  // sentence or a time, a seek out of it, or playing on past its end.
  var all = Array.prototype.slice.call(document.querySelectorAll('.s'));
  var range = null, stopAt = null, prevT = 0;
  // Play the passage: shown above the player when a range address opens
  // and the browser won't start sound for a viewer who hasn't clicked yet
  // (every browser's autoplay rule), so the passage is one click away.
  var playq = document.createElement('button');
  playq.type = 'button';
  playq.className = 'playq';
  playq.hidden = true;
  v.parentNode.insertBefore(playq, v);
  playq.addEventListener('click', function () {
    if (!range) return;
    stopAt = range.b;
    v.currentTime = range.a;
    var p = v.play();
    if (p && p.catch) p.catch(function () {});
  });
  v.addEventListener('play', function () { playq.hidden = true; });
  function clock(x) {
    x = Math.round(x);
    return Math.floor(x / 60) + ':' + ('0' + x % 60).slice(-2);
  }
  function setRange(r, stop) {
    playq.hidden = true;
    all.forEach(function (s) { s.classList.remove('quoted'); });
    range = r; stopAt = r && stop ? r.b : null;
    if (!r) return;
    all.forEach(function (s) {
      var t = Number(s.dataset.t);
      if (t >= r.a && t < r.b) s.classList.add('quoted');
    });
    var h = '#t=' + r.a + ',' + r.b;
    if (location.hash !== h) history.replaceState(null, '', h);
  }
  // The stop, checked each frame while playing toward it: timeupdate comes
  // only about four times a second, late enough to say the next word.
  function watch() {
    if (stopAt === null || v.paused) return;
    if (v.currentTime >= stopAt - 0.1) { v.pause(); stopAt = null; return; }
    requestAnimationFrame(watch);
  }
  v.addEventListener('play', function () { requestAnimationFrame(watch); });
  v.addEventListener('timeupdate', function () {
    var t = v.currentTime;
    if (range && stopAt === null && prevT < range.b && t >= range.b) setRange(null);
    prevT = t;
    follow();
  });
  v.addEventListener('seeked', function () {
    pending = null;
    var t = v.currentTime;
    prevT = t;
    if (range && (t < range.a - 0.05 || t >= range.b)) setRange(null);
    follow();
  });
  document.addEventListener('click', function (e) {
    var sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim()) return;
    if (e.target.closest('a.t, .s')) setRange(null);
  });
  // Selecting text makes a range address: the sentences the selection
  // touches, from the first one's start to the start of the one after the
  // last (the media's end after the last sentence). A mouse selection plays
  // the range and stops at its end; a keyboard one (Shift+arrows, a key at
  // a time) cues it, so each key doesn't start it over.
  function fromSelection(e) {
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount || sel.isCollapsed || !sel.toString().trim()) return;
    var r = sel.getRangeAt(0);
    var hit = all.filter(function (s) {
      var sr = document.createRange();
      sr.selectNodeContents(s);
      // START_TO_END: the selection's end against the sentence's start;
      // END_TO_START: the selection's start against the sentence's end.
      return r.compareBoundaryPoints(Range.START_TO_END, sr) > 0 &&
             r.compareBoundaryPoints(Range.END_TO_START, sr) < 0;
    });
    if (!hit.length) return;
    var next = all[all.indexOf(hit[hit.length - 1]) + 1];
    var a = Number(hit[0].dataset.t);
    var b = next ? Number(next.dataset.t) : (isFinite(v.duration) ? Math.round(v.duration * 100) / 100 : null);
    if (b === null || b <= a) return;
    setRange({ a: a, b: b }, true);
    pending = null;
    v.currentTime = a;
    if (e.type === 'mouseup') {
      var p = v.play();
      if (p && p.catch) p.catch(function () {});
    } else {
      v.pause();
    }
  }
  right.addEventListener('mouseup', fromSelection);
  right.addEventListener('keyup', fromSelection);
  // A #t=<seconds> address: cue the player there, paused, and mark and
  // show that turn and sentence. A #t=<start>,<end> address cues at start,
  // marks the range, and plays it to its end if the browser allows.
  function cue() {
    var m = /^#t=(\d+(?:\.\d+)?)(?:,(\d+(?:\.\d+)?))?$/.exec(location.hash);
    if (!m) return;
    var t = Number(m[1]);
    var end = m[2] !== undefined ? Number(m[2]) : null;
    var isRange = end !== null && end > t;
    setRange(isRange ? { a: t, b: end } : null, true);
    v.pause();
    // A range plays when the page opens, if the browser lets it (one the
    // viewer has played sound on before often does); refused, it stays
    // cued and Play the passage shows.
    function start() {
      if (!isRange) return;
      var p = v.play();
      if (p && p.catch) p.catch(function () {
        if (!range) return;
        playq.textContent = '\u25B6 Play the passage (' + clock(range.a) + '\u2013' + clock(range.b) + ')';
        playq.hidden = false;
      });
    }
    if (v.readyState < 1) {
      pending = t;
      v.addEventListener('loadedmetadata', function () {
        if (pending === null) return;
        v.currentTime = pending;
        start();
      }, { once: true });
    } else {
      pending = null;
      v.currentTime = t;
      start();
    }
    cur = -1; said && said.classList.remove('said'); said = null;
    follow(t, true);
  }
  window.addEventListener('hashchange', cue);
  cue();
})();
