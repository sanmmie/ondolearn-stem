/*!
 * comingsoon_07 - Colorlib. No jQuery, no framework.
 * Behaviours: validate-form, countdown
 */
(function () {
  'use strict';

  /* Required-field and email checks, shown as the design's own bubbles. */
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  function fieldOk(input) {
    var v = input.value.trim();
    if (input.type === 'email' || input.name === 'email') return EMAIL.test(v);
    return v !== '';
  }
  document.querySelectorAll('.validate-form').forEach(function (form) {
    var fields = form.querySelectorAll('.validate-input .input100, .validate-input input, .validate-input textarea');
    form.addEventListener('submit', function (event) {
      var ok = true;
      fields.forEach(function (f) {
        if (fieldOk(f)) return;
        (f.closest('.validate-input') || f.parentElement).classList.add('alert-validate');
        ok = false;
      });
      if (!ok) event.preventDefault();
    });
    fields.forEach(function (f) {
      f.addEventListener('focus', function () {
        (f.closest('.validate-input') || f.parentElement).classList.remove('alert-validate');
      });
    });
  });

  /* Countdown. A target date in the past counts to "now + N days" instead,
     the rule countdown100 already used, so the demo never reads 00:00:00. */
  var COUNTDOWNS = [{"sel":".cd100","kind":"spans","cfg":{"Y":0,"M":0,"D":35,"h":18,"m":0,"s":0}}];
  var pad = function (n) { return ('0' + n).slice(-2); };
  function left(end) {
    var t = Math.max(0, end - Date.now());
    return { t: t, d: Math.floor(t / 864e5), h: Math.floor(t / 36e5) % 24,
             m: Math.floor(t / 6e4) % 60, s: Math.floor(t / 1e3) % 60 };
  }
  COUNTDOWNS.forEach(function (cd) {
    document.querySelectorAll(cd.sel).forEach(function (el) {
      if (el.querySelector('.flip-clock-wrapper')) return;   // drawn by the flip clock below
      var end;
      if (cd.kind === 'spans') {
        var c = cd.cfg;
        end = new Date(c.Y, c.M - 1, c.D, c.h, c.m, c.s).getTime();
        if (!(end > Date.now())) end = Date.now() + c.D * 864e5 + c.h * 36e5;
      } else {
        var raw = cd.date || el.getAttribute('data-date') || '';
        end = new Date(raw.replace(/-/g, '/')).getTime();
        if (!(end > Date.now())) end = Date.now() + 30 * 864e5;
      }
      function paint() {
        var r = left(end);
        if (cd.kind === 'spans') {
          var set = function (k, v) { var n = el.querySelector('.' + k); if (n) n.textContent = v; };
          set('days', r.d); set('hours', pad(r.h)); set('minutes', pad(r.m)); set('seconds', pad(r.s));
        } else {
          el.innerHTML = cd.tpl
            .replace(/%-D/g, r.d).replace(/%D/g, pad(r.d))
            .replace(/%-H/g, r.h).replace(/%H/g, pad(r.h))
            .replace(/%-M/g, r.m).replace(/%M/g, pad(r.m))
            .replace(/%-S/g, r.s).replace(/%S/g, pad(r.s))
            .replace(/%d/g, r.d % 7).replace(/%w/g, Math.floor(r.d / 7));
        }
        if (r.t <= 0) clearInterval(timer);
      }
      var timer = setInterval(paint, 1000);
      paint();
    });
  });
})();
