// global.js — общее для всех страниц.

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Safari на iPhone не включает :active без обработчика касания на странице;
// нужен для состояния «нажато» у кнопок (решение 8 декабря 2026).
document.addEventListener('touchstart', () => {}, { passive: true });

// iPhone и iPad увеличивают страницу, когда палец ставит курсор в поле с текстом
// мельче 16 px. Ограничение масштаба это отключает; щипок на iOS оно не
// запрещает. На Android запретило бы, поэтому только iOS (11 декабря 2026).
if (/iP(hone|ad|od)/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
  const meta = document.querySelector('meta[name="viewport"]');
  if (meta) meta.content += ', maximum-scale=1';
}

// ---------- Шапка ----------
// Прячется при прокрутке вниз, появляется при прокрутке вверх (решение 1 октября).
// На мобильном капсула плавно растягивается в меню и сжимается обратно.
(() => {
  const header = document.querySelector('[data-header]');
  if (!header) return;

  const toggle = header.querySelector('[data-header-toggle]');
  const mobile = window.matchMedia('(max-width: 1147px)');
  const content = () => header.querySelectorAll(
    '.header__nav, .header-button, .header__phone, .header__lang'
  );
  let lastY = window.scrollY;
  let running = [];

  const isOpen = () => header.classList.contains('header--open');

  const motion = () => {
    const css = getComputedStyle(document.documentElement);
    return {
      duration: parseFloat(css.getPropertyValue('--duration-menu')) || 400,
      easing: css.getPropertyValue('--ease-menu').trim() || 'ease-out',
    };
  };

  const stopRunning = () => {
    running.forEach((animation) => animation.cancel());
    running = [];
    header.classList.remove('header--animating');
  };

  const setState = (open) => {
    header.classList.toggle('header--open', open);
    toggle.setAttribute('aria-expanded', String(open));
    const ru = document.documentElement.lang.startsWith('ru');
    toggle.setAttribute('aria-label', open ? (ru ? 'Закрыть меню' : 'Close menu') : (ru ? 'Открыть меню' : 'Open menu'));
  };

  // Плашка меняет ширину и высоту одновременно; содержимое меню проявляется
  // по ходу раскрытия и гаснет в начале сворачивания.
  const animateTo = (open) => {
    stopRunning();
    if (open) header.classList.remove('header--hidden');

    if (reducedMotion.matches || !mobile.matches) {
      setState(open);
      return;
    }

    const first = header.getBoundingClientRect();
    setState(open);
    const last = header.getBoundingClientRect();
    if (!open) header.classList.add('header--open');

    const { duration, easing } = motion();
    header.classList.add('header--animating');

    const shell = header.animate(
      [
        { width: `${first.width}px`, height: `${first.height}px` },
        { width: `${last.width}px`, height: `${last.height}px` },
      ],
      // fill: forwards — чтобы в конце не мелькнул исходный размер,
      // пока снимается класс; сама анимация снимается сразу после.
      { duration, easing, fill: 'forwards' }
    );

    const fade = [...content()].map((node) => node.animate(
      open ? [{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }]
           : [{ opacity: 1 }, { opacity: 0, offset: 0.4 }, { opacity: 0 }],
      { duration, easing: 'linear', fill: 'both' }
    ));

    running = [shell, ...fade];
    shell.finished.then(() => {
      if (!open) header.classList.remove('header--open');
      stopRunning();
    }).catch(() => {});
  };

  toggle.addEventListener('click', () => animateTo(!isOpen()));

  header.addEventListener('click', (event) => {
    if (isOpen() && event.target.closest('a')) animateTo(false);
  });

  // Тап по любому месту вне шапки сворачивает раскрытое меню
  // (решение 8 декабря 2026).
  document.addEventListener('click', (event) => {
    if (isOpen() && !header.contains(event.target)) animateTo(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) {
      animateTo(false);
      toggle.focus();
    }
  });

  mobile.addEventListener('change', () => {
    stopRunning();
    setState(false);
  });

  // Закреплённое содержимое, которое капсула не должна накрывать: пока оно
  // под ней, капсула не показывается (data-header-avoid; подпись жанров
  // на странице съёмок, решение 9 декабря 2026).
  // Границы по прокрутке считаются заранее, без замеров на ходу: замер липкой
  // подписи в каждом кадре дёргал шапку на iPhone (9 декабря 2026). Подпись —
  // верх липкого блока; её путь — путь этого блока по родителю.
  const avoid = [...document.querySelectorAll('[data-header-avoid]')];
  let avoidZones = [];
  const measureAvoid = () => {
    if (isOpen()) return;
    avoidZones = [];
    if (!mobile.matches) return;
    const headerBottom = header.offsetTop + header.offsetHeight;
    avoid.forEach((node) => {
      const pin = node.closest('[data-header-avoid-pin]') || node;
      const top = pin.parentElement.getBoundingClientRect().top + window.scrollY;
      const travel = pin.parentElement.offsetHeight - pin.offsetHeight;
      avoidZones.push({
        from: top - headerBottom,
        // Запас в высоту шапки: снизу она успевает уйти до встречи с подписью.
        to: top + travel + node.offsetHeight + headerBottom,
      });
    });
  };
  const isCovering = () => avoidZones.some(({ from, to }) => window.scrollY > from && window.scrollY < to);
  if (avoid.length) {
    measureAvoid();
    window.addEventListener('load', measureAvoid);
    mobile.addEventListener('change', measureAvoid);
    if ('ResizeObserver' in window) new ResizeObserver(measureAvoid).observe(document.body);
  }

  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (Math.abs(y - lastY) < 4) return;
    const goingDown = y > lastY;
    const pastHeader = y > header.offsetTop + header.offsetHeight;
    if (!isOpen()) header.classList.toggle('header--hidden', (goingDown && pastHeader) || isCovering());
    lastY = y;
  }, { passive: true });

  header.addEventListener('focusin', () => header.classList.remove('header--hidden'));
})();

