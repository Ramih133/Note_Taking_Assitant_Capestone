// Keeps notes tidy:
//  1. Catch Up "+ Add to note" puts the missed point in the section it belongs to, as a bullet
//     (heading with the same lecture topic -> closest section by the matcher -> next to the related
//     note line -> a new section named after the lecture topic).
//  2. Once a note has a lot of lines with no headings, offers to organize it under headers in place (with Undo).
(() => {
  const $ = id => document.getElementById(id);
  const NID = window.noteId, CSRF = window.noteCsrf, editor = $('editor');
  if (!NID || !editor) return;

  const HEADS = 'h1,h2,h3';
  const LOOSE_MIN = 8;  // lines outside any heading before we offer to organize
  const isHead = n => n.nodeType === 1 && n.matches(HEADS);
  const norm = s => (s || '').replace(/\s*\(from your notes[^)]*\)\s*$/i, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const textOf = n => (n.nodeType === 1 ? n.innerText : n.textContent) || '';
  const linesOf = n => textOf(n).split('\n').map(s => s.trim()).filter(s => s.length > 1);
  const changed = () => editor.dispatchEvent(new Event('input', { bubbles: true }));  // autosave + Catch Up re-check

  async function post(path, body) {
    const res = await fetch(`/studio/notes/${NID}/${path}`, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || data.error || `Request failed (${res.status})`);
    return data;
  }

  // Each heading owns the blocks after it, up to the next heading of any level.
  function sections() {
    const kids = [...editor.childNodes], out = [];
    kids.forEach((n, i) => {
      if (!isHead(n)) return;
      const body = [];
      for (let j = i + 1; j < kids.length && !isHead(kids[j]); j++) body.push(kids[j]);
      out.push({ head: n, body });
    });
    return out;
  }

  function flash(el) {
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    el.classList.add('nb-flash');
    setTimeout(() => el.classList.remove('nb-flash'), 2200);
  }

  function bullet(text, seg) {
    const li = document.createElement('li');
    li.className = 'from-lecture';
    li.textContent = text;
    if (seg) li.title = `Added from the lecture (${seg.title}, ${seg.start}–${seg.end})`;
    return li;
  }

  // append to the section's last list, or start a list at the end of the section
  function addToSection(sec, li) {
    const elems = sec.body.filter(n => n.nodeType === 1 || n.textContent.trim());
    const list = [...elems].reverse().find(n => n.nodeType === 1 && /^(UL|OL)$/.test(n.tagName));
    if (list) { list.append(li); return; }
    const ul = document.createElement('ul');
    ul.append(li);
    (elems[elems.length - 1] || sec.head).after(ul);
  }

  function newSection(title, li) {
    const h = document.createElement('h2');
    h.textContent = title;
    const ul = document.createElement('ul');
    ul.append(li);
    editor.append(h, ul);
  }

  async function add(text, seg) {
    const li = bullet(text, seg);
    const secs = sections();
    let target = secs.find(s => seg && norm(s.head.textContent) === norm(seg.title));
    if (!target && secs.length) {
      try {
        const r = await post('place', { text, sections: secs.map(s => [s.head.innerText, ...s.body.flatMap(linesOf)]) });
        if (r.index >= 0) target = secs[r.index];
      } catch (e) { console.error('place failed, adding as a new section', e); }
    }
    if (target) {
      addToSection(target, li);
    } else if (!secs.length && seg && seg.notes && seg.notes.length) {
      // no headings yet: put it right after the student's own line on this topic
      const wanted = seg.notes.map(norm);
      const near = [...editor.childNodes].filter(n => wanted.some(w => w && norm(textOf(n)).includes(w))).pop();
      if (near && /^(UL|OL)$/.test(near.tagName)) near.append(li);
      else if (near) { const ul = document.createElement('ul'); ul.append(li); near.after(ul); }
      else newSection(seg.title, li);
    } else {
      newSection(seg ? seg.title : 'From the lecture', li);
    }
    flash(li);
    changed();
  }
  window.notePlacer = { add };

  // ---- Offer to organize under headers ----
  const askKey = `nbOrganizeAsk:${NID}`;
  let dismissedAt = 0, idle = null, box = null, busy = false;
  try { dismissedAt = +(localStorage.getItem(askKey) || 0); } catch (e) {}

  function looseLines() {  // lines before the first heading (the whole note if it has none)
    let n = 0;
    for (const node of editor.childNodes) { if (isHead(node)) break; n += linesOf(node).length; }
    return n;
  }

  function prompt(html, buttons) {
    if (!box) {
      box = document.createElement('div');
      box.className = 'org-prompt';
      box.setAttribute('role', 'status');
      editor.closest('.paper-scroll').prepend(box);
    }
    box.innerHTML = `<span>${html}</span>`;
    for (const [label, cls, fn] of buttons) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = cls; b.textContent = label; b.onclick = fn;
      box.append(b);
    }
    box.hidden = false;
  }
  const hide = () => { if (box) box.hidden = true; };

  function maybeAsk() {
    if (busy || (box && !box.hidden)) return;
    const n = looseLines();
    if (n >= LOOSE_MIN && n >= dismissedAt + LOOSE_MIN)
      prompt(`<b>${n} lines without headers.</b> Want them organized under headers?`, [
        ['Organize', 'org-yes', organizeNow],
        ['Not now', 'org-no', () => { dismissedAt = n; try { localStorage.setItem(askKey, n); } catch (e) {} hide(); }],
      ]);
  }

  async function organizeNow() {
    busy = true;
    const before = editor.innerHTML;
    // send the note's lines without its old headings; organize writes new ones
    const notes = [...editor.childNodes].filter(n => !isHead(n)).flatMap(linesOf).join('\n');
    editor.contentEditable = 'false';  // so nothing typed meanwhile gets overwritten
    prompt('Organizing… (the first time loads the AI that writes section titles)', []);
    try {
      const r = await post('organize', { notes, in_place: true });
      editor.innerHTML = r.html;
      changed();
      dismissedAt = 0; try { localStorage.removeItem(askKey); } catch (e) {}
      prompt(`Organized into ${r.sections} section${r.sections === 1 ? '' : 's'}. Your wording wasn't changed.`, [
        ['Undo', 'org-no', () => { editor.innerHTML = before; dismissedAt = looseLines(); changed(); hide(); }],
        ['Done', 'org-yes', hide],
      ]);
    } catch (e) {
      prompt(`Couldn't organize: ${e.message}`, [['OK', 'org-no', hide]]);
    } finally {
      editor.contentEditable = 'true';
      busy = false;
    }
  }

  editor.addEventListener('input', () => { clearTimeout(idle); idle = setTimeout(maybeAsk, 4000); });
})();
