async function updateProfileLink() {
  let signedIn = false;
  try {
    const base = import.meta.env.VITE_API_URL || '/api';
    const response = await fetch(base + '/auth/session', {credentials:'include',cache:'no-store'});
    if (response.ok) signedIn = Boolean((await response.json()).email);
  } catch { /* The public landing page also works offline. */ }
  document.querySelectorAll('[data-account-link]').forEach(link => { link.hidden = !signedIn; });
}
window.addEventListener('pageshow', updateProfileLink);
window.addEventListener('focus', updateProfileLink);

/* Adapted from the 8B Murmur template (MIT). */
if (matchMedia('(prefers-reduced-motion: no-preference)').matches && CSS.supports('animation-timeline: view()')) document.documentElement.setAttribute('data-8b-live', '');

(() => {
  const nav = document.getElementById('navigation');
  const toggle = nav.querySelector('.nav__toggle');
  const overlay = nav.querySelector('.nav__overlay');
  const close = nav.querySelector('.nav__close');
  const setOpen = open => {
    overlay.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) { window.motionKit?.wheel?.stop(); close.focus(); } else { window.motionKit?.wheel?.start(); toggle.focus(); }
  };
  toggle.addEventListener('click', () => setOpen(true));
  close.addEventListener('click', () => setOpen(false));
  overlay.addEventListener('click', event => { if (event.target.closest('a')) { overlay.hidden = true; toggle.setAttribute('aria-expanded', 'false'); window.motionKit?.wheel?.start(); } });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !overlay.hidden) setOpen(false); });
  let last = scrollY, travel = 0, dir = 0;
  addEventListener('scroll', () => {
    const y = scrollY, delta = y - last; last = y;
    if (!delta) return;
    const d = Math.sign(delta);
    if (d !== dir) { dir = d; travel = 0; }
    travel += Math.abs(delta);
    if (dir > 0 && y > 160 && travel > 6) nav.setAttribute('data-hidden', '');
    else if (dir < 0 && travel > 6) nav.removeAttribute('data-hidden');
    if (y < 160) nav.removeAttribute('data-hidden');
  }, { passive: true });
  nav.addEventListener('focusin', () => nav.removeAttribute('data-hidden'));
})();

