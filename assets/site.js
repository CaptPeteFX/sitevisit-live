// Sitevisit.us site script: menu, sample comparison, tabs, step demo, videos, login menu, text/call panel, booking hook.

// ---- Plugin settings: paste account values here to switch them on ----
const SV = {
  calendly: '',   // e.g. 'https://calendly.com/sitevisit/site-walk'  (inline booking on /contact/#book)
  tawkTo: '',     // e.g. '64ab.../1h2c...'  (tawk.to property/widget id; replaces the built-in text panel)
};

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Mobile menu
(() => {
  const bar = document.querySelector('.masthead');
  const btn = bar && bar.querySelector('.menu-btn');
  if (!btn) return;
  const set = open => { bar.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', () => set(!bar.classList.contains('open')));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && bar.classList.contains('open')) { set(false); btn.focus(); } });
  document.addEventListener('click', e => { if (!bar.contains(e.target)) set(false); });
})();

// Sample report: send every recommendation out to bid at once, or choose which items go
(() => {
  const box = document.querySelector('.recs');
  if (!box) return;
  const boxes = [...box.querySelectorAll('.recs-list input')];
  const out = box.querySelector('.recs-out');
  const update = () => {
    const pick = box.querySelector('input[name=recs-mode]:checked').value === 'pick';
    const n = boxes.filter(b => b.checked).length;
    out.textContent = !pick ? `All ${boxes.length} items go out to bid as one job.`
      : n ? `${n} of ${boxes.length} items go out to bid.` : 'Pick at least one item to send out to bid.';
  };
  box.querySelectorAll('input[name=recs-mode]').forEach(r => r.addEventListener('change', () => {
    const pick = r.value === 'pick';
    boxes.forEach(b => { b.disabled = !pick; if (!pick) b.checked = true; });
    update();
  }));
  boxes.forEach(b => b.addEventListener('change', update));
})();

// Sample comparison sheet. Every comparison is labeled as a sample.
const BIDS = {
  hvac: { name: 'HVAC', href: '/services/hvac/',
    job: 'RTU-3 replacement, AHU-2 repair, RTU-1/2 service', where: '3-story office building',
    rows: [['A', 'Crane and rigging excluded', '$46,300', 1], ['B', 'Crane included, every part priced, 2-year labor warranty', '$49,850', 0], ['C', 'Anchorage and AHU-2 repair not priced', '$41,700', 1]] },
  electrical: { name: 'Electrical', href: '/services/electrical/',
    job: 'Generator transfer switch replacement', where: '180-room hotel',
    rows: [['A', 'Temporary power included, 14-week lead time', '$41,800', 0], ['B', 'Temporary power excluded', '$38,900', 1], ['C', 'Temporary power included, 10-week lead time', '$44,200', 0], ['D', 'Permit and inspection not priced', '$36,400', 1]] },
  plumbing: { name: 'Plumbing', href: '/services/plumbing/',
    job: 'Domestic water riser replacement', where: '20-story condominium',
    rows: [['A', 'Wall and ceiling restoration as an allowance only', '$186,000', 1], ['B', 'Full patch, texture and paint included', '$204,500', 0], ['C', 'Unit entries and notices not priced', '$171,300', 1], ['D', 'Full restoration, phased by stack', '$198,700', 0]] },
  elevators: { name: 'Elevators', href: '/services/elevators/',
    job: 'Controller modernization, 2 cars', where: 'Office building',
    rows: [['A', 'Proprietary controller: one company can service it', '$312,000', 1], ['B', 'Non-proprietary controller, 16-week lead time', '$289,500', 0], ['C', 'Cab finishes excluded from scope item 9', '$301,800', 1]] },
  misc: { name: 'Misc', href: '/services/misc/',
    job: 'Exterior painting and stucco repair', where: '6-story condominium',
    rows: [['A', 'Stucco repair as an allowance only', '$148,000', 1], ['B', 'Stucco repair by unit price, 5-year warranty', '$162,400', 0], ['C', 'Balcony railings not priced', '$139,500', 1]] },
};

// One bid row; build-pages.py bid_row() writes the same markup for the first paint.
const bidRow = ([l, note, price, gap], top) =>
  `<li class="bid${gap ? ' gap' : ''}"><span class="who">Contractor ${l}</span><span class="what">${note}${gap ? '<em class="chip">Gap flagged</em>' : ''}</span>` +
  `<b class="price num">${price}</b><span class="bar" style="--w:${Math.round(100 * +price.replace(/\D/g, '') / top)}%" aria-hidden="true"></span></li>`;

(() => {
  const sheet = document.querySelector('.sheet[data-compare]');
  if (!sheet) return;
  const $ = s => sheet.querySelector(s);
  const ar = $('.more .ar') ? $('.more .ar').outerHTML : '';
  let timer = 0;
  const fill = key => {
    const d = BIDS[key];
    const top = Math.max(...d.rows.map(r => +r[2].replace(/\D/g, '')));
    $('.job').textContent = `${d.name}: ${d.job}`;
    $('.where').textContent = `Sample comparison · ${d.where}`;
    $('.s-sent').textContent = d.rows.length;
    $('.s-in').textContent = `${d.rows.length} of ${d.rows.length}`;
    $('.s-gaps').textContent = d.rows.filter(r => r[3]).length;
    $('.bids').innerHTML = d.rows.map(r => bidRow(r, top)).join('');
    const more = $('.more');
    if (more) { more.href = d.href; more.innerHTML = `${d.name} bids in detail ${ar}`; }
  };
  const btns = [...sheet.querySelectorAll('[data-trade]')];
  const choose = (b, animate) => {
    btns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    clearTimeout(timer);
    if (!animate || reduce) { fill(b.dataset.trade); return; }
    sheet.classList.add('switching');
    timer = setTimeout(() => { fill(b.dataset.trade); sheet.classList.remove('switching'); }, 180);
  };
  btns.forEach((b, i) => {
    b.addEventListener('click', () => {
      choose(b, true);
      const live = document.getElementById('compare-live');
      if (live) live.textContent = `Showing the ${BIDS[b.dataset.trade].name} sample comparison.`;
    });
    b.addEventListener('keydown', e => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return; e.preventDefault();
      const n = btns[(i + d + btns.length) % btns.length]; n.focus(); n.click();
    });
  });
  // ?trade=electrical (etc.) opens the sheet on that trade
  const want = new URLSearchParams(location.search).get('trade');
  const pick = want && btns.find(b => b.dataset.trade === want);
  if (pick) choose(pick, false);
})();

