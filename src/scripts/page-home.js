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
