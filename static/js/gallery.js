'use strict';

// The HTML contains the entire library. Search and filters run locally.
(() => {
  const form = document.getElementById('gallery-filters');
  if (!form) return;
  const search = document.getElementById('gallery-search');
  const groupFilter = document.getElementById('gallery-group');
  const methodFilter = document.getElementById('gallery-method');
  const clear = document.getElementById('gallery-clear');
  const status = document.getElementById('gallery-result-count');
  const empty = document.getElementById('gallery-empty');
  const runs = [...document.querySelectorAll('.gallery-run')];
  const groups = [...document.querySelectorAll('[data-gallery-group]')];
  const menu = document.querySelector('.gallery-jumps');
  const groupLinks = [...menu.querySelectorAll('[data-group-link]')];
  const normalize = value => value.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const searchable = new Map(runs.map(run => [run, normalize(run.dataset.search)]));
  const plural = (count, singular) => count + ' ' + singular + (count === 1 ? '' : 's');

  function update() {
    const terms = search.value.trim().split(/\s+/).map(normalize).filter(Boolean);
    let visibleRuns = 0;
    let visibleViews = 0;
    const counts = new Map();
    runs.forEach(run => {
      const matches = (!groupFilter.value || run.dataset.group === groupFilter.value)
        && (!methodFilter.value || run.dataset.method === methodFilter.value)
        && terms.every(term => searchable.get(run).includes(term));
      run.hidden = !matches;
      if (matches) {
        visibleRuns += 1;
        visibleViews += Number(run.dataset.viewCount);
        counts.set(run.dataset.group, (counts.get(run.dataset.group) || 0) + 1);
      } else {
        run.querySelectorAll('video').forEach(video => {
          if (!video.paused) video.pause();
        });
      }
    });
    groups.forEach(group => {
      const count = counts.get(group.dataset.galleryGroup) || 0;
      group.hidden = count === 0;
      group.querySelector('.gallery-group-count').textContent = plural(count, 'run');
    });
    groupLinks.forEach(link => { link.hidden = !counts.has(link.dataset.groupLink); });
    menu.open = false;
    menu.hidden = counts.size < 2;
    empty.hidden = visibleRuns > 0;
    clear.disabled = !search.value && !groupFilter.value && !methodFilter.value;
    status.textContent = plural(visibleRuns, 'run') + ' · ' + plural(visibleViews, 'video');
  }

  function applyFilters() {
    update();
    if (location.protocol === 'file:') return;
    const url = new URL(location.href);
    url.hash = '';
    for (const [name, value] of new FormData(form)) {
      if (value) url.searchParams.set(name, value);
      else url.searchParams.delete(name);
    }
    history.replaceState(null, '', url);
  }

  function readFilters() {
    const params = new URLSearchParams(location.search);
    for (const input of [search, groupFilter, methodFilter]) {
      input.value = params.get(input.name) || '';
      if (input.selectedIndex === -1) input.selectedIndex = 0;
    }
    update();
  }

  form.hidden = false;
  form.addEventListener('submit', event => event.preventDefault());
  search.addEventListener('input', applyFilters);
  groupFilter.addEventListener('change', applyFilters);
  methodFilter.addEventListener('change', applyFilters);
  clear.addEventListener('click', () => {
    form.reset();
    applyFilters();
    search.focus();
  });
  menu.addEventListener('click', event => {
    if (event.target.closest('a')) menu.open = false;
  });
  document.addEventListener('click', event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener('keydown', event => {
    if (menu.open && event.key === 'Escape') {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
  window.addEventListener('popstate', readFilters);
  readFilters();
})();