(() => {
const live = document.documentElement.hasAttribute('data-8b-live');
const measures = new Set();
let queued = false;
const run = fn => { try { fn(); } catch (error) { console.error('[motion-kit] measure failed', error); } };
const remeasure = () => {
if (queued) return;
queued = true;
requestAnimationFrame(() => { queued = false; measures.forEach(run); realign(); });
};
const realign = () => document.getAnimations().forEach(animation => {
if (animation.timeline && animation.timeline !== document.timeline && animation.playState === 'running') { animation.pause(); animation.play(); }
});
window.motionKit = {
live,
box(element) {
if (!(element instanceof HTMLElement)) { const r = element.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; }
let x = 0, y = 0, node = element;
while (node) { x += node.offsetLeft; y += node.offsetTop; node = node.offsetParent; }
return { x, y, w: element.offsetWidth, h: element.offsetHeight };
},
set(element, vars) { for (const [name, value] of Object.entries(vars)) element.style.setProperty(name, String(value)); },
measure(fn) { if (!live) return; measures.add(fn); run(fn); },
scene(id, fn) {
if (!live) return;
try { fn(); } catch (error) {
console.error(`[motion-kit] scene ${id} failed; its section stays static`, error);
document.querySelector(`style[data-8b-part="scene:${id}"]`)?.setAttribute('media', 'not all');
}
}
};
if (!live) { window.motionReady = Promise.resolve(); return; }
const number = () => document.querySelectorAll('[data-8b-items]').forEach(group => {
let items;
try { items = [...group.querySelectorAll(group.getAttribute('data-8b-items'))]; } catch { return; }
items.forEach((item, index) => { item.style.setProperty('--i', index); item.style.setProperty('--n', items.length); });
});
number();
measures.add(number);
requestAnimationFrame(realign);
new ResizeObserver(remeasure).observe(document.body);
document.fonts?.ready.then(remeasure);
addEventListener('load', remeasure);
window.motionReady = (document.fonts?.ready ?? Promise.resolve()).then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
})();
(() => {
const kit = window.motionKit;
if (!kit.live || !matchMedia('(pointer: fine)').matches) return;
let target = scrollY, current = scrollY, last = 0, running = false, paused = false;
const inner = (node, dy) => {
for (; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
if (!/(auto|scroll)/.test(getComputedStyle(node).overflowY) || node.scrollHeight <= node.clientHeight) continue;
if (dy > 0 ? node.scrollTop + node.clientHeight < node.scrollHeight - 1 : node.scrollTop > 0) return true;
}
return false;
};
const step = now => {
current += (target - current) * (1 - Math.exp(-5.3 * Math.min(0.05, (now - last) / 1000)));
last = now;
if (Math.abs(target - current) < 0.5) current = target;
scrollTo({ top: current, behavior: 'instant' });
if (current !== target) requestAnimationFrame(step); else running = false;
};
addEventListener('wheel', event => {
if (paused || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY) || inner(event.target, event.deltaY)) return;
event.preventDefault();
if (!running) target = current = scrollY;
const unit = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? innerHeight : 1;
target = Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, target + event.deltaY * unit * 0.95));
if (!running) { running = true; last = performance.now(); requestAnimationFrame(step); }
}, { passive: false });
kit.wheel = { stop() { paused = true; }, start() { paused = false; } };
})();
(() => {
const kit = window.motionKit;
if (!kit.live) return;
const at = element => {
const own = /^(\d{1,3}(?:\.\d+)?)%$/.exec((element.getAttribute('data-8b-enter') || '').trim());
return own && +own[1] <= 100 ? own[1] / 100 : 0.88;
};
let pending = [...document.querySelectorAll('[data-8b-motion]')].map(element => ({ element, y: 0, at: at(element) }));
let queued = false;
const check = () => {
queued = false;
pending = pending.filter(item => {
if (item.y > scrollY + innerHeight * item.at) return true;
item.element.classList.add('is-in');
return false;
});
};
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(check); } };
kit.measure(() => { pending.forEach(item => { item.y = kit.box(item.element).y; }); queue(); });
addEventListener('scroll', queue, { passive: true });
})();
(() => {
const kit = window.motionKit;
if (!kit.live) return;
const sheet = new CSSStyleSheet();
sheet.replaceSync('.line{display:block;overflow:clip;padding-block:.12em;margin-block:-.12em}.line:not(:last-child){margin-bottom:0}.line+.line{margin-top:-.24em}.line+.line>.line__in{text-indent:0}:where(h1,h2,h3,h4,h5,h6,p,div,blockquote,figcaption,dd,dt):where([data-8b-split="lines"]:has(>.line)){display:flow-root}.line__in{display:block}.kit-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}');
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
const sources = new WeakMap(), widths = new WeakMap();
const graphemes = typeof Intl.Segmenter === 'function'
? text => [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map(part => part.segment)
: text => [...text];
const span = (className, text) => { const element = document.createElement('span'); element.className = className; if (text != null) element.textContent = text; return element; };
const split = element => {
const mode = element.getAttribute('data-8b-split');
if (sources.has(element)) element.innerHTML = sources.get(element); else sources.set(element, element.innerHTML);
const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT), texts = [];
while (walker.nextNode()) texts.push(walker.currentNode);
let index = 0;
for (const node of texts) {
const fragment = document.createDocumentFragment();
for (const piece of node.data.split(/(\s+)/)) {
if (!piece) continue;
if (/^\s+$/.test(piece)) { fragment.append(piece); continue; }
const word = span('w');
if (mode === 'chars') {
word.setAttribute('aria-hidden', 'true');
for (const character of graphemes(piece)) { const c = span('c', character); c.style.setProperty('--i', index++); word.append(c); }
} else {
word.textContent = piece;
if (mode === 'words') word.style.setProperty('--i', index++);
}
fragment.append(word);
}
node.replaceWith(fragment);
}
if (mode === 'chars') element.append(span('kit-sr', element.textContent.replace(/\s+/g, ' ').trim()));
if (mode === 'lines') {
const lines = [];
let top = null;
for (const child of [...element.childNodes]) {
const probe = child.nodeType === 1 ? child : null;
const at = probe ? probe.getBoundingClientRect().top : top;
if (probe && (top === null || Math.abs(at - top) > 2)) { lines.push([]); top = at; }
if (!lines.length) lines.push([]);
lines.at(-1).push(child);
}
lines.forEach((nodes, i) => {
const line = span('line'), inner = span('line__in');
line.style.setProperty('--i', i);
nodes[0].before(line);
inner.append(...nodes);
line.append(inner);
});
index = lines.length;
widths.set(element, element.clientWidth);
}
element.style.setProperty('--n', index);
};
const pending = [];
let busy = false;
const drain = () => {
if (busy) return;
const element = pending.shift();
if (!element) return;
busy = true;
setTimeout(() => { try { split(element); } catch (error) { console.error('[motion-kit] split failed', error); } busy = false; drain(); }, 0);
};
const near = new IntersectionObserver(entries => entries.forEach(entry => {
if (!entry.isIntersecting) return;
near.unobserve(entry.target);
pending.push(entry.target);
drain();
}), { rootMargin: '100% 0px 100% 0px' });
(document.fonts?.ready ?? Promise.resolve()).then(() => document.querySelectorAll('[data-8b-split]').forEach(element => near.observe(element)));
kit.measure(() => document.querySelectorAll('[data-8b-split="lines"]').forEach(element => {
if (sources.has(element) && widths.get(element) !== element.clientWidth) { pending.push(element); drain(); }
}));
})();
(() => {
if (!window.motionKit.live) return;
const sheet = new CSSStyleSheet();
sheet.replaceSync('[data-8b-off],[data-8b-off]::before,[data-8b-off]::after{animation-play-state:paused!important}');
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
const watch = new IntersectionObserver(entries => entries.forEach(entry => entry.target.toggleAttribute('data-8b-off', !entry.isIntersecting)));
const watched = new WeakSet();
const scan = () => document.getAnimations().forEach(animation => {
const element = animation.effect?.target;
if (!element || watched.has(element) || animation.effect.getTiming().iterations !== Infinity || animation.timeline !== document.timeline) return;
watched.add(element);
watch.observe(element);
});
scan();
addEventListener('load', scan);
document.addEventListener('animationstart', scan, true);
})();
(() => {
const kit = window.motionKit;
kit.track = () => {};
if (!kit.live) return;
const named = { top: 0, center: 0.5, bottom: 1 };
const point = text => text.trim().split(/\s+/).map(word => named[word] ?? parseFloat(word) / 100);
kit.track = (element, start, end, fn) => {
const [s0, v0] = point(start), [s1, v1] = point(end);
let queued = false;
const run = () => {
queued = false;
const box = element.getBoundingClientRect(), vh = innerHeight;
const d0 = box.top + box.height * s0 - vh * v0, d1 = box.top + box.height * s1 - vh * v1;
fn(d1 === d0 ? (d0 <= 0 ? 1 : 0) : Math.min(1, Math.max(0, -d0 / (d1 - d0))));
};
addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(run); } }, { passive: true });
kit.measure(run);
};
})();