// ---------- Пунктир за курсором ----------
// Пунктир кнопки 5/3 сливается в сплошную линию там, куда подходит курсор
// (идея 27 сентября, прототип prototypes/button-cursor-dashes.html).
// Зона влияния 30 px (4 декабря 2026; было 60, затем 50). С клавиатуры — сплошной целиком; при уменьшенном
// движении — сплошной целиком на наведении, без следования.
(() => {
  const RADIUS = 30;
  const svgNS = 'http://www.w3.org/2000/svg';
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const smoothstep = (value) => value * value * (3 - 2 * value);

  document.querySelectorAll('[data-dash-follow]').forEach((button) => {
    const svg = button.querySelector('svg');
    if (!svg) return;

    const measure = document.createElementNS(svgNS, 'path');
    measure.style.visibility = 'hidden';
    const group = document.createElementNS(svgNS, 'g');
    svg.append(measure, group);
    button.classList.add('dash-follow');

    const cursor = { x: 0, y: 0, targetX: 0, targetY: 0, mix: 0, inside: false };
    let keyboardFocus = false;
    let segments = [];
    let perimeter = 0;
    let period = 0;
    let gap = 0;
    let frame = 0;
    let lastTime = 0;

    const render = () => {
      if (!segments.length) return;
      const full = keyboardFocus || (reducedMotion.matches && cursor.inside);
      const strength = segments.map((segment) => {
        if (full) return 1;
        const distance = Math.hypot(segment.gapPoint.x - cursor.x, segment.gapPoint.y - cursor.y);
        const inner = RADIUS * 0.3;
        const falloff = clamp((RADIUS - distance) / (RADIUS - inner), 0, 1);
        return smoothstep(falloff) * cursor.mix;
      });

      segments.forEach((segment, index) => {
        const previous = strength[(index - 1 + segments.length) % segments.length];
        const next = strength[index];
        const left = previous * (gap / 2 + 0.03);
        const right = next * (gap / 2 + 0.03);
        const start = index * period - left;
        const length = period - gap + left + right;
        segment.node.setAttribute('stroke-dasharray', `${length.toFixed(4)} ${(perimeter - length).toFixed(4)}`);
        segment.node.setAttribute('stroke-dashoffset', (-start).toFixed(4));
      });
    };

    const tick = (time) => {
      frame = 0;
      const dt = Math.min(48, lastTime ? time - lastTime : 16);
      lastTime = time;
      const follow = 1 - Math.exp(-dt / 38);
      const fade = 1 - Math.exp(-dt / 72);
      cursor.x += (cursor.targetX - cursor.x) * follow;
      cursor.y += (cursor.targetY - cursor.y) * follow;
      const target = cursor.inside ? 1 : 0;
      cursor.mix += (target - cursor.mix) * fade;
      const settled = Math.abs(target - cursor.mix) < 0.001 &&
        Math.abs(cursor.x - cursor.targetX) < 0.02 && Math.abs(cursor.y - cursor.targetY) < 0.02;
      if (settled) {
        cursor.mix = target;
        cursor.x = cursor.targetX;
        cursor.y = cursor.targetY;
      }
      render();
      if (!settled) frame = requestAnimationFrame(tick);
      else lastTime = 0;
    };

    const schedule = () => {
      if (reducedMotion.matches) {
        cursor.mix = cursor.inside ? 1 : 0;
        cursor.x = cursor.targetX;
        cursor.y = cursor.targetY;
        render();
        return;
      }
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const rebuild = () => {
      const width = button.clientWidth;
      const height = button.clientHeight;
      if (!width || !height) return;
      const inset = 1.5;
      const r = (height - inset * 2) / 2;
      const left = inset;
      const right = width - inset;
      const top = inset;
      const bottom = height - inset;
      const d = `M ${left + r} ${top} H ${right - r} ` +
        `A ${r} ${r} 0 0 1 ${right} ${top + r} ` +
        `A ${r} ${r} 0 0 1 ${right - r} ${bottom} ` +
        `H ${left + r} A ${r} ${r} 0 0 1 ${left} ${bottom - r} ` +
        `A ${r} ${r} 0 0 1 ${left + r} ${top} Z`;
      svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
      measure.setAttribute('d', d);
      perimeter = measure.getTotalLength();
      const count = Math.max(12, Math.round(perimeter / 8));
      period = perimeter / count;
      gap = period * 3 / 8;
      group.replaceChildren();
      segments = Array.from({ length: count }, (_, index) => {
        const node = document.createElementNS(svgNS, 'path');
        node.setAttribute('d', d);
        group.appendChild(node);
        return { node, gapPoint: measure.getPointAtLength(index * period + period - gap / 2) };
      });
      render();
    };

    const move = (event) => {
      const bounds = button.getBoundingClientRect();
      cursor.targetX = event.clientX - bounds.left;
      cursor.targetY = event.clientY - bounds.top;
      if (!cursor.inside) {
        cursor.x = cursor.targetX;
        cursor.y = cursor.targetY;
      }
      cursor.inside = true;
      schedule();
    };

    const leave = () => {
      cursor.inside = false;
      schedule();
    };

    button.addEventListener('pointerenter', move);
    button.addEventListener('pointermove', move);
    button.addEventListener('pointerleave', leave);
    button.addEventListener('pointercancel', leave);
    button.addEventListener('focus', () => {
      keyboardFocus = button.matches(':focus-visible');
      render();
    });
    button.addEventListener('blur', () => {
      keyboardFocus = false;
      render();
    });

    new ResizeObserver(rebuild).observe(button);
    if (document.fonts) document.fonts.ready.then(rebuild);
    rebuild();
  });
})();

// ---------- Отрисовка орнаментов подвала ----------
// Орнамент рисуется из точки, когда на экране 80 % подвала (решение 6 декабря 2026)
// (описание компонента Footer; прототип prototypes/ornament-variant-1-draw.html).
// Один раз за загрузку страницы. При уменьшенном движении — сразу нарисован.
(() => {
  const ornaments = document.querySelectorAll('[data-ornament-draw]');
  const footer = document.querySelector('.footer');
  if (!ornaments.length || !footer || reducedMotion.matches || !('IntersectionObserver' in window)) return;

  ornaments.forEach((svg) => svg.classList.add('ornament--waiting'));

  const draw = () => ornaments.forEach((svg) => {
    svg.classList.remove('ornament--waiting');
    svg.classList.add('ornament--drawing');
  });

  // 80 % подвала на экране; если подвал выше окна, хватает той доли, что влезает.
  const ratio = () => Math.min(0.8, window.innerHeight / footer.offsetHeight);
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.intersectionRatio >= ratio())) {
      observer.disconnect();
      draw();
    }
  }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20).concat(ratio()) });

  observer.observe(footer);
})();