// Tabs: sample documents on Home, the forms on /contact/ (?form=...) and the portals on /login/ (?as=...)
(() => {
  const param = location.pathname.startsWith('/login') ? 'as' : 'form';
  document.querySelectorAll('[role=tablist]').forEach(list => {
    const tabs = [...list.querySelectorAll('[role=tab]')];
    const key = t => t.id.replace(/^(tab|dt)-/, '');
    const select = (t, focus) => tabs.forEach(x => {
      const on = x === t;
      x.setAttribute('aria-selected', String(on));
      x.tabIndex = on ? 0 : -1;
      document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
      if (on && focus) x.focus();
    });
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => {
        select(t);
        if (list.classList.contains('formtabs')) history.replaceState(null, '', i ? `?${param}=${key(t)}${location.hash}` : location.pathname + location.hash);
      });
      t.addEventListener('keydown', e => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return; e.preventDefault();
        const n = tabs[(i + d + tabs.length) % tabs.length]; n.click(); n.focus();
      });
    });
    const want = new URLSearchParams(location.search).get(param);
    const pick = want && tabs.find(t => key(t) === want);
    if (pick && list.classList.contains('formtabs')) select(pick);
  });
})();

// The four-step demo on Home: advances on its own while in view, unless reduced motion or the visitor takes over.
(() => {
  const demo = document.querySelector('[data-demo]');
  if (!demo) return;
  const btns = [...demo.querySelectorAll('.demo-steps button')];
  const panes = [...demo.querySelectorAll('.pane')];
  const DWELL = 4200;
  const st = demo.querySelector('.win-st'), stx = st ? st.dataset.st.split('|') : [];
  let cur = 0, timer = 0, auto = !reduce, seen = false;
  const show = i => {
    cur = i;
    btns.forEach((b, j) => { b.setAttribute('aria-pressed', String(j === i)); b.classList.toggle('done', j < i); });
    panes.forEach((p, j) => p.classList.toggle('on', j === i));
    if (st) { st.textContent = stx[i]; st.classList.toggle('ok', i >= 2); }
    demo.style.setProperty('--dwell', DWELL + 'ms');
    demo.classList.remove('run'); void demo.offsetWidth;
    if (auto && seen) { demo.classList.add('run'); clearTimeout(timer); timer = setTimeout(() => show((cur + 1) % btns.length), DWELL); }
  };
  btns.forEach((b, i) => b.addEventListener('click', () => { auto = false; clearTimeout(timer); demo.classList.add('manual'); show(i); }));
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(es => es.forEach(e => {
      seen = e.isIntersecting;
      if (seen && auto) show(cur); else clearTimeout(timer);
    }), { threshold: .4 }).observe(demo);
  }
  show(0);
})();

