/* global document, window, fetch, localStorage */

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = String(text);
  return el;
}

function initResearchTools() {
  const toggleBtn = document.getElementById('toggleResearchTools');
  const drawer = document.getElementById('researchToolsDrawer');
  if (!toggleBtn || !drawer) return;

  const STORAGE_KEY = 'lineageexpression.checklists.v1';
  const CONFLICTS = [
    { name: 'Revolutionary War', start: 1775, end: 1783 },
    { name: 'War of 1812', start: 1812, end: 1815 },
    { name: 'Mexican-American War', start: 1846, end: 1848 },
    { name: 'U.S. Civil War', start: 1861, end: 1865 },
    { name: 'Spanish-American War', start: 1898, end: 1898 },
    { name: 'World War I', start: 1917, end: 1918 },
    { name: 'World War II', start: 1941, end: 1945 },
  ];

  const state = {
    open: false,
    loaded: false,
    tab: 'resources',
    query: '',
    region: 'All',
    category: 'All',
    selectedRegion: '',
    birthYear: '',
    resources: [],
    regions: {},
    checklists: {},
    checked: {},
  };

  try {
    state.checked = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {};
  } catch (err) {
    state.checked = {};
  }

  function saveChecked() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.checked));
    } catch (err) {
      // Ignore storage quota or disabled localStorage errors.
    }
  }

  function loadData() {
    if (state.loaded) return Promise.resolve();
    return Promise.all([
      fetch('data/genealogyResources.json').then((r) => r.json()),
      fetch('data/regions.json').then((r) => r.json()),
      fetch('data/checklists.json').then((r) => r.json()),
    ]).then(([resources, regions, checklists]) => {
      state.resources = Array.isArray(resources) ? resources : [];
      state.regions = regions || {};
      state.checklists = checklists || {};
      const regionNames = Object.keys(state.regions);
      if (!state.selectedRegion && regionNames.length > 0) {
        [state.selectedRegion] = regionNames;
      }
      state.loaded = true;
      render();
    }).catch((err) => {
      drawer.textContent = `Could not load research tools data: ${err.message}`;
    });
  }

  function toggleDrawer(force) {
    state.open = typeof force === 'boolean' ? force : !state.open;
    drawer.classList.toggle('is-open', state.open);
    drawer.setAttribute('aria-hidden', state.open ? 'false' : 'true');
    if (state.open) {
      if (!state.loaded) {
        drawer.textContent = 'Loading research tools...';
        loadData();
      } else {
        render();
      }
    }
  }

  function renderResourcesTab(container) {
    const controls = createEl('div', 'rt-controls');
    const searchInput = createEl('input', 'form-control input-sm rt-input');
    searchInput.type = 'search';
    searchInput.placeholder = 'Search free resources (e.g., census, parish, probate)...';
    searchInput.value = state.query;
    searchInput.addEventListener('input', (e) => {
      state.query = e.target.value;
      renderBodyOnly();
    });

    const regionSelect = createEl('select', 'form-control input-sm rt-select');
    const regions = ['All', ...new Set(state.resources.map((r) => r.region).filter(Boolean))];
    regions.forEach((reg) => {
      const opt = createEl('option', null, reg);
      opt.value = reg;
      if (reg === state.region) opt.selected = true;
      regionSelect.appendChild(opt);
    });
    regionSelect.addEventListener('change', (e) => {
      state.region = e.target.value;
      renderBodyOnly();
    });

    const catSelect = createEl('select', 'form-control input-sm rt-select');
    const cats = ['All', ...new Set(state.resources.map((r) => r.category).filter(Boolean))];
    cats.forEach((cat) => {
      const opt = createEl('option', null, cat);
      opt.value = cat;
      if (cat === state.category) opt.selected = true;
      catSelect.appendChild(opt);
    });
    catSelect.addEventListener('change', (e) => {
      state.category = e.target.value;
      renderBodyOnly();
    });

    controls.appendChild(searchInput);
    controls.appendChild(regionSelect);
    controls.appendChild(catSelect);
    container.appendChild(controls);

    const listWrap = createEl('div', 'rt-list');
    listWrap.id = 'rtResourceList';
    container.appendChild(listWrap);
    populateResourceList(listWrap);
  }

  function populateResourceList(listWrap) {
    listWrap.innerHTML = '';
    const q = state.query.trim().toLowerCase();
    const filtered = state.resources.filter((item) => {
      if (state.region !== 'All' && item.region !== state.region) return false;
      if (state.category !== 'All' && item.category !== state.category) return false;
      if (!q) return true;
      const hay = `${item.name || ''} ${item.region || ''} ${item.category || ''} ${item.notes || ''}`.toLowerCase();
      return hay.includes(q);
    });
    listWrap.appendChild(createEl('p', 'rt-count', `Showing ${filtered.length} of ${state.resources.length} resources`));
    filtered.slice(0, 60).forEach((item) => {
      const card = createEl('div', 'rt-card');
      const titleRow = createEl('div', 'rt-card-title');
      if (item.url && /^https?:\/\//i.test(item.url)) {
        const link = createEl('a', null, item.name || item.url);
        link.href = item.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        titleRow.appendChild(link);
      } else {
        titleRow.appendChild(createEl('strong', null, item.name || 'Resource'));
      }
      card.appendChild(titleRow);
      card.appendChild(createEl(
        'div',
        'rt-card-meta',
        `${item.region || ''} · ${item.level || ''} · ${item.category || ''} · ${item.access_type || ''}`,
      ));
      if (item.notes) {
        card.appendChild(createEl('div', 'rt-card-notes', item.notes));
      }
      listWrap.appendChild(card);
    });
    if (filtered.length > 60) {
      listWrap.appendChild(createEl('p', 'rt-count', 'Narrow your filter to see remaining entries.'));
    }
  }

  function renderBodyOnly() {
    const listWrap = document.getElementById('rtResourceList');
    if (listWrap) populateResourceList(listWrap);
  }

  function renderRegionsTab(container) {
    const names = Object.keys(state.regions);
    const select = createEl('select', 'form-control input-sm rt-select');
    names.forEach((name) => {
      const opt = createEl('option', null, name);
      opt.value = name;
      if (name === state.selectedRegion) opt.selected = true;
      select.appendChild(opt);
    });
    select.addEventListener('change', (e) => {
      state.selectedRegion = e.target.value;
      render();
    });
    container.appendChild(select);

    const levels = state.regions[state.selectedRegion] || [];
    const list = createEl('ol', 'rt-region-list');
    levels.forEach((level) => {
      list.appendChild(createEl('li', null, level));
    });
    container.appendChild(list);

    const example = createEl('div', 'rt-card');
    example.appendChild(createEl('strong', null, 'Worked Irish Example (Fictional Case): Patrick & Mary Brennan'));
    example.appendChild(createEl(
      'div',
      'rt-card-notes',
      'Map civil jurisdictions (Province -> County -> PLU/SRD -> Civil Parish -> Townland) separately from Catholic or Church of Ireland parish boundaries.',
    ));
    container.appendChild(example);
  }

  function renderChecklistsTab(container) {
    const calcBox = createEl('div', 'rt-card');
    calcBox.appendChild(createEl('strong', null, 'U.S. Military Age Window Calculator (Ages 16 to 50)'));
    const inputRow = createEl('div', 'rt-controls');
    const yearInput = createEl('input', 'form-control input-sm rt-input');
    yearInput.type = 'number';
    yearInput.placeholder = 'Birth year (e.g., 1842)';
    yearInput.value = state.birthYear;
    const calcOut = createEl('div', 'rt-card-notes');

    function updateCalc(rawYear) {
      const y = parseInt(rawYear, 10);
      if (Number.isNaN(y) || y < 1650 || y > 2020) {
        calcOut.textContent = 'Enter a 4-digit birth year to see plausible U.S. conflict windows (lead only).';
        return;
      }
      const matches = CONFLICTS.filter((c) => y <= c.end - 16 && y >= c.start - 50)
        .map((c) => `${c.name} (${c.start}-${c.end})`);
      calcOut.textContent = matches.length > 0
        ? `Plausible age windows: ${matches.join('; ')}`
        : 'No standard 16-50 conflict overlap found for this birth year.';
    }

    yearInput.addEventListener('input', (e) => {
      state.birthYear = e.target.value;
      updateCalc(state.birthYear);
    });
    updateCalc(state.birthYear);
    inputRow.appendChild(yearInput);
    calcBox.appendChild(inputRow);
    calcBox.appendChild(calcOut);
    container.appendChild(calcBox);

    Object.entries(state.checklists).forEach(([section, items]) => {
      const card = createEl('div', 'rt-card');
      card.appendChild(createEl('strong', null, section));
      (items || []).forEach((item, idx) => {
        const key = `${section}::${idx}`;
        const label = createEl('label', 'rt-check-item');
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = Boolean(state.checked[key]);
        box.addEventListener('change', () => {
          state.checked[key] = box.checked;
          saveChecked();
        });
        label.appendChild(box);
        label.appendChild(createEl('span', null, ` ${item}`));
        card.appendChild(label);
      });
      container.appendChild(card);
    });
  }

  function render() {
    drawer.innerHTML = '';
    const header = createEl('div', 'rt-header');
    header.appendChild(createEl('h3', 'rt-title', 'Genealogy Research Tools'));
    const closeBtn = createEl('button', 'btn btn-xs btn-default', 'Close');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', () => toggleDrawer(false));
    header.appendChild(closeBtn);
    drawer.appendChild(header);

    const tabs = createEl('div', 'rt-tabs');
    [
      ['resources', 'Resources'],
      ['regions', '6 Regions'],
      ['checklists', 'Checklists'],
    ].forEach(([id, label]) => {
      const btn = createEl('button', `btn btn-xs ${state.tab === id ? 'btn-primary' : 'btn-default'}`, label);
      btn.type = 'button';
      btn.addEventListener('click', () => {
        state.tab = id;
        render();
      });
      tabs.appendChild(btn);
    });
    drawer.appendChild(tabs);

    const body = createEl('div', 'rt-body');
    if (state.tab === 'resources') renderResourcesTab(body);
    else if (state.tab === 'regions') renderRegionsTab(body);
    else renderChecklistsTab(body);
    drawer.appendChild(body);
  }

  toggleBtn.addEventListener('click', () => toggleDrawer());
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initResearchTools);
  } else {
    initResearchTools();
  }
}
