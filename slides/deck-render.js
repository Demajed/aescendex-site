// Renders Aescendex course slides (1920x1080) inside a shadow root so their styles never clash with the site.
const cache = {};
export async function loadDeck(id) {
  if (cache[id]) return cache[id];
  const base = `/slides/decks/${id}/`;
  const [meta, css] = await Promise.all([fetch(base + 'deck.json').then(r => r.json()), fetch(base + 'deck.css').then(r => r.text())]);
  const slides = await Promise.all(meta.order.map(n => fetch(`${base}slides/${n}.html`).then(r => r.text())));
  const LABEL = { statement: 'Key takeaway', close: 'Wrap-up', cover: 'Title', assignment: 'Your assignment' };
  const parsed = slides.map((html, k) => {
    const t = document.createElement('template'); t.innerHTML = html.trim();
    const sec = t.content.querySelector('section');
    const aside = sec && sec.querySelector('aside');
    const notes = aside ? aside.textContent.trim() : '';
    if (aside) aside.remove();
    const h = (sec && (sec.querySelector('h1,h2') || {}).textContent) || LABEL[meta.order[k]] || '';
    return { html: sec ? sec.outerHTML : html, notes, title: h.trim() };
  });
  return (cache[id] = { meta, css, slides: parsed });
}
const BASE_CSS = `:host{display:block;position:relative;overflow:hidden;contain:strict}
.frame{position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0}
section{position:relative;width:1920px;height:1080px;overflow:hidden}
.static .rise{animation:none!important}`;
export function mountSlide(host, deck, i, { animate = true } = {}) {
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${deck.css}\n${BASE_CSS}</style><div class="frame${animate ? '' : ' static'}">${deck.slides[i].html}</div>`;
  const fit = () => { const w = host.clientWidth; root.querySelector('.frame').style.transform = `scale(${w / 1920})`; };
  fit();
  if (!host._ro) { host._ro = new ResizeObserver(() => { const f = host.shadowRoot.querySelector('.frame'); if (f) f.style.transform = `scale(${host.clientWidth / 1920})`; }); host._ro.observe(host); }
}