// Videos: load only when near the screen and the clip exists; the poster stays otherwise, and under reduced motion.
(() => {
  const vids = document.querySelectorAll('video[data-src]');
  if (!vids.length || reduce || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(es => es.forEach(async e => {
    const v = e.target;
    if (!e.isIntersecting) { if (v.src) v.pause(); return; }
    if (!v.src) {
      const ok = await fetch(v.dataset.src, { method: 'HEAD' }).then(r => r.ok, () => false);
      if (!ok) { io.unobserve(v); return; }
      v.src = v.dataset.src;
    }
    v.play().catch(() => {});
  }), { rootMargin: '200px' });
  vids.forEach(v => io.observe(v));
})();

// Log in menu in the header: close on outside click and Escape
(() => {
  const d = document.querySelector('details.login');
  if (!d) return;
  document.addEventListener('click', e => { if (d.open && !d.contains(e.target)) d.open = false; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && d.open) { d.open = false; d.querySelector('summary').focus(); } });
})();

// Text / call panel (or tawk.to when an id is set above)
(() => {
  if (SV.tawkTo) {
    const s = document.createElement('script');
    s.async = true; s.src = `https://embed.tawk.to/${SV.tawkTo}`; s.charset = 'UTF-8'; s.setAttribute('crossorigin', '*');
    document.body.appendChild(s);
    return;
  }
  const ic = {
    sms: '<svg class="ic" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter"/></svg>',
    tel: '<svg class="ic" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3.5l3 3.6-1.9 2.3a12 12 0 0 0 6.9 6.9l2.3-1.9 3.6 3-1.6 3.1C11.6 20.9 3.1 12.4 3.5 5.1z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    mail: '<svg class="ic" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 7l8 6 8-6" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    form: '<svg class="ic" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="18" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 8h8M8 12h8M8 16h5" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  };
  const w = document.createElement('div');
  w.className = 'chat';
  w.innerHTML = `
    <div class="chat-card" id="chat-card" role="dialog" aria-label="Text or call our team" hidden>
      <header><b>Talk to our team</b><span>Text photos of the problem, or call. We'll get back to you.</span></header>
      <nav>
        <a href="sms:+17863918579">${ic.sms}<span><b>Text 786-391-8579</b><small>Photos welcome</small></span></a>
        <a href="tel:+17863918579">${ic.tel}<span><b>Call 786-391-8579</b><small>Main line</small></span></a>
        <a href="mailto:sales@sitevisit.us">${ic.mail}<span><b>Email sales@sitevisit.us</b><small>Scopes, reports, questions</small></span></a>
        <a href="/contact/">${ic.form}<span><b>Send photos for a free scope</b><small>Upload them here</small></span></a>
      </nav>
    </div>
    <button class="chat-btn" type="button" aria-expanded="false" aria-controls="chat-card">${ic.sms}<span class="t">Text or call our team</span><span class="vh">Text or call our team</span></button>`;
  document.body.appendChild(w);
  const btn = w.querySelector('.chat-btn'), card = w.querySelector('.chat-card');
  // The visible label and the hidden one say the same thing; keep only one for screen readers.
  btn.querySelector('.t').setAttribute('aria-hidden', 'true');
  const set = open => { card.hidden = !open; btn.setAttribute('aria-expanded', String(open)); if (open) card.querySelector('a').focus(); };
  btn.addEventListener('click', () => set(card.hidden));
  // Phones: the full-width bar steps aside while a form is on screen, so it never covers a field or a submit button.
  if ('IntersectionObserver' in window) {
    const onScreen = new Set();
    const io = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target)); w.classList.toggle('away', onScreen.size > 0 && card.hidden); });
    document.querySelectorAll('form').forEach(f => io.observe(f));
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !card.hidden) { set(false); btn.focus(); } });
  document.addEventListener('click', e => { if (!w.contains(e.target) && !card.hidden) set(false); });
})();

// Booking: Calendly inline widget on /contact/#book when a link is set above
(() => {
  const slot = document.querySelector('[data-booking]');
  if (!slot || !SV.calendly) return;
  slot.innerHTML = `<div class="calendly-inline-widget" data-url="${SV.calendly}?hide_gdpr_banner=1&primary_color=0b1e45" style="min-width:320px;height:700px"></div>`;
  const s = document.createElement('script');
  s.src = 'https://assets.calendly.com/assets/external/widget.js'; s.async = true;
  document.body.appendChild(s);
})();