// ---------- Рост бокового орнамента (рисунок 2) ----------
// Перенос демо html/ornament-corner-demo.html (Ornament · left, 1109:8227):
// вектор режется на линии (по команде M), из точки-развилки (data-ornament-wave,
// координаты рисунка) идёт «волна» со скоростью 190 единиц рисунка в секунду;
// на другую линию она перескакивает только там, где конец одной касается
// другой. Видна та часть каждой линии, до которой волна дошла
// (stroke-dasharray). Ветка, не касающаяся развилки, растёт из своей ближайшей
// к ней точки. Один раз за загрузку, когда на экране 80 % орнамента.
// При уменьшенном движении и без скрипта орнамент просто нарисован.
(() => {
  const svgs = document.querySelectorAll('[data-ornament-wave]');
  if (!svgs.length || reducedMotion.matches || !('IntersectionObserver' in window)) return;

  const NS = 'http://www.w3.org/2000/svg';
  const SPEED = 190;
  const STEP = 0.5;
  const TOUCH = 2;

  const prepare = (svg) => {
    const src = svg.querySelector('.ornament__line');
    if (!src) return null;
    const origin = svg.dataset.ornamentWave.trim().split(/[\s,]+/).map(Number);
    const parts = src.getAttribute('d').trim().split(/(?=M)/).filter(Boolean);

    // 1. Линии и точки на них.
    const lines = [];
    const pts = [];
    parts.forEach((d) => {
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', d);
      path.setAttribute('class', 'ornament__line');
      path.style.strokeDasharray = '0 9999';
      src.before(path);
      const len = path.getTotalLength();
      const n = Math.max(1, Math.ceil(len / STEP));
      const first = pts.length;
      for (let i = 0; i <= n; i += 1) {
        const s = (len * i) / n;
        const q = path.getPointAtLength(s);
        pts.push({ x: q.x, y: q.y, line: lines.length, s });
      }
      lines.push({ el: path, len, first, last: pts.length - 1 });
    });
    src.remove();

    // 2. Граф: соседние точки линии и стыки «конец линии ↔ любая точка».
    const adj = pts.map(() => []);
    const link = (a, b, w) => { adj[a].push([b, w]); adj[b].push([a, w]); };
    lines.forEach((L) => {
      for (let i = L.first; i < L.last; i += 1) link(i, i + 1, L.len / (L.last - L.first));
    });
    const grid = new Map();
    const key = (x, y) => `${Math.floor(x / TOUCH)},${Math.floor(y / TOUCH)}`;
    pts.forEach((p, i) => {
      const k = key(p.x, p.y);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(i);
    });
    const near = (i) => {
      const p = pts[i];
      const gx = Math.floor(p.x / TOUCH);
      const gy = Math.floor(p.y / TOUCH);
      const out = [];
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dy = -1; dy <= 1; dy += 1) {
          (grid.get(`${gx + dx},${gy + dy}`) || []).forEach((j) => {
            if (Math.hypot(pts[j].x - p.x, pts[j].y - p.y) <= TOUCH) out.push(j);
          });
        }
      }
      return out;
    };
    lines.forEach((L) => [L.first, L.last].forEach((e) => near(e).forEach((j) => {
      if (pts[j].line !== pts[e].line || Math.abs(pts[j].s - pts[e].s) > 3 * TOUCH) link(e, j, 0);
    })));

    // 3. Время прихода волны (Дейкстра); оторванные куски цепляются к ближайшему.
    const dist = new Float64Array(pts.length).fill(Infinity);
    const wave = (seeds) => {
      const heap = [];
      const push = (d, i) => {
        heap.push([d, i]);
        let c = heap.length - 1;
        while (c) {
          const p = (c - 1) >> 1;
          if (heap[p][0] <= heap[c][0]) break;
          [heap[p], heap[c]] = [heap[c], heap[p]];
          c = p;
        }
      };
      const pop = () => {
        const top = heap[0];
        const end = heap.pop();
        if (heap.length) {
          heap[0] = end;
          let c = 0;
          for (;;) {
            const l = 2 * c + 1;
            const r = l + 1;
            let m = c;
            if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
            if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
            if (m === c) break;
            [heap[m], heap[c]] = [heap[c], heap[m]];
            c = m;
          }
        }
        return top;
      };
      seeds.forEach(([i, d]) => { if (d < dist[i]) { dist[i] = d; push(d, i); } });
      while (heap.length) {
        const [d, i] = pop();
        if (d > dist[i]) continue;
        adj[i].forEach(([j, w]) => { if (d + w < dist[j]) { dist[j] = d + w; push(d + w, j); } });
      }
    };
    const fromOrigin = (p) => Math.hypot(p.x - origin[0], p.y - origin[1]);
    let o = 0;
    pts.forEach((p, i) => { if (fromOrigin(p) < fromOrigin(pts[o])) o = i; });
    wave(pts.map((p, i) => [i, Math.hypot(p.x - pts[o].x, p.y - pts[o].y) <= TOUCH ? 0 : Infinity])
      .filter((seed) => seed[1] === 0));
    for (;;) {
      let u = -1;
      let g = Infinity;
      pts.forEach((p, i) => {
        if (dist[i] < Infinity) return;
        const h = fromOrigin(p);
        if (h < g) { g = h; u = i; }
      });
      if (u < 0) break;
      wave([[u, g]]);
    }

    // 4. Кадр: на каждой линии видны точки, до которых дошла волна.
    const frame = (reach) => lines.forEach((L) => {
      const segs = [];
      let a = null;
      for (let i = L.first; i <= L.last; i += 1) {
        const on = dist[i] <= reach;
        if (on && a === null) a = pts[i].s;
        if (!on && a !== null) { segs.push([a, pts[i - 1].s]); a = null; }
      }
      if (a !== null) segs.push([a, L.len]);
      if (!segs.length) { L.el.style.strokeDasharray = '0 9999'; return; }
      if (segs.length === 1 && segs[0][0] === 0 && segs[0][1] >= L.len) {
        L.el.style.strokeDasharray = '';
        return;
      }
      const arr = [0, segs[0][0]];
      segs.forEach(([s, e], k) => {
        arr.push(e - s);
        if (k < segs.length - 1) arr.push(segs[k + 1][0] - e);
      });
      arr.push(9999);
      L.el.style.strokeDasharray = arr.map((v) => v.toFixed(2)).join(' ');
    });

    return { frame, total: Math.max(...dist) / SPEED };
  };

  const play = ({ frame, total }) => {
    const t0 = performance.now();
    const tick = (now) => {
      const t = (now - t0) / 1000;
      frame(t * SPEED);
      if (t < total) requestAnimationFrame(tick);
      else frame(Infinity);
    };
    requestAnimationFrame(tick);
  };

  svgs.forEach((svg) => {
    const ornament = prepare(svg);
    if (!ornament) return;
    // 80 % орнамента на экране; если орнамент выше окна — та доля, что влезает.
    const ratio = () => Math.min(0.8, window.innerHeight / svg.getBoundingClientRect().height);
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.intersectionRatio >= ratio())) {
        observer.disconnect();
        play(ornament);
      }
    }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) });
    observer.observe(svg);
  });
})();

