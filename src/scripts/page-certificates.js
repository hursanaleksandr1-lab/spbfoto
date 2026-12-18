/* page-certificates.js — блок заказа сертификата (Figma: checkout).
   При загрузке номинал не выбран, строки цены нет, кнопка неактивна
   (решение 8 сентября, подтверждено 8 декабря 2026). Выбор пилюли
   показывает строку «<Съёмка> session gift card: <цена>» (на русской —
   data-summary пилюли: «Сертификат на портретную съёмку: 6 990 ₽»). Кнопка
   включается, только когда выбран номинал, в полях почта, имя и телефон
   и стоит галочка согласия (решение 8 декабря 2026); проверка полей —
   form-check.js. Карточка номинала в блоке select подставляет свой номинал
   и ведёт к блоку. Отправки нет: нажатие пока ничего не делает. */

(() => {
  const form = document.querySelector('[data-checkout]');
  if (!form) return;

  const price = form.querySelector('[data-checkout-price]');
  const button = form.querySelector('[data-checkout-button]');

  const isReady = window.formCheck(form);

  const update = () => {
    const checked = form.querySelector('input[name="nominal"]:checked');
    if (checked) {
      // Русская страница задаёт строку целиком в data-summary (падеж жанра
      // в ней свой), английская собирается из подписи пилюли.
      const label = checked.closest('label').textContent.trim();
      const summary = checked.dataset.summary || `${label} session gift card`;
      price.textContent = `${summary}: ${checked.dataset.price}`;
      price.hidden = false;
    }
    button.disabled = !(checked && isReady());
  };

  form.addEventListener('input', update);
  form.addEventListener('change', update);

  // Браузер может вернуть выбор и поля при «Назад» — учесть их сразу.
  update();

  document.querySelectorAll('[data-nominal]').forEach((card) => {
    card.addEventListener('click', () => {
      const radio = form.querySelector(`input[name="nominal"][value="${card.dataset.nominal}"]`);
      if (!radio || radio.checked) return;
      radio.checked = true;
      update();
    });
  });
})();

// ---------- Переходы по странице ----------
// Кнопка первого экрана (к номиналам) и карточки номиналов (к заказу) ведут
// плавной прокруткой, а не скачком (решение 11 декабря 2026). Прокрутка своя:
// штатная в Safari длится 0,2 с при любом пути и читается как скачок.
// Колесо, палец или клавиша её прерывают. При уменьшенном движении — сразу.
(() => {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  // Около экрана пути — 0,8 с, длиннее — дольше, но не больше 1,2 с.
  const MIN = 800;
  const MAX = 1200;
  const ease = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2);
  let frame = 0;

  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((type) => {
    window.addEventListener(type, stop, { passive: true });
  });

  const scrollToBlock = (target) => {
    stop();
    const place = () => Math.min(
      target.getBoundingClientRect().top + window.scrollY,
      document.documentElement.scrollHeight - window.innerHeight,
    );
    if (motion.matches) {
      window.scrollTo({ top: place(), behavior: 'instant' });
      return;
    }
    const from = window.scrollY;
    const screens = Math.abs(place() - from) / window.innerHeight;
    const duration = Math.min(MIN + Math.max(screens - 1, 0) * 200, MAX);
    let start = 0;
    const step = (time) => {
      if (!start) start = time;
      const p = Math.min((time - start) / duration, 1);
      // Место цели — на каждом кадре: по пути могли догрузиться фото.
      window.scrollTo({ top: from + (place() - from) * ease(p), behavior: 'instant' });
      frame = p < 1 ? requestAnimationFrame(step) : 0;
    };
    frame = requestAnimationFrame(step);
  };

  document.querySelectorAll('.hero__button[href^="#"], [data-nominal]').forEach((link) => {
    const target = document.querySelector(link.getAttribute('href'));
    if (!target) return;
    link.addEventListener('click', (event) => {
      // Открытие в новой вкладке — как у обычной ссылки.
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      scrollToBlock(target);
      history.replaceState(null, '', `#${target.id}`);
    });
  });
})();
