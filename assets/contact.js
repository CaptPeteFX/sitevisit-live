// Forms: validation, photo picking and resizing, and submission through FormSubmit, which emails sales@sitevisit.us.
// Tabs between forms live in site.js. Without JavaScript every form still submits as a normal HTML POST.
(() => {
  const MAX = 10;                   // photo1..photo10, declared in build-pages.py (PHOTO_SLOTS)
  const LIMIT = 9.5 * 1024 * 1024;  // FormSubmit takes 10 MB per submission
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

    form.addEventListener('submit', e => {
      e.preventDefault();
      err.hidden = true;

      // Validate required fields and email format
      let bad = null;
      form.querySelectorAll('[required]').forEach(el => {
        const ok = el.value.trim() !== '' && (el.type !== 'email' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim()));
        el.setAttribute('aria-invalid', String(!ok));
        if (!ok && !bad) bad = el;
      });
      if (bad) {
        show('Please fill in your name, a valid email and a phone number so we can reach you.');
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
      const who = data.get('company') || data.get('property') || data.get('city') || '';
      const label = { 'bid-list': 'Bid list application', 'photo-scope': 'Photos for a scope', 'portal-access': 'Portal access request' }[formName] || 'Site visit request';
      data.set('_subject', `${label}: ${data.get('name')}${who ? ' (' + who + ')' : ''}`);

      // Post a clean copy of the form: joined checkbox values, and the resized photos as photo1..photo10.
      // A normal form post (not fetch), so FormSubmit can send the visitor on to /thanks/.
      const out = document.createElement('form');
      out.method = 'POST'; out.action = form.action; out.hidden = true;
      if (multipart) out.enctype = 'multipart/form-data';
      const put = (type, name) => Object.assign(out.appendChild(document.createElement('input')), { type, name });
      for (const [k, v] of data) put('hidden', k).value = v;
      photos.forEach((p, i) => {
        const dt = new DataTransfer();
        dt.items.add(p.file);
        put('file', 'photo' + (i + 1)).files = dt.files;
      });
      const text = btn.innerHTML;
      btn.disabled = true;
      btn.textContent = photos.length ? 'Sending photos…' : 'Sending…';
      // Back button: the page can come back as it was left, so make the form usable again.
      addEventListener('pageshow', () => { btn.disabled = false; btn.innerHTML = text; out.remove(); }, { once: true });
      document.body.appendChild(out);
      out.submit();
    });
  });
})();