motionKit.scene('noise', () => {
  const noise = document.getElementById('noise');
  const stage = noise.querySelector('.noise__stage');
  const head = noise.querySelector('.noise__head');
  const chips = [...noise.querySelectorAll('.noise__field > li')];
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const chaos = chips.map(() => ({ x: rand(), y: rand(), r: rand(), s: rand() }));
  chips.forEach((chip, i) => motionKit.set(chip, { '--noise-r': `${(chaos[i].r - 0.5) * 70}deg`, '--noise-s': 1.15 + chaos[i].s * 0.45, '--noise-at': 0.06 + chaos[i].s * 0.16 }));
  chips.filter(chip => chip.classList.contains('m-chip-2')).forEach((chip, i) => motionKit.set(chip, { '--noise-lit': 0.68 + i * 0.05 }));
  const layoutBox = element => {
    let x = 0, y = 0, node = element;
    while (node && node !== stage) { x += node.offsetLeft; y += node.offsetTop; node = node.offsetParent; }
    return { x, y, w: element.offsetWidth, h: element.offsetHeight };
  };
  motionKit.measure(() => {
    const sw = stage.offsetWidth, sh = stage.offsetHeight, h = layoutBox(head), headBottom = h.y + h.h;
    chips.forEach((chip, i) => {
      const c = layoutBox(chip), tx = sw * (0.07 + chaos[i].x * 0.86);
      let ty = sh * (0.12 + chaos[i].y * 0.78);
      if (tx < h.x + h.w + 40 && ty < headBottom + 80) ty = headBottom + 80 + chaos[i].y * (sh - headBottom - 120);
      motionKit.set(chip, { '--noise-x': `${tx - (c.x + c.w / 2)}px`, '--noise-y': `${ty - (c.y + c.h / 2)}px` });
    });
  });
});

