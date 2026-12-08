// page-home.js — главная.

// ---------- Первый экран при прокрутке ----------
// Фото (потом видео) отстаёт от страницы — сдвиг 0,2 от прокрутки — и гаснет
// в чёрный фон первого экрана за его высоту; следующий блок наезжает сам,
// за счёт разницы скоростей (решение 6 декабря 2026, пример
// chapitreresidentiel.com). При уменьшенном движении эффекта нет.
(() => {
  const media = document.querySelector('[data-hero-media]');
  const hero = media && media.closest('.hero');
  if (!hero) return;

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const SPEED = 0.2;
  let queued = false;

  const update = () => {
    queued = false;
    if (motion.matches) {
      media.style.transform = '';
      media.style.opacity = '';
      return;
    }
    const height = hero.offsetHeight;
    const y = Math.min(Math.max(window.scrollY, 0), height);
    media.style.transform = `translate3d(0, ${(y * SPEED).toFixed(1)}px, 0)`;
    media.style.opacity = (1 - y / height).toFixed(3);
  };

  const queue = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  };

  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  motion.addEventListener('change', queue);
  update();
})();

// ---------- Стрелка первого экрана ----------
// По нажатию плавно прокручивает так, чтобы следующий блок встал от верха
// окна и был виден целиком (решение 6 декабря 2026). Следующий блок — первый
// после первого экрана; пока блока залов нет, это подвал.
(() => {
  const link = document.querySelector('[data-scroll-next]');
  const hero = link && link.closest('.hero');
  if (!hero) return;

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const nextBlock = () => {
    const target = document.querySelector(link.getAttribute('href'));
    if (target) return target;
    return hero.nextElementSibling || document.querySelector('.footer');
  };

  link.addEventListener('click', (event) => {
    const target = nextBlock();
    if (!target) return;
    event.preventDefault();
    const top = target.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top, behavior: motion.matches ? 'auto' : 'smooth' });
  });
})();