// ---------- Пунктир плашек с вырезанными уголками ----------
// Прямоугольник, отбитый от края плашки на --cut-border-inset, минус четыре
// круга радиусом --cut-border-radius с центрами в углах плашки (как SUBTRACT
// в Figma). Линия 1 px внутрь: контур сдвинут на полпикселя внутрь.
// Пересчитывается при каждом изменении размера плашки.
(() => {
  const svgs = document.querySelectorAll('[data-cut-border]');
  if (!svgs.length) return;

  const draw = (svg) => {
    const path = svg.querySelector('path');
    const plate = svg.parentElement;
    const style = getComputedStyle(plate);
    const w = plate.clientWidth;
    const h = plate.clientHeight;
    const e = parseFloat(style.getPropertyValue('--cut-border-inset')) + 0.5;
    const r = parseFloat(style.getPropertyValue('--cut-border-radius')) + 0.5;
    if (!w || !h || !(r > e)) return;

    // Точка, где круг из угла плашки пересекает сторону контура.
    const a = Math.sqrt(r * r - e * e);
    const n = (v) => +v.toFixed(3);
    svg.setAttribute('viewBox', `0 0 ${n(w)} ${n(h)}`);
    path.setAttribute('d', [
      `M ${n(a)} ${n(e)}`,
      `H ${n(w - a)}`,
      `A ${n(r)} ${n(r)} 0 0 0 ${n(w - e)} ${n(a)}`,
      `V ${n(h - a)}`,
      `A ${n(r)} ${n(r)} 0 0 0 ${n(w - a)} ${n(h - e)}`,
      `H ${n(a)}`,
      `A ${n(r)} ${n(r)} 0 0 0 ${n(e)} ${n(h - a)}`,
      `V ${n(a)}`,
      `A ${n(r)} ${n(r)} 0 0 0 ${n(a)} ${n(e)}`,
      'Z',
    ].join(' '));
  };

  const observer = new ResizeObserver((entries) => {
    entries.forEach((entry) => {
      const svg = entry.target.querySelector(':scope > [data-cut-border]');
      if (svg) draw(svg);
    });
  });
  svgs.forEach((svg) => {
    draw(svg);
    observer.observe(svg.parentElement);
  });
})();

