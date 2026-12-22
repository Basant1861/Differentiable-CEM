/* Compare the navigation trials reported in Table I. */
(() => {
  'use strict';

  const methods = [
    { name: 'Differentiable-CEM', className: 'ours' },
    { name: 'MonoMPC', className: 'monompc' }
  ];
  // Read Table I directly so the charts and the table use the same values.
  const table = document.querySelector('#benchmarks .results-table');
  const root = document.querySelector('[data-benchmark-explorer]');
  if (!table || !root) return;
  const groups = [...table.tBodies];
  const scenes = groups.map(group => group.querySelector('th').textContent);
  const values = column => groups.map(group => [...group.rows].map(row =>
    Number(row.querySelectorAll('td')[column].textContent)
  ));
  const metrics = [
    {
      id: 'collision', label: 'Collision rate', spokenUnit: 'percent',
      max: 100, ticks: ['0', '50', '100%'], values: values(1), groups: scenes,
      context: 'Percentage of runs with a collision, over 30 runs per method in each layout.',
      source: 'Table I',
      format: value => `${value}%`,
      difference: (a, b) => `${b - a} percentage points lower with ${methods[0].name}`
    },
    {
      id: 'speed', label: 'Average speed', spokenUnit: 'meters per second',
      max: 1, ticks: ['0', '0.5', '1.0 m/s'], values: values(2), groups: scenes,
      context: 'Mean linear speed across the same trials. Each run has equal weight.',
      source: 'Table I',
      format: value => `${value.toFixed(2)} m/s`,
      difference: (a, b) => `${(a - b).toFixed(2)} m/s faster with ${methods[0].name}`
    },
    {
      id: 'planning', label: 'Planning time', spokenUnit: 'milliseconds',
      max: 20, ticks: ['0', '10', '20 ms'], values: [[3.5, 16]],
      groups: ['RTX 3080 laptop GPU'],
      context: 'Planner time excludes the 20 ms spent estimating depth in parallel.',
      source: 'Supplement · Timing',
      format: value => `${value} ms`,
      difference: (a, b) => `${b - a} ms less per plan with ${methods[0].name}`
    }
  ];

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function dataRow(metric, group, value, method, id, difference) {
    const row = element('div', `benchmark-row benchmark-row--${method.className}`);
    row.tabIndex = 0;
    row.setAttribute('role', 'img');
    row.setAttribute('aria-label', `${method.name}, ${group}: ${metric.label.toLowerCase()}, ${value} ${metric.spokenUnit}.`);
    row.setAttribute('aria-describedby', `${id}-tooltip`);

    const label = element('span', 'benchmark-method', method.name);
    const track = element('span', 'benchmark-track');
    const fill = element('span', 'benchmark-fill');
    fill.style.width = `${value / metric.max * 100}%`;
    track.append(fill);
    const number = element('span', 'benchmark-value', metric.format(value));
    [label, track, number].forEach(node => node.setAttribute('aria-hidden', 'true'));

    const tooltip = element('span', 'benchmark-tooltip');
    tooltip.id = `${id}-tooltip`;
    tooltip.setAttribute('role', 'tooltip');
    tooltip.textContent = difference;
    row.append(label, track, number, tooltip);
    row.addEventListener('keydown', event => {
      if (event.key === 'Escape') row.classList.add('is-tooltip-dismissed');
    });
    row.addEventListener('pointerenter', () => row.classList.remove('is-tooltip-dismissed'));
    row.addEventListener('focus', () => row.classList.remove('is-tooltip-dismissed'));
    // Tapping a data point exposes the same details as hovering or focusing it.
    row.addEventListener('click', () => {
      row.classList.remove('is-tooltip-dismissed');
      row.focus({ preventScroll: true });
    });
    return row;
  }

  function metricPanel(metric, prefix) {
    const panel = element('section', `benchmark-panel benchmark-panel--${metric.id}`);
    panel.id = `${prefix}-${metric.id}-panel`;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', `${prefix}-${metric.id}-tab`);
    panel.tabIndex = 0;
    panel.hidden = metric !== metrics[0];

    const grid = element('div', 'benchmark-cards');
    metric.groups.forEach((group, index) => {
      const card = element('section', 'benchmark-card');
      const cardId = `${prefix}-${metric.id}-${index}`;
      const groupTitle = element('h3', 'benchmark-scene', group);
      groupTitle.id = `${cardId}-title`;
      card.setAttribute('aria-labelledby', groupTitle.id);
      card.append(groupTitle);
      const difference = metric.difference(...metric.values[index]);
      methods.forEach((method, methodIndex) => {
        card.append(dataRow(metric, group, metric.values[index][methodIndex], method, `${cardId}-${methodIndex}`, difference));
      });
      const axis = element('div', 'benchmark-axis');
      axis.setAttribute('aria-hidden', 'true');
      metric.ticks.forEach(tick => axis.append(element('span', '', tick)));
      card.append(axis);
      grid.append(card);
    });

    const footer = element('div', 'benchmark-footer');
    const source = element('a', 'benchmark-source', `${metric.source} ↗`);
    source.href = root.dataset.paperUrl;
    footer.append(element('p', 'benchmark-context', metric.context), source);
    panel.append(grid, footer);
    return panel;
  }

  const prefix = 'benchmark-1';
  const controls = element('div', 'tabs-bar benchmark-tabs');
  controls.setAttribute('role', 'tablist');
  controls.setAttribute('aria-label', 'Benchmark metric');
  const panels = metrics.map(metric => metricPanel(metric, prefix));
  metrics.forEach((metric, index) => {
    const tab = element('button', 'benchmark-tab', metric.label);
    tab.type = 'button';
    tab.id = `${prefix}-${metric.id}-tab`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panels[index].id);
    tab.setAttribute('aria-selected', String(index === 0));
    controls.append(tab);
  });

  // site.js gives these tabs the same keyboard controls as the video comparisons.
  root.replaceChildren(controls, ...panels);
  root.className = 'benchmark-explorer';
  root.setAttribute('role', 'region');
  root.setAttribute('aria-label', `${methods[0].name} and ${methods[1].name} results`);
  root.setAttribute('data-tabs', '');
})();
