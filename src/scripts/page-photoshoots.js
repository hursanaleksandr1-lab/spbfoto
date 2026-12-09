// page-photoshoots.js — страница съёмок.

// ---------- Жанры ----------
// С 1148: подпись сменяется, когда верх первого фото следующего жанра доходит
// до центра экрана; сами фото едут со страницей (параллакс снят 9 декабря 2026).
// До 1147: полотно едет влево по прокрутке, подпись сменяется у центра экрана
// по горизонтали.
(() => {
  const section = document.querySelector('[data-genres]');
  if (!section) return;
  const scene = section.querySelector('[data-genres-scene]');
  const canvas = section.querySelector('[data-genres-canvas]');
  const captions = [...section.querySelectorAll('[data-genres-caption]')];

  const photos = [...section.querySelectorAll('[data-genres-photo]')].map((el) => ({
    el,
    genre: el.dataset.genresPhoto,
  }));

  const ribbon = window.matchMedia('(max-width: 1147px)');
  let active = 0;
  let frame = 0;

  // Места фото на полотне: offset* не учитывает его сдвиг.
  const measure = () => {
    photos.forEach((p) => {
      p.visible = p.el.offsetParent !== null;
      p.left = p.el.offsetLeft;
      p.top = p.el.offsetTop;
    });
  };

  // Жанр, чьё первое фото уже дошло до центра.
  const activate = (edges, center) => {
    let next = 0;
    captions.forEach((caption, i) => {
      if (edges[caption.dataset.genresCaption] <= center) next = i;
    });
    if (next === active) return;
    captions[active].classList.remove('is-active');
    captions[next].classList.add('is-active');
    active = next;
  };

  const render = () => {
    frame = 0;
    const edges = {};
    const mark = (p, edge) => {
      if (p.visible) edges[p.genre] = Math.min(edges[p.genre] ?? Infinity, edge);
    };

    if (ribbon.matches) {
      const travel = section.offsetHeight - scene.offsetHeight;
      const passed = scene.getBoundingClientRect().top - section.getBoundingClientRect().top;
      const progress = travel > 0 ? Math.min(Math.max(passed / travel, 0), 1) : 0;
      const width = section.clientWidth;
      const shift = progress * Math.max(canvas.offsetWidth - width, 0);
      canvas.style.transform = `translate3d(${-shift}px, 0, 0)`;
      photos.forEach((p) => mark(p, p.left - shift));
      // Пока полотно не тронулось, подпись — первого жанра.
      activate(shift > 0 ? edges : {}, width / 2);
      return;
    }

    const origin = canvas.getBoundingClientRect().top;
    photos.forEach((p) => mark(p, origin + p.top));
    activate(edges, window.innerHeight / 2);
  };

  const queue = () => {
    if (!frame) frame = requestAnimationFrame(render);
  };

  const reset = () => {
    canvas.style.transform = '';
    measure();
    queue();
  };

  measure();
  render();
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', reset);
})();