/* Лента с перетаскиванием мышью (data-drag-scroll). Палец и тачпад листают
   нативно, доводка CSS (не дальше одной карточки за жест). Мышью ленту тянут;
   на отпускании едем к ближайшей карточке, а при броске к соседней в сторону
   броска, не дальше. Нативная доводка выключена, пока лента не доехала:
   если включить её раньше, Chrome обрывает плавный ход и прыгает
   (6 декабря 2026). */
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const FLING = 0.4; // px/мс — быстрее считается броском
  const WINDOW = 100; // мс — по этому отрезку считается скорость

  document.querySelectorAll('[data-drag-scroll]').forEach((el) => {
    let dragging = false;
    let moved = false;
    let startX = 0;
    let startLeft = 0;
    let samples = [];
    let settle = null;

    const snapTargets = () => {
      const pad = parseFloat(getComputedStyle(el).scrollPaddingInlineStart) || 0;
      const max = el.scrollWidth - el.clientWidth;
      const xs = [...el.firstElementChild.children].map((item) =>
        Math.min(max, Math.max(0, item.offsetLeft - pad)));
      return [...new Set(xs.map(Math.round))].sort((a, b) => a - b);
    };

    const stopSettle = () => {
      if (!settle) return;
      el.removeEventListener('scroll', settle.onScroll);
      clearTimeout(settle.timer);
      settle = null;
    };

    const finish = () => {
      stopSettle();
      el.classList.remove('is-dragging');
    };

    // Тянется, только когда есть куда: в Other rooms на десктопе все три
    // карточки помещаются, и лента стоит (решение 8 декабря 2026).
    const scrollable = () => el.scrollWidth - el.clientWidth > 1;
    const markScrollable = () => el.classList.toggle('is-scrollable', scrollable());
    const watch = new ResizeObserver(markScrollable);
    watch.observe(el);
    watch.observe(el.firstElementChild);
    window.addEventListener('resize', markScrollable, { passive: true });
    markScrollable();

    el.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'mouse' || event.button !== 0 || !scrollable()) return;
      stopSettle();
      dragging = true;
      moved = false;
      startX = event.clientX;
      startLeft = el.scrollLeft;
      samples = [[event.timeStamp, event.clientX]];
    });

    el.addEventListener('pointermove', (event) => {
      if (!dragging) return;
      const dx = event.clientX - startX;
      if (!moved) {
        if (Math.abs(dx) < 4) return;
        moved = true;
        el.setPointerCapture(event.pointerId);
        el.classList.add('is-dragging');
        window.getSelection()?.removeAllRanges();
      }
      el.scrollLeft = startLeft - dx;
      samples.push([event.timeStamp, event.clientX]);
      while (samples.length > 2 && event.timeStamp - samples[0][0] > WINDOW) samples.shift();
    });

    const release = (event) => {
      if (!dragging) return;
      dragging = false;
      if (!moved) return;

      // Скорость по последним ~100 мс, а не по последнему событию: у Chrome
      // соседние события мыши бывают в долях миллисекунды друг от друга.
      const first = samples[0];
      const dt = event.timeStamp - first[0];
      const velocity = dt > 0 && dt <= WINDOW * 1.5 ? (event.clientX - first[1]) / dt : 0;

      const targets = snapTargets();
      const x = el.scrollLeft;
      let target;
      if (velocity <= -FLING) target = targets.find((t) => t > x + 1) ?? targets[targets.length - 1];
      else if (velocity >= FLING) target = [...targets].reverse().find((t) => t < x - 1) ?? targets[0];
      else target = targets.reduce((best, t) => (Math.abs(t - x) < Math.abs(best - x) ? t : best), targets[0]);

      if (Math.abs(target - x) < 1) {
        finish();
        return;
      }
      el.scrollTo({ left: target, behavior: reduce.matches ? 'auto' : 'smooth' });
      settle = {
        onScroll: () => {
          if (Math.abs(el.scrollLeft - target) < 1) finish();
        },
        timer: setTimeout(finish, 1500),
      };
      el.addEventListener('scroll', settle.onScroll, { passive: true });
    };

    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('wheel', () => { if (settle) finish(); }, { passive: true });
    el.addEventListener('click', (event) => {
      if (moved) {
        event.preventDefault();
        event.stopPropagation();
        moved = false;
      }
    }, true);
    el.addEventListener('dragstart', (event) => event.preventDefault());
    el.addEventListener('selectstart', (event) => {
      if (dragging) event.preventDefault();
    });
  });
})();