motionKit.scene('sources', () => {
  const list = document.querySelector('#sources .sources__cols');
  const cols = [...list.children];
  motionKit.measure(() => {
    const box = list.getBoundingClientRect(), n = cols.length;
    const inRow = n > 1 && Math.abs(cols[0].offsetTop - cols[1].offsetTop) < 2;
    cols.forEach((col, i) => {
      const style = getComputedStyle(col), w = parseFloat(style.width), h = parseFloat(style.height);
      const left = col.offsetLeft - list.offsetLeft, top = col.offsetTop - list.offsetTop;
      if (inRow) {
        const sw = Math.min(box.width * 0.46, 620), sh = box.height * 0.42;
        const sx = (box.width - sw) / 2 + (sw / n) * i, sy = (box.height - sh) / 2;
        motionKit.set(col, { '--sources-x': `${sx - left}px`, '--sources-y': `${sy + sh - top - h}px`, '--sources-clip': `inset(${h - sh}px ${w - sw / n}px 0px 0px)` });
      } else {
        const sw = box.width * 0.72, sh = Math.min(box.height * 0.5, n * 46);
        const sx = (box.width - sw) / 2, sy = (box.height - sh) / 2 + (sh / n) * i;
        motionKit.set(col, { '--sources-x': `${sx - left}px`, '--sources-y': `${sy - top}px`, '--sources-clip': `inset(0px ${w - sw}px ${h - sh / n}px 0px)` });
      }
    });
  });
});

motionKit.scene('note', () => {
  const note = document.getElementById('note');
  const panel = note.querySelector('.note__panel');
  const phone = note.querySelector('.note__phone');
  motionKit.measure(() => {
    const w = note.offsetWidth;
    motionKit.set(note, { '--note-phone-x': `${(w / 5 - w / 2) / 2}px`, '--note-phone-scale': Math.min(1, (w / 5 - 28) / phone.offsetWidth), '--note-phone-lift': `${-panel.offsetHeight * 0.25}px` });
  });
  note.querySelectorAll('.note__part').forEach(part => {
    const block = phone.querySelector(`.note__block[data-part="${part.dataset.part}"]`);
    motionKit.track(part, 'top 62%', 'bottom 62%', progress => {
      const on = progress > 0 && progress < 1;
      part.toggleAttribute('data-on', on);
      block?.toggleAttribute('data-on', on);
    });
  });
});