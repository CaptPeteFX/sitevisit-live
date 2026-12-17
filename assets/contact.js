// Forms: validation, photo picking and resizing, and submission to our Google Apps Script (forms/Code.gs in the source repo).
// Tabs between forms live in site.js. Without JavaScript every form still submits as a normal HTML POST.
(() => {
  const MAX = 10;                   // photo1..photo10, declared in build-pages.py (PHOTO_SLOTS)
  const LIMIT = 9.5 * 1024 * 1024;  // keeps the lead email well under Gmail's 25 MB attachment limit
  const EDGE = 1400;                // longest side after resizing; still reads a nameplate, and 10 photos stay well under LIMIT

  // Shrink a photo to a JPEG. Files the browser can't decode (some HEIC) are sent as they are.
  const shrink = async file => {
    try {
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, EDGE / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .8));
      return blob ? new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
    } catch (_) { return file; }
  };

  document.querySelectorAll('form[name]').forEach(form => {
    const err = form.querySelector('.msg');
    const btn = form.querySelector('[type=submit]');
    const formName = form.getAttribute('name'); // not form.name: a field called "name" shadows it
    const show = text => { err.textContent = text; err.hidden = false; };
    const multipart = form.enctype === 'multipart/form-data';

    // ---- photos ----
    const input = form.querySelector('.drop input[type=file]');
    const drop = form.querySelector('.drop');
    const thumbs = form.querySelector('.thumbs');
    let photos = [];
    const render = () => {
      thumbs.innerHTML = photos.map((p, i) =>
        `<span class="th"><img src="${p.url}" alt=""><button type="button" data-i="${i}" aria-label="Remove photo ${i + 1}"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" stroke-width="2"/></svg></button></span>`).join('');
      drop.classList.toggle('has', photos.length > 0);
      drop.querySelector('.drop-t b').textContent = photos.length ? `${photos.length} photo${photos.length > 1 ? 's' : ''} added` : 'Add photos of the job';
      drop.querySelector('.drop-t span').textContent = photos.length >= MAX ? `That's the limit of ${MAX}. Text more to 786-391-8579.` : `Equipment, the problem, nameplates. Up to ${MAX}.`;
    };
    const add = async files => {
      const imgs = [...files].filter(f => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name));
      if (files.length && !imgs.length) { show('Those files aren’t photos. Please add JPG, PNG or HEIC images.'); return; }
      err.hidden = true;
      for (const f of imgs.slice(0, MAX - photos.length)) {
        const file = await shrink(f);
        photos.push({ file, url: URL.createObjectURL(file) });
      }
      render();
    };
    if (input) {
      input.addEventListener('change', () => { add(input.files); input.value = ''; });
      thumbs.addEventListener('click', e => {
        const b = e.target.closest('button[data-i]');
        if (!b) return;
        e.preventDefault();
        URL.revokeObjectURL(photos[+b.dataset.i].url);
        photos.splice(+b.dataset.i, 1);
        render();
        input.focus();
      });
      ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
      ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
      drop.addEventListener('drop', e => add(e.dataTransfer.files));
    }

    form.addEventListener('submit', async e => {
      e.preventDefault();
      err.hidden = true;

      // Validate required fields and email format
      let bad = null;
      form.querySelectorAll('[required], [name=property], [name=city]').forEach(el => {
        // Same rules as forms/Code.gs, which checks everything again: this only saves the visitor a failed send.
        const v = el.value.trim(), digits = v.replace(/\D/g, '').length;
        const ok = (v !== '' || (!el.required && (el.name === 'property' || el.name === 'city')))
          && (el.name !== 'property' || !v || /^(?=.*\p{L})[\p{L}\p{M}\d '’.,#&()\/-]{2,200}$/u.test(v))
          && (el.name !== 'city' || !v || /^\p{L}[\p{L}\p{M} '’.-]{0,58}(, ?(FL|Florida))?( \d{5}(-\d{4})?)?$/iu.test(v))
          && (el.type !== 'email' || (v.length <= 254 && /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i.test(v)))
          && (el.type !== 'tel' || (digits >= 7 && digits <= 15));
        el.setAttribute('aria-invalid', String(!ok));
        if (!ok && !bad) bad = el;
      });
      if (bad) {
        show(bad.name === 'property' ? 'Please enter the property name or street address using letters, numbers and normal punctuation.'
          : bad.name === 'city' ? 'Please enter a city name, for example Tampa or Tampa, FL 33602.'
          : 'Please fill in your name, a valid email and a phone number so we can reach you.');
        bad.focus();
        return;
      }
      if (photos.reduce((n, p) => n + p.file.size, 0) > LIMIT) {
        show('Those photos are too large to send together. Remove one or two, or text them to 786-391-8579.');
        return;
      }

      // Build the payload; join checkbox groups into one comma-separated value
      const fd = new FormData(form);
      const data = new URLSearchParams();
      for (const key of new Set(fd.keys())) if (!/^photo\d+$/.test(key)) data.set(key, fd.getAll(key).join(', '));
      const formId = data.get('form');
      data.delete('form');
      const text = btn.innerHTML;
      btn.disabled = true;
      btn.textContent = photos.length ? 'Sending photos…' : 'Sending…';
      try {
        const base64 = file => new Promise((ok, no) => {
          const r = new FileReader();
          r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1));
          r.onerror = no;
          r.readAsDataURL(file);
        });
        const files = [];
        for (const { file } of photos) files.push({ name: file.name, type: file.type, data: await base64(file) });
        // Sent as plain text on purpose: Apps Script can't answer the CORS preflight that a JSON content type causes.
        const res = await fetch(form.action, { method: 'POST', body: JSON.stringify({ form: formId, fields: Object.fromEntries(data), photos: files }) });
        if (!res.ok || !(await res.json()).ok) throw new Error('not accepted');
        location.href = '/thanks/?form=' + formName;
      } catch (_) {
        show('Sorry, that didn’t go through. Please try again, text us at 786-391-8579, or email sales@sitevisit.us.');
        btn.disabled = false;
        btn.innerHTML = text;
      }
    });
  });
})();