/* Капсула шапки (до 1147). Раньше — маска из семи слоёв (четыре уголка,
   боковины, середина); старый iPhone дорисовывал их по одному, и плашка
   появлялась кусками (6 декабря 2026). Теперь те же куски — подконтуры
   одного path в одну сторону обхода: он закрашивается и сглаживается
   целиком, без швов на стыках. Размеры и положения — как у слоёв маски:
   уголок 1.0765 × 2.3895rem в 0.54 px от верха и низа, боковины между
   уголками, середина на всю высоту без 1.027rem по краям. Уголки — контуры
   из макета (в <defs>), здесь только сдвигаются и масштабируются. */
(() => {
  const svg = document.querySelector('[data-header-shape]');
  if (!svg) return;
  const bar = svg.parentElement;
  const out = svg.querySelector('.header__shape-path');
  const mobile = window.matchMedia('(max-width: 1147px)');

  // Контур из M / H / V / C / Z (абсолютные) → отрезки с точками.
  const parse = (d) => {
    const tokens = d.match(/[MHVCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi);
    const segs = [];
    let cmd = '';
    let x = 0;
    let y = 0;
    let i = 0;
    const num = () => parseFloat(tokens[i++]);
    while (i < tokens.length) {
      if (/[MHVCZ]/i.test(tokens[i])) cmd = tokens[i++].toUpperCase();
      if (cmd === 'Z') continue;
      if (cmd === 'M') { x = num(); y = num(); continue; }
      const from = [x, y];
      if (cmd === 'H') { x = num(); segs.push({ from, to: [x, y] }); }
      else if (cmd === 'V') { y = num(); segs.push({ from, to: [x, y] }); }
      else if (cmd === 'C') {
        const c1 = [num(), num()];
        const c2 = [num(), num()];
        x = num(); y = num();
        segs.push({ from, c1, c2, to: [x, y] });
      }
    }
    return segs;
  };
  const area = (segs) => segs.reduce((sum, s) => sum + s.from[0] * s.to[1] - s.to[0] * s.from[1], 0);
  const reverse = (segs) => segs.slice().reverse().map((s) =>
    (s.c1 ? { from: s.to, c1: s.c2, c2: s.c1, to: s.from } : { from: s.to, to: s.from }));
  // Все подконтуры по часовой (в координатах экрана площадь > 0).
  const corners = {};
  svg.querySelectorAll('[data-corner]').forEach((node) => {
    const segs = parse(node.getAttribute('d'));
    corners[node.dataset.corner] = area(segs) > 0 ? segs : reverse(segs);
  });

  const n = (v) => +v.toFixed(3);
  const draw = () => {
    if (!mobile.matches) return;
    // Дробные размеры: во время раскрытия плашка бывает шириной 310,5,
    // а clientWidth округлил бы до 311 и сдвинул правый край фигуры.
    const box = bar.getBoundingClientRect();
    const w = box.width;
    const h = box.height;
    if (!w || !h) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 10;
    const cw = 1.0765 * rem;
    const ch = 2.3895 * rem;
    const chb = 2.3896 * rem;
    const sx = cw / 10.7646;
    const parts = [];
    const corner = (segs, ox, oy, sy) => {
      const p = ([px, py]) => `${n(ox + px * sx)} ${n(oy + py * sy)}`;
      parts.push(`M${p(segs[0].from)}`
        + segs.map((s) => (s.c1 ? `C${p(s.c1)} ${p(s.c2)} ${p(s.to)}` : `L${p(s.to)}`)).join('')
        + 'Z');
    };
    const rect = (x, y, rw, rh) => {
      if (rw <= 0 || rh <= 0) return;
      parts.push(`M${n(x)} ${n(y)}H${n(x + rw)}V${n(y + rh)}H${n(x)}Z`);
    };
    corner(corners.lt, 0, 0.54, ch / 23.8945);
    corner(corners.lb, 0, h - 0.54 - chb, chb / 23.8955);
    corner(corners.rt, w - cw, 0.54, ch / 23.8945);
    corner(corners.rb, w - cw, h - 0.54 - chb, chb / 23.8955);
    const side = h - 4.686 * rem;
    rect(0, (h - side) / 2, cw, side);
    rect(w - cw, (h - side) / 2, cw, side);
    rect(1.027 * rem, 0, w - 2.054 * rem, h);
    out.setAttribute('d', parts.join(''));
    bar.classList.add('header__bar--shape');
  };

  draw();
  new ResizeObserver(draw).observe(bar);
  mobile.addEventListener('change', draw);
})();

// ---------- Кнопка «наверх» ----------
// Появляется после прокрутки на высоту окна, по нажатию плавно ведёт к началу
// страницы (описание компонента BackToTop). При уменьшенном движении — сразу.
// Прячется, пока на экране подвал (решение 7 декабря 2026: «Прятать»), чтобы
// не закрывать его ссылки.
(() => {
  const button = document.querySelector('[data-back-to-top]');
  if (!button) return;

  const footer = document.querySelector('.footer');
  let footerShown = false;
  let queued = false;
  const update = () => {
    queued = false;
    button.classList.toggle(
      'back-to-top--visible',
      window.scrollY > window.innerHeight && !footerShown
    );
  };

  if (footer && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      footerShown = entry.isIntersecting;
      update();
    }).observe(footer);
  }

  window.addEventListener('scroll', () => {
    if (!queued) { queued = true; requestAnimationFrame(update); }
  }, { passive: true });

  button.addEventListener('click', (event) => {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    button.blur();
  });

  update();
})();

