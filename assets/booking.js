/* Calendly booking step, shown after a lead form is accepted by /api/lead.
   VectorBooking.show(container, {name, email, website, form_id, cta_page})
   loads Calendly's widget on demand, prefills name and email, and pushes
   `meeting_booked` to the dataLayer when the visitor books a time. */
(function () {
  'use strict';
  var URL_BASE = 'https://calendly.com/shahmeer-meetvector/30min';
  var SRC = 'https://assets.calendly.com/assets/external/widget.js';
  var ctx = {};
  var loading = null;

  function load() {
    if (window.Calendly) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise(function (ok, fail) {
      var s = document.createElement('script');
      s.src = SRC; s.async = true; s.onload = ok; s.onerror = fail;
      document.head.appendChild(s);
    });
    return loading;
  }

  window.addEventListener('message', function (e) {
    if (e.origin !== 'https://calendly.com' || !e.data || typeof e.data.event !== 'string') return;
    if (e.data.event === 'calendly.event_scheduled') {
      (window.dataLayer = window.dataLayer || []).push({
        event: 'meeting_booked',
        form_id: ctx.form_id || '',
        cta_page: ctx.cta_page || location.pathname
      });
    }
  });

  function fallback(el) {
    el.innerHTML = '<p class="bk-fb">The calendar didn’t load. <a href="' + URL_BASE +
      '" target="_blank" rel="noopener">Pick a time on Calendly</a>.</p>';
  }

  window.VectorBooking = {
    url: URL_BASE,
    show: function (el, opts) {
      opts = opts || {};
      ctx = opts;
      el.hidden = false;
      var url = URL_BASE + '?hide_gdpr_banner=1&a1=' + encodeURIComponent(opts.website || '');
      load().then(function () {
        if (!window.Calendly) return fallback(el);
        window.Calendly.initInlineWidget({
          url: url,
          parentElement: el,
          prefill: { name: opts.name || '', email: opts.email || '' }
        });
      }).catch(function () { fallback(el); });
    }
  };
})();