// ---------- Фотосессии: стопка полароидов на прокрутке ----------
// Механика и тайминги сняты с lxlcreative.co.uk, блок Our services (решение
// 6 декабря 2026), одни на всех ширинах. Блок держится по центру экрана,
// на карточку отведён экран прокрутки; передняя улетает вверх, остальные
// встают на шаг ближе, текст меняется на середине шага. Последняя карточка
// остаётся, после неё — ещё отрезок покоя и блок уходит.
// Геометрия глубины — из макета, а не из примера.
(() => {
  const section = document.querySelector('[data-photoshoots]');
  if (!section) return;
  const pin = section.querySelector('.photoshoots__pin');
  const cards = [...section.querySelectorAll('[data-photoshoots-card]')];
  const texts = [...section.querySelectorAll('[data-photoshoots-text]')];
  const n = cards.length;
  if (n < 2) return;

  // Глубина 0 — передняя. Масштаб по ширине и выглядывание низа (доля высоты
  // передней) — из Figma: 547 / 503 / 465 / 432 и 0 / 30 / 53 / 71 при 605.
  const SCALE = [1, 0.92, 0.85, 0.79];
  const PEEK = [0, 0.05, 0.088, 0.117];

  // Пример: шаг стопки back.inOut(3), улёт power4.in, догон прокрутки scrub 0.5 с.
  // Решение 8 декабря 2026: старт был слишком медленным, на телефоне после
  // свайпа казалось, что страница кончилась. Пружина 3 → 1,2, улёт power4 →
  // power2: движение видно с начала шага.
  const OVERSHOOT = 1.2;
  const SCRUB_TAU = 0.125; // экспонента, за 0,5 с догоняет ~98 %
  const FLY_UP = 0.8; // своей высоты
  const FLY_VH = 0.5; // и ещё полэкрана
  const FLY_SCALE = 0.2;
  const FLY_ROTATE = 50; // случайный поворот в пределах ±25°

  const backIn = (p) => p * p * ((OVERSHOOT + 1) * p - OVERSHOOT);
  const backInOut = (p) => (p < 0.5 ? backIn(p * 2) / 2 : 1 - backIn((1 - p) * 2) / 2);
  const power2In = (p) => p ** 2;
  const clamp01 = (v) => Math.min(Math.max(v, 0), 1);

  // Табличная глубина с продолжением наружу — пружина шага выходит за край.
  const fromTable = (table, d) => {
    const last = table.length - 1;
    const i = Math.min(Math.max(Math.floor(d), 0), last - 1);
    return table[i] + (table[i + 1] - table[i]) * (d - i);
  };

  const rotations = cards.map(() => (Math.random() - 0.5) * FLY_ROTATE);
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let pinStart = 0;
  let segment = 1;
  let current = null;
  let target = 0;
  let active = 0;
  let lastTime = 0;
  let frame = 0;

  const measure = () => {
    const pinHeight = pin.offsetHeight;
    section.style.setProperty('--photoshoots-pin-height', `${pinHeight}px`);
    const top = parseFloat(getComputedStyle(pin).top) || 0;
    const sectionTop = section.getBoundingClientRect().top + window.scrollY;
    const travel = section.offsetHeight - pinHeight;
    pinStart = sectionTop - top;
    segment = Math.max(travel / n, 1);
  };

  const progress = () => (window.scrollY - pinStart) / segment;

  const render = (raw) => {
    // До закрепления и после него стопка стоит: при подлёте не растёт.
    const u = Math.min(Math.max(raw, 0), n - 1);
    const reduced = motion.matches;
    const step = reduced ? (p) => (p < 0.5 ? 0 : 1) : backInOut;
    const fly = reduced ? (p) => (p < 0.5 ? 0 : 1) : power2In;
    const viewport = window.innerHeight;

    cards.forEach((card, i) => {
      const g = n - 1 - i; // порядок примера: 0 — самая задняя
      const t = Math.min(Math.max(u + g, 0), n - 1);
      const whole = Math.floor(t);
      const depth = n - 1 - (whole + (whole < n - 1 ? step(t - whole) : 0));
      const f = i < n - 1 ? fly(clamp01(u - i)) : 0;

      const scale = fromTable(SCALE, depth) * (1 + FLY_SCALE * f);
      const peek = fromTable(PEEK, depth);
      const shift = (0.5 + peek - fromTable(SCALE, depth) / 2) * 100 - FLY_UP * 100 * f;
      const rise = -FLY_VH * viewport * f;
      card.style.transform =
        `translate3d(0, calc(${shift.toFixed(3)}% + ${rise.toFixed(1)}px), 0) ` +
        `rotate(${(rotations[i] * f).toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      card.style.visibility = f >= 1 ? 'hidden' : '';
    });

    const next = Math.min(Math.max(Math.floor(u + 0.5), 0), n - 1);
    if (next !== active) {
      texts[active].classList.remove('is-active');
      texts[next].classList.add('is-active');
      texts.forEach((text, i) => {
        const description = text.querySelector('.photoshoots__description');
        if (description) description.setAttribute('aria-hidden', i === next ? 'false' : 'true');
      });
      active = next;
    }
  };

  const tick = (time) => {
    frame = 0;
    const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.1) : 1 / 60;
    lastTime = time;
    if (current === null || motion.matches) {
      current = target;
    } else {
      current += (target - current) * (1 - Math.exp(-dt / SCRUB_TAU));
      if (Math.abs(target - current) < 0.0005) current = target;
    }
    render(current);
    if (current !== target) {
      frame = requestAnimationFrame(tick);
    } else {
      lastTime = 0;
    }
  };

  const queue = () => {
    target = progress();
    if (!frame) frame = requestAnimationFrame(tick);
  };

  section.classList.add('is-stacked');
  measure();
  current = progress();
  render(current);

  const remeasure = () => {
    measure();
    queue();
  };
  new ResizeObserver(remeasure).observe(pin);
  window.addEventListener('resize', remeasure);
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('load', remeasure);
  motion.addEventListener('change', queue);
})();

// ---------- Сертификат: анимация один раз ----------
// Аннотация блока certificate: запуск, когда видео целиком попало в экран,
// проигрывается один раз и останавливается на последнем кадре. Видео
// с прозрачным фоном (решение 6 декабря 2026: анимированный WebP на старом
// iPhone шёл рывками, обычное видео давало фон не в цвет плашки). До запуска —
// первый кадр (poster); на подлёте видео начинает грузиться. При уменьшенном
// движении или если браузер не дал запустить (режим энергосбережения на
// iPhone) — сразу последний кадр.
(() => {
  const videos = document.querySelectorAll('video[data-play-once]');
  if (!videos.length) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const showEnd = (video) => {
    video.poster = video.dataset.playOnceEnd;
    video.removeAttribute('autoplay');
  };
  if (motion.matches || !('IntersectionObserver' in window)) {
    videos.forEach(showEnd);
    return;
  }
  const near = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      near.unobserve(entry.target);
      entry.target.preload = 'auto';
      entry.target.load();
    });
  }, { rootMargin: '100% 0px' });
  const full = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      // Если видео выше окна, «целиком» — сколько влезает.
      const need = Math.min(1, window.innerHeight / entry.boundingClientRect.height) - 0.01;
      if (!entry.isIntersecting || entry.intersectionRatio < need) return;
      const video = entry.target;
      full.unobserve(video);
      near.unobserve(video);
      video.muted = true;
      const started = video.play();
      if (started) started.catch(() => showEnd(video));
    });
  }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20).concat(0.99) });
  videos.forEach((video) => {
    near.observe(video);
    full.observe(video);
  });
})();

// ---------- Финальный призыв: фото за курсором ----------
// Курсор вправо — фото влево (вниз — вверх), каждое на свою глубину: крупные
// ближе и сдвигаются сильнее (решение 7 декабря 2026, «очень мягко и с
// минимальным смещением»). Сдвиг не больше запаса до текста и кнопок минус
// поле, поэтому фото не заходят на центр ни на одной ширине; запас
// пересчитывается при смене размера. Только мышь, без уменьшенного движения,
// и только пока блок на экране. Числа ниже — моё предложение, в токенах
// движения их нет.
(() => {
  const section = document.querySelector('.final-cta');
  if (!section) return;

  const pointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const AMPLITUDE = 1.6;   // rem, наибольший сдвиг по горизонтали (глубина 1)
  const VERTICAL = 0.6;    // доля горизонтального сдвига по вертикали
  const SAFETY = 8;        // px, поле до текста, которое фото не пересекают
  const TOUCH = 2;         // px, касание габаритов, которое не считается соседством
  const LAG = 0.45;        // с, за сколько сдвиг проходит ~2/3 пути к цели
  const DEPTH = { girl: 1, shoulder: 0.8, legs: 0.65, hands: 0.5, couple: 0.4 };

  const photos = [...section.querySelectorAll('.final-cta__photo')].map((node) => ({
    node,
    depth: DEPTH[[...node.classList].find((c) => c.startsWith('final-cta__photo--')).split('--')[1]] || 0.5,
    capX: 0, capY: 0, x: 0, y: 0,
  }));

  let target = { x: 0, y: 0 };
  let visible = false;
  let frame = 0;
  let last = 0;

  const enabled = () => pointer.matches && !motion.matches;

  // Запас до содержимого: строки текста (по глифам), звёздочка, кнопки.
  const measure = () => {
    photos.forEach((p) => { p.node.style.transform = ''; });
    const boxes = [];
    section.querySelectorAll('.final-cta__title, .final-cta__text').forEach((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      boxes.push(...range.getClientRects());
    });
    section.querySelectorAll('.final-cta__star, .final-cta__button').forEach((el) => {
      const box = el.getBoundingClientRect();
      if (box.width) boxes.push(box);
    });
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    photos.forEach((p) => {
      const b = p.node.getBoundingClientRect();
      let dx = Infinity;
      let dy = Infinity;
      // Касание в пару пикселей (габарит букв выше самих букв) не считается
      // соседством по этой оси: на 1180 руки в макете стоят над заголовком
      // вплотную к габариту, по горизонтали им двигаться можно.
      boxes.forEach((c) => {
        if (b.top < c.bottom - TOUCH && b.bottom > c.top + TOUCH) {
          dx = Math.min(dx, b.right <= c.left ? c.left - b.right : b.left >= c.right ? b.left - c.right : 0);
        }
        if (b.left < c.right - TOUCH && b.right > c.left + TOUCH) {
          dy = Math.min(dy, b.bottom <= c.top ? c.top - b.bottom : b.top >= c.bottom ? b.top - c.bottom : 0);
        }
      });
      const amp = AMPLITUDE * rem * p.depth;
      p.capX = Math.min(amp, Math.max(0, dx - SAFETY));
      p.capY = Math.min(amp * VERTICAL, Math.max(0, dy - SAFETY));
    });
    apply();
  };

  const apply = () => {
    photos.forEach((p) => {
      p.node.style.transform = p.x || p.y
        ? `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, 0)`
        : '';
    });
  };

  const tick = (now) => {
    frame = 0;
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0.016;
    last = now;
    const k = 1 - Math.exp(-dt / LAG);
    let moving = false;
    photos.forEach((p) => {
      const tx = -target.x * p.capX;
      const ty = -target.y * p.capY;
      p.x += (tx - p.x) * k;
      p.y += (ty - p.y) * k;
      if (Math.abs(tx - p.x) > 0.05 || Math.abs(ty - p.y) > 0.05) moving = true;
      else { p.x = tx; p.y = ty; }
    });
    apply();
    if (moving && visible) frame = requestAnimationFrame(tick);
    else last = 0;
  };

  const run = () => {
    if (!frame && visible && enabled()) frame = requestAnimationFrame(tick);
  };

  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    target = {
      x: (event.clientX / window.innerWidth) * 2 - 1,
      y: (event.clientY / window.innerHeight) * 2 - 1,
    };
    run();
  }, { passive: true });

  document.documentElement.addEventListener('pointerleave', () => {
    target = { x: 0, y: 0 };
    run();
  });

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    run();
  }).observe(section);

  const reset = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    photos.forEach((p) => { p.x = 0; p.y = 0; });
    measure();
  };

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(measure, 150);
  });
  [pointer, motion].forEach((query) => query.addEventListener('change', reset));
  if (document.fonts) document.fonts.ready.then(measure);
  measure();
})();
