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
// на смену карточки — три четверти экрана прокрутки; передняя улетает вверх, остальные
// встают на шаг ближе, текст меняется на середине шага. Последняя карточка
// остаётся, после неё — полшага покоя (11 декабря 2026, был шаг) и блок уходит.
// Геометрия глубины — из макета, а не из примера.
(() => {
  const section = document.querySelector('[data-photoshoots]');
  if (!section) return;
  const pin = section.querySelector('.photoshoots__pin');
  // До 1147 закрепляется не сам блок, а он вместе со следующим.
  const stage = section.closest('[data-photoshoots-stage]');
  const stagePin = stage.querySelector('[data-photoshoots-stage-pin]');
  const joined = window.matchMedia('(max-width: 1147px)');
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
    // Центрируется только стопка, без следующего блока.
    stage.style.setProperty('--photoshoots-pin-height', `${pin.offsetHeight}px`);
    const track = joined.matches ? stage : section;
    const sticky = joined.matches ? stagePin : pin;
    const top = parseFloat(getComputedStyle(sticky).top) || 0;
    const trackTop = track.getBoundingClientRect().top + window.scrollY;
    const travel = track.offsetHeight - sticky.offsetHeight;
    pinStart = trackTop - top;
    const rest = parseFloat(getComputedStyle(stage).getPropertyValue('--photoshoots-rest')) || 0;
    segment = Math.max(travel / (n - 1 + rest), 1);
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
  stage.classList.add('is-stacked');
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

// ---------- Карта в контактах ----------
// Имитация встроенной карты (решения 14 декабря 2026): одна склеенная картинка
// OSM, метка привязана к точке карты. Карта тянется мышью и пальцем с инерцией
// только в пределах картинки, у края пружинит. Зума нет. На телефоне жест
// достаётся либо карте, либо странице — по первому движению пальца.
(() => {
  const view = document.querySelector('[data-map-view]');
  if (!view) return;

  const img = view.querySelector('[data-map-image]');
  const marker = view.querySelector('[data-map-marker]');
  const card = view.closest('.contacts__body')?.querySelector('.address-card');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const RUBBER = 0.35;
  const FRICTION = 0.94;
  const [MX, MY] = img.dataset.marker.split(' ').map(Number);
  const IW = Number(img.getAttribute('width'));
  const IH = Number(img.getAttribute('height'));

  let s = 1; // больше 1 только на экранах шире картинки
  let ox = 0;
  let oy = 0;
  let cw = 0;
  let ch = 0;
  let pinW = 0;
  let pinH = 0;
  let touched = false;
  let frame = 0;
  let drag = null;

  const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
  const rubber = (v, min, max) => {
    if (v < min) return min - (min - v) * RUBBER;
    if (v > max) return max + (v - max) * RUBBER;
    return v;
  };
  const bounds = () => ({ minX: cw - IW * s, maxX: 0, minY: ch - IH * s, maxY: 0 });

  const render = () => {
    img.style.transform = `translate3d(${ox}px, ${oy}px, 0) scale(${s})`;
    marker.style.transform = `translate3d(${ox + MX * s - pinW / 2}px, ${oy + MY * s - pinH}px, 0)`;
  };

  // Где стоит метка при открытии: на широких — посередине свободной от
  // карточки части справа, на мобильном — посередине видимой под карточкой.
  const home = () => {
    const box = view.getBoundingClientRect();
    const cr = card ? card.getBoundingClientRect() : null;
    let x = cw / 2;
    let y = ch / 2 + pinH / 2;
    if (cr && cr.bottom > box.top && cr.top < box.top + ch && cr.right < box.right - pinW) {
      if (cr.bottom - box.top < ch * 0.5) {
        const covered = cr.bottom - box.top;
        y = covered + (ch - covered) / 2 + pinH / 2;
      } else {
        x = (cr.right - box.left + cw) / 2;
      }
    }
    const b = bounds();
    ox = clamp(x - MX * s, b.minX, b.maxX);
    oy = clamp(y - MY * s, b.minY, b.maxY);
  };

  const measure = () => {
    cw = view.clientWidth;
    ch = view.clientHeight;
    const pr = marker.getBoundingClientRect();
    pinW = pr.width;
    pinH = pr.height;
    s = Math.max(cw / IW, ch / IH, 1);
    if (!touched) {
      home();
    } else {
      const b = bounds();
      ox = clamp(ox, b.minX, b.maxX);
      oy = clamp(oy, b.minY, b.maxY);
    }
    render();
  };

  const stopGlide = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  // Инерция после броска; за краем — пружина обратно.
  const glide = (vx, vy) => {
    stopGlide();
    let last = performance.now();
    const axis = (pos, v, min, max, dt) => {
      if (pos < min || pos > max) {
        const edge = pos < min ? min : max;
        pos += (edge - pos) * Math.min(0.2 * dt, 1);
        if (Math.abs(edge - pos) < 0.3) pos = edge;
        return [pos, 0];
      }
      return [pos + v * dt, v * FRICTION ** dt];
    };
    const step = (now) => {
      const dt = Math.min((now - last) / 16.67, 3);
      last = now;
      const b = bounds();
      [ox, vx] = axis(ox, vx, b.minX, b.maxX, dt);
      [oy, vy] = axis(oy, vy, b.minY, b.maxY, dt);
      render();
      const inside = ox >= b.minX && ox <= b.maxX && oy >= b.minY && oy <= b.maxY;
      if (inside && Math.abs(vx) < 0.05 && Math.abs(vy) < 0.05) {
        frame = 0;
        return;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };

  // Общее для мыши и пальца: начало, ход и конец перетаскивания.
  const beginDrag = (x, y, t) => {
    stopGlide();
    touched = true;
    drag = { x, y, ox, oy, samples: [[t, x, y]] };
    view.classList.add('is-dragging');
  };

  const moveDrag = (x, y, t) => {
    const b = bounds();
    ox = rubber(drag.ox + x - drag.x, b.minX, b.maxX);
    oy = rubber(drag.oy + y - drag.y, b.minY, b.maxY);
    drag.samples.push([t, x, y]);
    if (drag.samples.length > 5) drag.samples.shift();
    render();
  };

  const finishDrag = (t, cancelled) => {
    view.classList.remove('is-dragging');
    let vx = 0;
    let vy = 0;
    const smp = drag.samples;
    const [t0, x0, y0] = smp[0];
    const [t1, x1, y1] = smp[smp.length - 1];
    // Пауза перед отпусканием гасит бросок.
    if (!cancelled && !motion.matches && t1 - t0 > 0 && t - t1 < 80) {
      vx = ((x1 - x0) / (t1 - t0)) * 16.67;
      vy = ((y1 - y0) / (t1 - t0)) * 16.67;
    }
    drag = null;
    glide(vx, vy);
  };

  // Мышь и перо — pointer-события; палец — touch-события ниже.
  let pointerId = null;

  view.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.button !== 0 || !view.classList.contains('is-ready')) return;
    pointerId = e.pointerId;
    beginDrag(e.clientX, e.clientY, e.timeStamp);
    view.setPointerCapture(e.pointerId);
  });

  view.addEventListener('pointermove', (e) => {
    if (drag && e.pointerId === pointerId) moveDrag(e.clientX, e.clientY, e.timeStamp);
  });

  const endPointer = (e, cancelled) => {
    if (!drag || e.pointerId !== pointerId) return;
    pointerId = null;
    finishDrag(e.timeStamp, cancelled);
  };

  view.addEventListener('pointerup', (e) => endPointer(e, false));
  view.addEventListener('pointercancel', (e) => endPointer(e, true));
  view.addEventListener('lostpointercapture', (e) => endPointer(e, true));

  // Палец: направление решает первое движение. Больше по горизонтали — жест
  // целиком у карты (страница не листается, карта ходит в обе стороны);
  // больше по вертикали — жест целиком у страницы, карта стоит. Два пальца —
  // всегда страница.
  let touch = null;

  view.addEventListener('touchstart', (e) => {
    if (!view.classList.contains('is-ready')) return;
    if (e.touches.length !== 1) {
      if (touch && touch.lock === 'map' && drag) finishDrag(e.timeStamp, true);
      touch = null;
      return;
    }
    stopGlide();
    const t = e.touches[0];
    touch = { id: t.identifier, x: t.clientX, y: t.clientY, lock: null };
  }, { passive: true });

  view.addEventListener('touchmove', (e) => {
    if (!touch) return;
    const t = [...e.changedTouches].find((c) => c.identifier === touch.id);
    if (!t) return;
    if (!touch.lock) {
      const dx = t.clientX - touch.x;
      const dy = t.clientY - touch.y;
      if (Math.hypot(dx, dy) < 4) return;
      touch.lock = Math.abs(dx) > Math.abs(dy) ? 'map' : 'page';
      if (touch.lock === 'map') beginDrag(touch.x, touch.y, e.timeStamp);
    }
    if (touch.lock !== 'map') return;
    if (e.cancelable) e.preventDefault();
    moveDrag(t.clientX, t.clientY, e.timeStamp);
  }, { passive: false });

  const endTouch = (e, cancelled) => {
    if (!touch) return;
    if (![...e.changedTouches].some((c) => c.identifier === touch.id)) return;
    if (touch.lock === 'map' && drag) finishDrag(e.timeStamp, cancelled);
    touch = null;
  };

  view.addEventListener('touchend', (e) => endTouch(e, false));
  view.addEventListener('touchcancel', (e) => endTouch(e, true));

  view.addEventListener('keydown', (e) => {
    const STEP = 100;
    const moves = { ArrowLeft: [STEP, 0], ArrowRight: [-STEP, 0], ArrowUp: [0, STEP], ArrowDown: [0, -STEP] };
    if (e.target !== view || !moves[e.key] || !view.classList.contains('is-ready')) return;
    e.preventDefault();
    touched = true;
    stopGlide();
    const b = bounds();
    ox = clamp(ox + moves[e.key][0], b.minX, b.maxX);
    oy = clamp(oy + moves[e.key][1], b.minY, b.maxY);
    render();
  });

  const start = () => {
    view.classList.add('is-ready');
    measure();
    new ResizeObserver(() => measure()).observe(view);
  };

  if (img.complete && img.naturalWidth) start();
  else img.addEventListener('load', start, { once: true });
})();
