// page-photoshoots.js — страница съёмок.

// ---------- Жанры ----------
// С 1148: подпись сменяется, когда верх первого фото следующего жанра доходит
// до центра экрана; сами фото едут со страницей (параллакс снят 9 декабря 2026).
// До 1147: полотно едет влево по прокрутке, подпись сменяется у центра экрана
// по горизонтали.
(() => {
  const section = document.querySelector('[data-genres]');
  if (!section) return;
  const pin = section.closest('[data-genres-pin]');
  const stage = pin.parentElement;
  const canvas = section.querySelector('[data-genres-canvas]');
  const captions = [...section.querySelectorAll('[data-genres-caption]')];

  const photos = [...section.querySelectorAll('[data-genres-photo]')].map((el) => ({
    el,
    genre: el.dataset.genresPhoto,
  }));

  const ribbon = window.matchMedia('(max-width: 1147px)');
  let active = 0;
  let frame = 0;

  // Всё, что нужно ленте, замеряется заранее: на прокрутке раскладка не
  // читается, только scrollY (на старых iPhone замер в каждом кадре дорог).
  let width = 0;
  let start = 0;
  let travel = 0;
  let overflow = 0;
  let firstLeft = {};

  // Полотно плавно догоняет прокрутку, а не прыгает за ней: пропущенные
  // телефоном кадры не видны рывками (решение 9 декабря 2026). За FOLLOW мс
  // проходит около двух третей остатка. При уменьшенном движении — сразу.
  const FOLLOW = 70;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let current = null;
  let drawn = null;
  let lastTime = 0;

  // Места фото на полотне: offset* не учитывает его сдвиг.
  const measure = () => {
    firstLeft = {};
    photos.forEach((p) => {
      p.visible = p.el.offsetParent !== null;
      p.left = p.el.offsetLeft;
      p.top = p.el.offsetTop;
      if (p.visible) firstLeft[p.genre] = Math.min(firstLeft[p.genre] ?? Infinity, p.left);
    });
    width = section.clientWidth;
    travel = Math.max(stage.offsetHeight - pin.offsetHeight, 0);
    overflow = Math.max(canvas.offsetWidth - width, 0);
    // Прокрутка, на которой блок закрепляется.
    start = stage.getBoundingClientRect().top + window.scrollY
      - (parseFloat(getComputedStyle(pin).top) || 0);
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

  const render = (time) => {
    frame = 0;

    if (ribbon.matches) {
      const progress = travel > 0 ? Math.min(Math.max((window.scrollY - start) / travel, 0), 1) : 0;
      const target = progress * overflow;
      const dt = lastTime ? Math.min(time - lastTime, 50) : 16;
      if (current === null || motion.matches) current = target;
      else current += (target - current) * (1 - Math.exp(-dt / FOLLOW));
      if (Math.abs(target - current) < 0.3) current = target;
      const moving = current !== target;
      lastTime = moving ? time : 0;
      const shift = current;
      if (moving) queue();
      if (shift === drawn) return;
      drawn = shift;
      canvas.style.transform = `translate3d(${-shift}px, 0, 0)`;
      // Пока полотно не тронулось, подпись — первого жанра.
      activate(shift > 0 ? firstLeft : {}, width / 2 + shift);
      return;
    }

    const edges = {};
    const mark = (p, edge) => {
      if (p.visible) edges[p.genre] = Math.min(edges[p.genre] ?? Infinity, edge);
    };
    const origin = canvas.getBoundingClientRect().top;
    photos.forEach((p) => mark(p, origin + p.top));
    activate(edges, window.innerHeight / 2);
  };

  const queue = () => {
    if (!frame) frame = requestAnimationFrame(render);
  };

  const reset = () => {
    if (!ribbon.matches) canvas.style.transform = '';
    measure();
    // После перестройки раскладки — сразу на место.
    current = null;
    drawn = null;
    queue();
  };

  // Панель Safari при прокрутке меняет только высоту окна: ленту (она в svh)
  // это не касается, перемерять нечего.
  let lastWidth = window.innerWidth;
  const onResize = () => {
    if (ribbon.matches && window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    reset();
  };

  // Фото раскодируются до того, как лента доедет до экрана, а не на ходу.
  if ('IntersectionObserver' in window) {
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      photos.forEach(({ el }) => {
        if (el.offsetParent === null) return;
        el.loading = 'eager';
        el.decode?.().catch(() => {});
      });
    }, { rootMargin: '100% 0px' });
    near.observe(section);
  }

  measure();
  render(0);
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', onResize);
  // Сдвиг блока по странице: шрифты, содержимое выше.
  window.addEventListener('load', reset);
  if ('ResizeObserver' in window) new ResizeObserver(reset).observe(document.body);
})();

// ---------- Заявка ----------
// Кнопка включается, когда заполнены имя и телефон и стоит галочка согласия;
// нажатие пока ничего не делает (решение 9 декабря 2026, как у заказа
// сертификата). Проверка полей — form-check.js.
(() => {
  const form = document.querySelector('[data-booking]');
  if (!form) return;
  const button = form.querySelector('[data-booking-button]');
  const isReady = window.formCheck(form);
  const update = () => { button.disabled = !isReady(); };

  form.addEventListener('input', update);
  form.addEventListener('change', update);

  // Браузер может вернуть поля при «Назад» — учесть их сразу.
  update();
})();