// ---------- Кнопки на целых пикселях ----------
// Пунктир кнопки — встроенный SVG; iPhone Safari ставит его на целый пиксель,
// а заливку на дробный, и при дробной позиции кнопки пунктир съезжает
// (решение 7 декабря 2026: «если это из за полупикселей, то нужно округлить
// до целых»). Кнопка сдвигается на остаток до целого пикселя относительным
// смещением — соседей это не двигает. Пересчёт при смене размера и после
// загрузки шрифтов; у кнопок в закреплённых блоках позиция в покое.
(() => {
  const buttons = [...document.querySelectorAll('.button')];
  if (!buttons.length) return;

  const snap = () => {
    buttons.forEach((button) => { button.style.top = ''; button.style.left = ''; });
    const shifts = buttons.map((button) => {
      const box = button.getBoundingClientRect();
      const y = box.top + window.scrollY;
      const x = box.left + window.scrollX;
      return [Math.round(y) - y, Math.round(x) - x];
    });
    buttons.forEach((button, i) => {
      const [dy, dx] = shifts[i];
      if (Math.abs(dy) > 0.01) button.style.top = `${dy.toFixed(3)}px`;
      if (Math.abs(dx) > 0.01) button.style.left = `${dx.toFixed(3)}px`;
    });
  };

  let timer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(snap, 150);
  });
  window.addEventListener('load', snap);
  if (document.fonts) document.fonts.ready.then(snap);
  snap();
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
      // Скорость из data-play-rate (конверт сертификата — 1.1, решение
      // 12 декабря 2026); load() сбрасывает playbackRate, поэтому ставится
      // и defaultPlaybackRate.
      const rate = parseFloat(video.dataset.playRate) || 1;
      video.defaultPlaybackRate = rate;
      video.playbackRate = rate;
      const started = video.play();
      if (started) started.catch(() => showEnd(video));
    });
  }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20).concat(0.99) });
  videos.forEach((video) => {
    near.observe(video);
    full.observe(video);
  });
})();
