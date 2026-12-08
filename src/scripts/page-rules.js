// page-rules.js — оглавление страницы правил (Figma: TocItem).
// Активный пункт — глава, которая сейчас на экране: последняя, чей верх
// поднялся до уровня липкого оглавления; у низа страницы — последняя глава.
// Клик прокручивает к главе; заголовок встаёт на уровень оглавления
// (scroll-margin-top главы в CSS).

(() => {
  const toc = document.querySelector('.toc');
  const links = [...document.querySelectorAll('[data-toc-link]')];
  const chapters = [...document.querySelectorAll('[data-chapter]')];
  if (!toc || !links.length || !chapters.length) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let current = -1;

  const setActive = (index) => {
    if (index === current) return;
    current = index;
    links.forEach((link, i) => {
      const active = i === index;
      link.classList.toggle('toc-item--active', active);
      if (active) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };

  const update = () => {
    const line = parseFloat(getComputedStyle(toc).top) || 0;
    const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    if (atBottom) return setActive(chapters.length - 1);
    let index = 0;
    chapters.forEach((chapter, i) => {
      if (chapter.getBoundingClientRect().top <= line + 1) index = i;
    });
    setActive(index);
  };

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      update();
    });
  };

  links.forEach((link, i) => {
    link.addEventListener('click', (event) => {
      const chapter = chapters[i];
      if (!chapter) return;
      event.preventDefault();
      chapter.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
      history.replaceState(null, '', `#${chapter.id}`);
    });
  });

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();
})();
