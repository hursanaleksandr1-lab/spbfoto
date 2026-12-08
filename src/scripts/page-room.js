/* page-room.js — страница зала. */

/* Аккордеон оборудования в блоке Prices (Figma: AccordionRow). При загрузке
   все строки свёрнуты; нажатие на свёрнутую раскрывает её и сворачивает
   раскрытую, нажатие на раскрытую (крестик) её закрывает (решение 8 декабря
   2026, отменяет «раскрыта всегда одна строка»). */
document.querySelectorAll('[data-accordion]').forEach((accordion) => {
  const rows = [...accordion.querySelectorAll('.accordion-row')];

  const setExpanded = (row, expanded) => {
    row.classList.toggle('accordion-row--expanded', expanded);
    row.querySelector('.accordion-row__head').setAttribute('aria-expanded', String(expanded));
    row.querySelector('.accordion-row__panel').inert = !expanded;
  };

  rows.forEach((row) => {
    row.querySelector('.accordion-row__head').addEventListener('click', () => {
      const expand = !row.classList.contains('accordion-row--expanded');
      rows.forEach((other) => setExpanded(other, expand && other === row));
    });
  });
});
