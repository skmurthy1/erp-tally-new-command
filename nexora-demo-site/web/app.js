/* Nexora Books — static product walkthrough.
   Renders the frozen figures in demo-data.js and runs the product's keyboard shell over
   them. There is deliberately no write path in this file: the ribbon says so, and the
   legend lists only the keys that actually work here. */
(function () {
  'use strict';

  var D = window.NEXORA_DEMO;
  var main = document.getElementById('main');
  if (!D) {
    main.innerHTML = '<div class="error-box">demo-data.js did not load — the walkthrough has no figures to render.</div>';
    return;
  }

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var FIRMS = Object.keys(D.firms);
  var GRID_PERIODS = Object.keys(D.grids).sort();
  var BOOKS_STATUS = { current: 'Current', behind: 'Behind', stale: 'Stale', locked: 'Locked', never: 'No entries' };
  var DOC_TITLE = {
    sales: 'Tax Invoice',
    purchase: 'Purchase Invoice',
    credit_note: 'Credit Note',
    debit_note: 'Debit Note',
    receipt: 'Receipt',
    payment: 'Payment',
    contra: 'Contra',
    journal: 'Journal',
  };
  var TYPE_BADGE = {
    sales: 'accent',
    purchase: '',
    credit_note: 'warn',
    receipt: 'ok',
    payment: 'warn',
    contra: '',
    journal: '',
  };

  // ---------------------------------------------------------------- formatting
  function nf(value, dp) {
    dp = dp == null ? 2 : dp;
    return new Intl.NumberFormat('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp }).format(
      Number.isFinite(value) ? value : 0,
    );
  }
  function inr(value) {
    return '₹' + nf(value, 2);
  }
  function inr0(value) {
    return '₹' + nf(value, 0);
  }
  function pct(value) {
    return Number.isFinite(value) ? nf(value, 2) + '%' : '—';
  }
  function dt(iso) {
    if (!iso) return '—';
    var p = String(iso).slice(0, 10).split('-');
    if (p.length !== 3) return String(iso);
    return p[2] + ' ' + (MONTHS[Number(p[1]) - 1] || p[1]) + ' ' + p[0];
  }
  function dtm(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return dt(iso);
    var hh = ('0' + d.getHours()).slice(-2);
    var mm = ('0' + d.getMinutes()).slice(-2);
    return dt(iso.slice(0, 10)) + ' · ' + hh + ':' + mm;
  }
  function monthLabel(period) {
    var p = period.split('-');
    return (MONTHS[Number(p[1]) - 1] || p[1]) + ' ' + p[0];
  }
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ---------------------------------------------------------------- state
  function busiestPeriod() {
    var best = GRID_PERIODS[GRID_PERIODS.length - 1];
    var top = -1;
    GRID_PERIODS.forEach(function (p) {
      var t = D.grids[p].totals;
      if (t.salesInPeriod > top) {
        top = t.salesInPeriod;
        best = p;
      }
    });
    return best;
  }
  function returnPeriodsFor(code) {
    return Object.keys(D.firms[code].returns).sort();
  }

  var state = {
    view: 'grid',
    firm: FIRMS[0],
    doc: null,
    gridPeriod: busiestPeriod(),
    returnPeriod: returnPeriodsFor(FIRMS[0]).slice(-1)[0],
    tab: 'tb',
    q: '',
    pinnedOnly: false,
    books: '',
    filing: '',
    sort: 'name',
    dir: 'asc',
    pinned: {},
    overlay: null,
    legendTab: 'shell',
    pq: '',
    pi: 0,
    focus: null,
  };
  // The shortlist comes from the export, so a star means the CA really pinned that firm.
  D.grids[state.gridPeriod].rows.forEach(function (row) {
    if (row.pinned) state.pinned[row.code] = true;
  });

  var SORTS = {
    name: function (r) { return r.name.toLowerCase(); },
    booksStatus: function (r) { return ['locked', 'never', 'current', 'behind', 'stale'].indexOf(r.booksStatus); },
    lastEntryDate: function (r) { return r.lastEntryDate || ''; },
    vouchersInPeriod: function (r) { return r.vouchersInPeriod; },
    salesInPeriod: function (r) { return r.salesInPeriod; },
    receivables: function (r) { return r.receivables; },
    taxPayable: function (r) { return r.taxPayable; },
    gstr1: function (r) { return r.gstr1.status; },
    gstr3b: function (r) { return r.gstr3b.status; },
    gstin: function (r) { return r.gstin || ''; },
    users: function (r) { return r.userCount; },
    lastLoginAt: function (r) { return r.lastLoginAt || ''; },
  };

  function firm() {
    return D.firms[state.firm];
  }
  function headLabels() {
    var f = firm();
    var bundle = f.returns[state.returnPeriod] || f.returns[returnPeriodsFor(state.firm).slice(-1)[0]];
    if (bundle && bundle.headLabels) return bundle.headLabels;
    return { a: 'CGST', b: f.profile.isUtgst ? 'UTGST' : 'SGST' };
  }

  // ---------------------------------------------------------------- keyboard shell
  var BINDINGS = [
    {
      id: 'go-to',
      keys: ['/', 'Ctrl+K', 'Alt+G'],
      label: 'Go To — the command palette',
      group: 'Shell',
      run: function () { openOverlay('palette'); },
      note: 'Tally’s Go To. Ctrl+K and / are the web-native aliases; typing filters the list.',
    },
    {
      id: 'switch-to',
      keys: ['Ctrl+G'],
      label: 'Switch To — company and period',
      group: 'Context',
      run: function () { openOverlay('switch'); },
      note: 'Changes context, never the screen you are reading.',
    },
    {
      id: 'company',
      keys: ['F3'],
      label: 'Select company',
      group: 'Context',
      run: function () { openOverlay('company'); },
    },
    {
      id: 'period',
      keys: ['Alt+F2'],
      label: 'Change period',
      group: 'Context',
      run: function () { openOverlay('period'); },
      note: 'On the grid it moves the month the practice grid is scoped to; inside a company it moves the return working.',
    },
    { id: 'escape', keys: ['Esc'], label: 'Close the overlay, then leave the screen', group: 'Context', run: climb },
    {
      id: 'legend',
      keys: ['Shift+F1', '?'],
      label: 'Shortcut legend',
      group: 'Shell',
      run: function () { openOverlay('legend'); },
      note: 'F1 alone is left to the browser, so the legend answers to Shift+F1 and ? as well.',
    },
  ];

  // Keys the live app binds that this read-only copy must not pretend to.
  var ENTRY_KEYS = [
    { keys: ['F8'], label: 'Sales voucher' },
    { keys: ['F9'], label: 'Purchase voucher' },
    { keys: ['F6'], label: 'Receipt voucher' },
    { keys: ['F5'], label: 'Payment voucher' },
    { keys: ['F4'], label: 'Contra voucher' },
    { keys: ['F7'], label: 'Journal voucher' },
    { keys: ['Ctrl+F8'], label: 'Credit note' },
    { keys: ['Ctrl+F9'], label: 'Debit note' },
    { keys: ['Alt+F7'], label: 'Stock journal' },
    { keys: ['Alt+F8'], label: 'Quotation' },
    { keys: ['Alt+F9'], label: 'Delivery challan' },
  ];

  function comboOf(e) {
    var key = e.key;
    if (key === 'Escape') key = 'Esc';
    if (key === '/' && e.shiftKey) key = '?';
    if ((e.ctrlKey || e.altKey) && e.code) {
      var letter = /^Key([A-Z])$/.exec(e.code);
      var digit = /^Digit([0-9])$/.exec(e.code);
      if (letter) key = letter[1].toUpperCase();
      else if (digit) key = digit[1];
    }
    var parts = [];
    if (e.ctrlKey) parts.push('Ctrl');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey && /^F\d+$/.test(key)) parts.push('Shift');
    parts.push(key.length === 1 && parts.length ? key.toUpperCase() : key);
    return parts.join('+');
  }

  document.addEventListener('keydown', function (e) {
    var t = e.target;
    var tag = t && t.tagName;
    var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable);

    if (e.key === 'Escape') {
      e.preventDefault();
      if (state.overlay) closeOverlay();
      else climb();
      return;
    }
    // Every other combination is suppressed while a field has focus — typing "/" in a
    // search box must not open the palette over the top of it.
    if (typing) return;
    if (state.overlay === 'palette' || state.overlay === 'switch') return;

    var combo = comboOf(e);
    for (var i = 0; i < BINDINGS.length; i += 1) {
      if (BINDINGS[i].keys.indexOf(combo) >= 0) {
        e.preventDefault();
        BINDINGS[i].run();
        return;
      }
    }
  });

  function go(view) {
    state.view = view;
    state.overlay = null;
    state.doc = view === 'doc' ? state.doc : null;
    render();
    if (state.focus) refocus();
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
  function openFirm(code) {
    state.firm = code;
    state.returnPeriod = returnPeriodsFor(code).slice(-1)[0];
    state.doc = null;
    go('firm');
  }
  function openDoc(type, number) {
    state.doc = type + '|' + number;
    state.view = 'doc';
    state.overlay = null;
    render();
    window.scrollTo(0, 0);
  }
  // The ladder: overlay closes first, then one screen up, then the gateway. Never a logout.
  function climb() {
    if (state.view === 'doc') {
      state.doc = null;
      go('firm');
      return;
    }
    if (state.view === 'grid') return;
    go('grid');
  }

  // ---------------------------------------------------------------- overlays
  function openOverlay(kind) {
    state.overlay = kind;
    if (kind === 'palette') {
      state.pq = '';
      state.pi = 0;
    }
    render();
    var el = document.getElementById(state.overlay === 'legend' ? 'legendbody' : 'overlaysearch');
    if (el) el.focus();
  }
  function closeOverlay() {
    state.overlay = null;
    render();
  }

  function paletteEntries() {
    var out = [];
    out.push({ group: 'Practice', label: 'Company grid — the practice console', keys: '/', run: function () { go('grid'); } });
    out.push({ group: 'Practice', label: 'Audit trail — hash-changed event log', run: function () { go('audit'); } });
    out.push({ group: 'Practice', label: 'About this walkthrough', run: function () { go('about'); } });
    FIRMS.forEach(function (code) {
      var f = D.firms[code];
      out.push({ group: 'Companies', label: f.profile.name + ' — dashboard', run: function () { openFirm(code); } });
    });
    var f = firm();
    out.push({ group: 'This company', label: 'Reports — trial balance, P&L, balance sheet', run: function () { go('reports'); } });
    out.push({ group: 'This company', label: 'GST returns — GSTR-1, 3B, HSN, calendar', run: function () { go('returns'); } });
    f.documents.forEach(function (d) {
      out.push({
        group: 'Documents · ' + f.profile.name,
        label: (DOC_TITLE[d.type] || d.type) + ' ' + d.number + ' · ' + dt(d.date),
        hint: d.partyName || d.lines[0] && d.lines[0].description || '',
        run: function () { openDoc(d.type, d.number); },
      });
    });
    return out;
  }

  function paletteMatches() {
    var needle = state.pq.trim().toLowerCase();
    return paletteEntries().filter(function (entry) {
      if (!needle) return true;
      return (entry.label + ' ' + entry.group + ' ' + (entry.hint || '')).toLowerCase().indexOf(needle) >= 0;
    });
  }

  function renderPalette() {
    var matches = paletteMatches();
    if (state.pi >= matches.length) state.pi = Math.max(0, matches.length - 1);
    var groups = {};
    matches.forEach(function (entry, i) {
      (groups[entry.group] = groups[entry.group] || []).push({ entry: entry, index: i });
    });
    var body = Object.keys(groups)
      .map(function (group) {
        return (
          '<div class="key-group-head">' + esc(group) + '</div>' +
          groups[group]
            .map(function (row) {
              return (
                '<button type="button" class="key-row' + (row.index === state.pi ? ' active' : '') + '" data-pi="' +
                row.index +
                '"><span>' +
                esc(row.entry.label) +
                (row.entry.hint ? ' <span class="small muted">· ' + esc(row.entry.hint) + '</span>' : '') +
                '</span></button>'
              );
            })
            .join('')
        );
      })
      .join('');
    return (
      '<div class="key-scrim" data-overlayclose="1"></div>' +
      '<div class="key-modal" role="dialog" aria-modal="true" aria-label="Go To">' +
      '<input id="overlaysearch" class="key-search" type="text" placeholder="Go to a screen, a company or a document…" value="' +
      esc(state.pq) +
      '" data-change="pq" autocomplete="off" />' +
      '<div class="key-list">' +
      (matches.length ? body : '<div class="key-empty">Nothing matches “' + esc(state.pq) + '”.</div>') +
      '</div>' +
      '<div class="key-modal-foot"><span>↑ ↓ to move · Enter to open · Esc to close</span><span>' +
      matches.length +
      ' of ' +
      paletteEntries().length +
      ' entries</span></div>' +
      '</div>'
    );
  }

  function renderSwitch() {
    var f = firm();
    var gridSel =
      '<div class="key-group-head">Grid period (practice grid)</div><div class="key-quick">' +
      GRID_PERIODS.map(
        function (p) {
          return (
            '<button type="button" class="chip' +
            (p === state.gridPeriod ? ' active' : '') +
            '" data-set="gridPeriod" data-value="' +
            p +
            '">' +
            monthLabel(p) +
            '</button>'
          );
        },
      ).join('') +
      '</div>';
    var firmSel =
      '<div class="key-group-head">Company</div><div class="key-quick">' +
      FIRMS.map(
        function (code) {
          return (
            '<button type="button" class="chip' +
            (code === state.firm ? ' active' : '') +
            '" data-set="firm" data-value="' +
            code +
            '">' +
            esc(D.firms[code].profile.name) +
            '</button>'
          );
        },
      ).join('') +
      '</div>';
    var retSel = returnPeriodsFor(state.firm).length
      ? '<div class="key-group-head">Return working — ' + esc(f.profile.name) + '</div><div class="key-quick">' +
        returnPeriodsFor(state.firm)
          .map(function (p) {
            return (
              '<button type="button" class="chip' +
              (p === state.returnPeriod ? ' active' : '') +
              '" data-set="returnPeriod" data-value="' +
              p +
              '">' +
              monthLabel(p) +
              '</button>'
            );
          })
          .join('') +
        '</div>'
      : '<div class="key-empty">No saved sales or credit notes for this company in the sample books.</div>';

    return (
      '<div class="key-scrim" data-overlayclose="1"></div>' +
      '<div class="key-modal" role="dialog" aria-modal="true" aria-label="Switch To">' +
      '<div class="key-body" style="padding-top:14px">' +
      '<h2 style="margin-top:0">Switch To</h2>' +
      '<p class="small muted">Context changes here move the figures you are looking at. They never reload the screen you are on.</p>' +
      firmSel +
      retSel +
      gridSel +
      '</div>' +
      '<div class="key-modal-foot"><span>Esc to close</span><span>Ctrl+G</span></div>' +
      '</div>'
    );
  }

  function renderPick(title, blurb, items, activeValue, setter) {
    return (
      '<div class="key-scrim" data-overlayclose="1"></div>' +
      '<div class="key-modal" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<div class="key-body" style="padding-top:14px"><h2 style="margin-top:0">' + esc(title) + '</h2>' +
      '<p class="small muted">' + esc(blurb) + '</p>' +
      '<div class="key-list">' +
      items
        .map(function (item) {
          return (
            '<button type="button" class="key-row' +
            (item.value === activeValue ? ' active' : '') +
            '" data-set="' + setter + '" data-value="' + esc(item.value) + '"><span>' + esc(item.label) + '</span>' +
            (item.hint ? '<span class="small muted">' + esc(item.hint) + '</span>' : '') +
            '</button>'
          );
        })
        .join('') +
      '</div></div>' +
      '<div class="key-modal-foot"><span>Esc to close</span></div></div>'
    );
  }

  function renderCompanyPick() {
    return renderPick(
      'Select company',
      'CA-side users switch companies without leaving the screen; a client login only ever sees its own books.',
      FIRMS.map(function (code) {
        var p = D.firms[code].profile;
        return { value: code, label: p.name, hint: p.gstin || p.code };
      }),
      state.firm,
      'overlay-firm',
    );
  }

  function renderPeriodPick() {
    // Standing in a company, the period that changes what you are reading is the return
    // working; the grid period only matters on the grid itself.
    var onGrid = state.view === 'grid';
    var hasReturns = returnPeriodsFor(state.firm).length > 0;
    var useReturns = !onGrid && hasReturns;
    var periods = useReturns ? returnPeriodsFor(state.firm) : GRID_PERIODS;
    return renderPick(
      'Change period',
      useReturns
        ? 'Rebuilds the GSTR-1, 3B and HSN working for ' + esc(firm().profile.name) + ' from the same posted vouchers.'
        : 'The practice grid scopes vouchers, sales and receivables to the chosen return month.',
      periods.map(function (p) { return { value: p, label: monthLabel(p), hint: p }; }),
      useReturns ? state.returnPeriod : state.gridPeriod,
      useReturns ? 'returnPeriod' : 'gridPeriod',
    );
  }

  function renderLegend() {
    var tabs = [
      ['shell', 'Keys that work here'],
      ['entry', 'Entry keys (not bound)'],
      ['tiers', 'How the registry is built'],
    ];
    var body;
    if (state.legendTab === 'entry') {
      body =
        '<p class="small muted">The live app opens a voucher form on these keys. This walkthrough is a read-only copy of ' +
        'the books, so the keys are listed rather than wired — a legend that claimed a working key would be a lie.</p>' +
        '<div class="key-list">' +
        ENTRY_KEYS.map(function (b) {
          return (
            '<div class="key-row" style="cursor:default"><span>' + esc(b.label) + '</span><span class="key-row-keys">' +
            b.keys.map(function (k) { return '<kbd>' + esc(k) + '</kbd>'; }).join('') +
            '</span></div>'
          );
        }).join('') +
        '</div>';
    } else if (state.legendTab === 'tiers') {
      body =
        '<div class="key-body">' +
        '<h3>One registry, three consumers</h3>' +
        '<p>Every binding lives in a single table that the dispatcher, this legend and the Go To palette all read. ' +
        'A key that is not in the table cannot work, and a screen that is not in the table cannot be reached by key — ' +
        'so the legend cannot drift from the behaviour.</p>' +
        '<h3>Tiers</h3>' +
        '<p><strong>A</strong> — ours unconditionally. <strong>B</strong> — ours with a caveat: <kbd>F5</kbd> is the payment ' +
        'voucher and the browser reload, so the palette and the New voucher screen stay as the reliable route. ' +
        '<strong>C</strong> — never bound, because the browser or the operating system owns them: ' +
        '<kbd>Ctrl+Shift+I</kbd>, <kbd>Alt+Tab</kbd>, <kbd>Ctrl+Tab</kbd>, the Command key, <kbd>Alt+F4</kbd>.</p>' +
        '<h3>The Escape ladder</h3>' +
        '<p>First press closes the innermost overlay, the next leaves the screen, the next lands on the gateway. ' +
        'Nothing logs you out — a reason on a voucher or half a form should survive a mistaken Escape.</p>' +
        '<h3>Resolution order</h3>' +
        '<p>A focused component may take the key first, then the screen-scoped bindings, then the global table. ' +
        'Typing in a field suppresses everything except Escape.</p>' +
        '</div>';
    } else {
      body =
        '<div class="key-list">' +
        BINDINGS.map(function (b) {
          return (
            '<button type="button" class="key-row" data-run="' + b.id + '"><span>' + esc(b.label) +
            (b.note ? '<br><span class="small muted">' + esc(b.note) + '</span>' : '') +
            '</span><span class="key-row-keys">' +
            b.keys.map(function (k) { return '<kbd>' + esc(k) + '</kbd>'; }).join('') +
            '</span></button>'
          );
        }).join('') +
        '</div>' +
        '<p class="small muted" style="padding:0 14px">The live app adds role-filtered navigation (masters, voucher ' +
        'register, cash and bank books, import, restore, users) — those screens exist behind a login, not in this copy.</p>';
    }

    return (
      '<div class="key-scrim" data-overlayclose="1"></div>' +
      '<div class="key-modal legend" role="dialog" aria-modal="true" aria-label="Shortcut legend">' +
      '<div class="key-tabs">' +
      tabs.map(function (t) {
        return (
          '<button type="button" class="key-tab' +
          (state.legendTab === t[0] ? ' active' : '') +
          '" data-legendtab="' + t[0] + '">' + esc(t[1]) + '</button>'
        );
      }).join('') +
      '</div>' +
      '<div class="key-list" id="legendbody">' + body + '</div>' +
      '<div class="key-modal-foot"><span>Esc to close</span><span>Shift+F1 · ?</span></div>' +
      '</div>'
    );
  }

  function renderOverlay() {
    if (state.overlay === 'palette') return renderPalette();
    if (state.overlay === 'legend') return renderLegend();
    if (state.overlay === 'switch') return renderSwitch();
    if (state.overlay === 'company') return renderCompanyPick();
    if (state.overlay === 'period') return renderPeriodPick();
    return '';
  }

  // ---------------------------------------------------------------- view: practice grid
  function gridRows() {
    var rows = D.grids[state.gridPeriod].rows.slice();
    var needle = state.q.trim().toLowerCase();
    rows = rows.filter(function (r) {
      if (state.pinnedOnly && !state.pinned[r.code]) return false;
      if (state.books && r.booksStatus !== state.books) return false;
      if (state.filing === 'filed' && r.gstr1.status !== 'filed' && r.gstr3b.status !== 'filed') return false;
      if (state.filing === 'open' && (r.gstr1.status === 'filed' || r.gstr3b.status === 'filed')) return false;
      if (state.filing === 'overdue' && r.gstr1.status !== 'overdue' && r.gstr3b.status !== 'overdue') return false;
      if (
        needle &&
        (r.name + ' ' + r.code + ' ' + (r.gstin || '') + ' ' + (r.ownerName || '') + ' ' + r.stateCode)
          .toLowerCase()
          .indexOf(needle) < 0
      ) {
        return false;
      }
      return true;
    });
    var pick = SORTS[state.sort];
    rows.sort(function (a, b) {
      var ap = !!state.pinned[a.code];
      var bp = !!state.pinned[b.code];
      if (ap !== bp) return ap ? -1 : 1;
      var left = pick(a);
      var right = pick(b);
      var order = typeof left === 'number' && typeof right === 'number' ? left - right : String(left).localeCompare(String(right));
      return state.dir === 'asc' ? order : -order;
    });
    return rows;
  }

  function th(key, label, cls) {
    var isCurrent = state.sort === key;
    return (
      '<th class="sortable' + (cls ? ' ' + cls : '') + '"><button type="button" class="linklike" data-sort="' + key + '">' +
      esc(label) + (isCurrent ? '<span class="dir">' + (state.dir === 'asc' ? ' ▲' : ' ▼') + '</span>' : '') +
      '</button></th>'
    );
  }

  function returnCell(cell, form) {
    var cls = cell.status === 'filed' ? 'ok' : cell.status === 'overdue' ? 'danger' : cell.status === 'reopened' ? 'warn' : '';
    return (
      '<td class="nowrap" title="' + form + ' due ' + dt(cell.due) + (cell.arn ? ' · ARN ' + esc(cell.arn) : '') + '">' +
      '<span class="badge' + (cls ? ' ' + cls : '') + '">' + esc(cell.label) + '</span>' +
      (cell.arn ? '<div class="small muted">' + esc(cell.arn) + '</div>' : '') +
      '</td>'
    );
  }

  function renderGrid() {
    var g = D.grids[state.gridPeriod];
    var rows = gridRows();
    var t = g.totals;
    var pinnedCount = g.rows.filter(function (r) { return state.pinned[r.code]; }).length;

    var body = rows
      .map(function (r) {
        return (
          '<tr>' +
          '<td><button type="button" class="pin" aria-pressed="' +
          (state.pinned[r.code] ? 'true' : 'false') +
          '" data-pin="' + esc(r.code) + '" title="Shortlist">' +
          (state.pinned[r.code] ? '★' : '☆') +
          '</button></td>' +
          '<td class="col-firm"><button type="button" class="linklike" data-firm="' + esc(r.code) + '">' + esc(r.name) + '</button>' +
          '<span class="small muted"> · ' + esc(r.code) + '</span>' +
          (r.isActive ? '' : ' <span class="badge danger">locked</span>') +
          (r.isUtgst ? ' <span class="badge warn">UT</span>' : '') +
          '<div class="small muted">' + esc(r.ownerName || 'no owner user') + ' · books from ' + dt(r.booksBeginFrom) + '</div></td>' +
          '<td class="nowrap"><span class="badge">' + BOOKS_STATUS[r.booksStatus] + '</span>' +
          (r.daysSinceEntry != null ? ' <span class="small muted">' + r.daysSinceEntry + 'd</span>' : '') + '</td>' +
          '<td class="nowrap">' + (r.lastEntryDate ? dt(r.lastEntryDate) : '<span class="muted">never</span>') + '</td>' +
          '<td class="num">' + (r.vouchersInPeriod || '—') + '</td>' +
          '<td class="num">' + (r.salesInPeriod ? nf(r.salesInPeriod, 0) : '—') + '</td>' +
          '<td class="num">' + (r.receivables ? nf(r.receivables, 0) : '—') + '</td>' +
          returnCell(r.gstr1, 'GSTR-1') +
          returnCell(r.gstr3b, 'GSTR-3B') +
          '<td class="num">' + (r.taxPayable ? inr(r.taxPayable) : '—') + '</td>' +
          '<td class="small muted nowrap">' + esc(r.gstin || '—') + '</td>' +
          '<td class="small muted nowrap">' + esc(r.stateCode) + '</td>' +
          '<td class="num">' + r.userCount + (r.activeUserCount !== r.userCount ? ' <span class="small muted">(' + r.activeUserCount + ' active)</span>' : '') + '</td>' +
          '<td class="small muted nowrap">' + (r.lastLoginAt ? dtm(r.lastLoginAt) : 'never') + '</td>' +
          '<td><button type="button" class="btn" data-firm="' + esc(r.code) + '">Open</button></td>' +
          '</tr>'
        );
      })
      .join('');

    var statuses = Object.keys(BOOKS_STATUS)
      .filter(function (k) { return k !== 'locked'; })
      .concat(['locked']);

    return (
      '<div class="page-head"><div><h1>Practice grid</h1>' +
      '<p class="muted small">' + rows.length + ' of ' + g.rows.length + ' firms shown for ' + monthLabel(state.gridPeriod) +
      ' · ' + t.current + ' current · ' + t.behind + ' behind · ' + t.stale + ' stale · ' + t.never + ' with no entries</p></div>' +
      '<div class="actions"><button type="button" class="btn" data-action="switch.open">Switch To · Ctrl+G</button>' +
      '<button type="button" class="btn primary" data-action="palette.open">Go To · /</button></div></div>' +

      '<div class="controls">' +
      '<label>Search<input id="q" type="text" data-change="q" value="' + esc(state.q) + '" placeholder="firm, code, GSTIN or owner" /></label>' +
      '<label>Grid period<select data-change="gridPeriod">' +
      GRID_PERIODS.map(function (p) {
        return '<option value="' + p + '"' + (p === state.gridPeriod ? ' selected' : '') + '>' + monthLabel(p) + '</option>';
      }).join('') +
      '</select></label>' +
      '<label>Books status<select data-change="books"><option value="">Any</option>' +
      statuses.map(function (s) {
        return '<option value="' + s + '"' + (s === state.books ? ' selected' : '') + '>' + BOOKS_STATUS[s] + '</option>';
      }).join('') +
      '</select></label>' +
      '<label>Returns<select data-change="filing"><option value="">Any</option>' +
      '<option value="open"' + (state.filing === 'open' ? ' selected' : '') + '>Not filed</option>' +
      '<option value="overdue"' + (state.filing === 'overdue' ? ' selected' : '') + '>Overdue</option>' +
      '<option value="filed"' + (state.filing === 'filed' ? ' selected' : '') + '>Filed</option></select></label>' +
      '<label>Shortlist<button type="button" class="btn' + (state.pinnedOnly ? ' primary' : '') + '" data-pinonly="1">Shortlist only (' + pinnedCount + ')</button></label>' +
      '</div>' +

      '<div class="cards">' +
      card('Firms shown', t.companies) +
      card('Vouchers ' + monthLabel(state.gridPeriod), t.vouchersInPeriod) +
      card('Net sales', '₹' + nf(t.salesInPeriod, 0)) +
      card('Receivables', '₹' + nf(t.receivables, 0)) +
      card('GST payable', '₹' + nf(t.taxPayable, 0)) +
      card('Filed GSTR-1 / 3B', t.gstr1Filed + ' / ' + t.gstr3bFiled) +
      '</div>' +

      '<div class="card table-scroll"><table class="grid"><thead><tr>' +
      '<th title="Your shortlist">★</th>' +
      th('name', 'Firm') + th('booksStatus', 'Books') + th('lastEntryDate', 'Last entry') +
      th('vouchersInPeriod', 'Vouchers', 'num') + th('salesInPeriod', 'Sales', 'num') + th('receivables', 'Receivables', 'num') +
      th('gstr1', 'GSTR-1') + th('gstr3b', 'GSTR-3B') + th('taxPayable', 'Tax payable', 'num') +
      '<th>GSTIN</th><th>State</th>' + th('users', 'Users', 'num') + th('lastLoginAt', 'Last login') + '<th></th>' +
      '</tr></thead><tbody>' +
      (body || '<tr><td colspan="15" class="muted">No firm matches these filters.</td></tr>') +
      '</tbody></table></div>' +

      '<p class="small muted">Books status compares the last posted voucher with the end of ' + monthLabel(state.gridPeriod) +
      ' (current ≤ 7 days behind, behind ≤ 30, stale beyond that). Return cells read the filing register: filed carries the ARN, ' +
      'exported means the JSON is prepared with no ARN recorded yet. The sample books stop on 10 Jun 2026, which is why later ' +
      'months read as nothing filed and overdue.</p>' +
      '<p class="small muted">Columns the blueprint asks for that R1 cannot source are absent rather than faked: ITC at risk ' +
      '(needs GSTR-2B purchase-side matching), last backup, plan / entitlement, tags and notes.</p>'
    );
  }

  function card(label, value) {
    return '<div class="card"><div class="label">' + esc(label) + '</div><div class="value">' + esc(value) + '</div></div>';
  }

  // ---------------------------------------------------------------- view: company dashboard
  function renderFirm() {
    var f = firm();
    var p = f.profile;
    var bs = f.reports.balanceSheet;
    var tb = f.reports.trialBalance;
    var find = function (side, label) {
      var row = f.reports.balanceSheet[side].find(function (r) { return r.label === label; });
      return row ? row.amount : 0;
    };

    return (
      '<div class="page-head"><div><h1>' + esc(p.name) + '</h1>' +
      '<p class="muted small">' + esc(p.gstin || 'no GSTIN') + ' · ' + esc(p.pan || 'no PAN') + ' · ' + esc(p.stateCode) + ' ' + esc(p.stateName) +
      ' · ' + esc(p.registrationType) + (p.isUtgst ? ' · UT without legislature (UTGST)' : '') +
      ' · books from ' + dt(p.booksBeginFrom) + '</p></div>' +
      '<div class="actions">' + firmSelect() +
      '<button type="button" class="btn" data-nav="reports">Reports</button>' +
      '<button type="button" class="btn" data-nav="returns">GST returns</button></div></div>' +

      '<div class="cards">' +
      card('Cash + bank', inr0(find('assets', 'Cash and bank'))) +
      card('Receivables', inr0(find('assets', 'Debtors / receivables'))) +
      card('Payables', inr0(find('liabilities', 'Creditors / payables'))) +
      card('GST payable', inr0(find('liabilities', 'GST payable'))) +
      card('GST input credit', inr0(find('assets', 'GST input credit'))) +
      card('Net profit (FY)', inr0(bs.netProfit)) +
      '</div>' +

      '<div class="grid2">' +
      '<div class="card table-scroll"><h2 style="padding:10px 12px 0">Documents posted this year</h2>' +
      '<table class="grid"><thead><tr><th>Type</th><th>Number</th><th>Date</th><th>Party / detail</th><th class="num">Total</th></tr></thead><tbody>' +
      f.documents
        .map(function (d) {
          return (
            '<tr><td><span class="badge' + (TYPE_BADGE[d.type] ? ' ' + TYPE_BADGE[d.type] : '') + '">' +
            esc(DOC_TITLE[d.type] || d.type) + '</span>' +
            (d.status === 'cancelled' ? ' <span class="badge danger">cancelled</span>' : '') +
            (d.version > 1 ? ' <span class="badge warn">v' + d.version + '</span>' : '') + '</td>' +
            '<td class="small nowrap">' + esc(d.number) + '</td>' +
            '<td class="nowrap">' + dt(d.date) + '</td>' +
            '<td>' + esc(d.partyName || (d.lines[0] ? d.lines[0].description + ' ⇄ ' + (d.lines[1] ? d.lines[1].description : '') : '')) + '</td>' +
            '<td class="num">' + (d.status === 'cancelled' ? '<span class="muted">' + nf(d.total) + '</span>' : nf(d.total)) + '</td></tr>' +
            '<tr><td colspan="5" style="padding:0 10px 6px"><button type="button" class="linklike small" data-doc="' + esc(d.type + '|' + d.number) + '">open ' + esc(d.number) + '</button>' +
            (d.narration ? ' <span class="small muted">· ' + esc(d.narration) + '</span>' : '') +
            (d.cancelReason ? ' <span class="small danger-text">· reason: ' + esc(d.cancelReason) + '</span>' : '') +
            (d.alterReason ? ' <span class="small muted">· altered: ' + esc(d.alterReason) + '</span>' : '') +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div>' +

      '<div><div class="card table-scroll"><h2 style="padding:10px 12px 0">Stock as at ' + dt(D.asOf) + '</h2>' +
      '<table class="grid"><thead><tr><th>Item</th><th>HSN</th><th class="num">Qty</th><th class="num">Avg rate</th><th class="num">Value</th></tr></thead><tbody>' +
      (f.stock.length
        ? f.stock
            .map(function (s) {
              return (
                '<tr><td>' + esc(s.name) + ' <span class="small muted">' + esc(s.unit) + '</span>' +
                (s.qty <= s.reorderLevel ? ' <span class="badge danger">at / below reorder</span>' : '') + '</td>' +
                '<td class="small muted">' + esc(s.hsn) + '</td>' +
                '<td class="num">' + nf(s.qty, 2) + '</td>' +
                '<td class="num">' + nf(s.avgRate) + '</td>' +
                '<td class="num">' + nf(s.value) + '</td></tr>'
              );
            })
            .join('')
        : '<tr><td colspan="5" class="muted">No inventory items in these books.</td></tr>') +
      '</tbody><tfoot><tr><td colspan="4">Closing stock value</td><td class="num">' +
      nf(f.stock.reduce(function (sum, s) { return sum + s.value; }, 0)) +
      '</td></tr></tfoot></table></div>' +

      '<div class="note" style="margin-top:12px">Closing stock is derived from the movement ledger — opening quantity ' +
      'plus every inward movement minus every outward one, valued at weighted-average cost. The item masters and the ' +
      'general ledger never have to agree by hand, so the balance sheet cannot drift out of line with the stock.</div>' +
      '</div></div>' +

      '<p class="small muted">Trial balance as at ' + dt(D.asOf) + ' debits ₹' + nf(tb.debitTotal) + ' against credits ₹' + nf(tb.creditTotal) +
      ' — a difference of ₹' + nf(tb.difference) + '. Open <strong>Reports</strong> for the full statement.</p>'
    );
  }

  function firmSelect() {
    return (
      '<select data-change="firm" aria-label="Company">' +
      FIRMS.map(function (code) {
        return '<option value="' + esc(code) + '"' + (code === state.firm ? ' selected' : '') + '>' + esc(D.firms[code].profile.name) + '</option>';
      }).join('') +
      '</select>'
    );
  }

  // ---------------------------------------------------------------- view: document
  function renderDoc() {
    var f = firm();
    var parts = (state.doc || '').split('|');
    var d = f.documents.find(function (row) { return row.type === parts[0] && row.number === parts[1]; });
    if (!d) return '<div class="error-box">That document is not in these books.</div>';

    var heads = headLabels();
    var invoice = d.type === 'sales' || d.type === 'purchase' || d.type === 'credit_note' || d.type === 'debit_note';
    var gstTotal = d.cgst + d.sgst + d.igst + d.cess;
    var partyGstin = null;
    Object.keys(f.returns).forEach(function (period) {
      var row = (f.returns[period].invoices || []).find(function (inv) { return inv.number === d.number; });
      if (row && row.partyGstin) partyGstin = row.partyGstin;
    });

    var taxBlock = invoice
      ? (d.supplyType === 'inter'
          ? '<div><span class="label">IGST</span><div class="value">' + inr(d.igst) + '</div></div>'
          : '<div><span class="label">' + esc(heads.a) + '</span><div class="value">' + inr(d.cgst) + '</div></div>' +
            '<div><span class="label">' + esc(heads.b) + '</span><div class="value">' + inr(d.sgst) + '</div></div>')
      : '';

    var explainer = invoice
      ? d.supplyType === 'inter'
        ? 'Place of supply ' + esc(d.placeOfSupply) + ' (' + esc(d.placeOfSupplyName) + ') differs from the supplier’s registered state ' +
          esc(f.profile.stateCode) + ', so the whole tax is charged as <strong>IGST</strong> — one head, no ' + esc(heads.a) + '/' + esc(heads.b) + ' split.'
        : 'Place of supply ' + esc(d.placeOfSupply) + ' (' + esc(d.placeOfSupplyName) + ') is the supplier’s own registered state, so the tax splits into ' +
          esc(heads.a) + ' and ' + esc(heads.b) + ' at half each. For a union territory without a legislature the second head becomes UTGST.'
      : 'This is a money document: it moves balances between ledgers and carries no GST of its own. The two lines below are ' +
        'the two sides of one movement — the live voucher labels which ledger is debited and which is credited, and the ' +
        'document total of ' + inr(d.total) + ' is the amount that moved.';

    return (
      '<div class="page-head"><div>' +
      '<p class="small"><button type="button" class="linklike" data-nav="firm">← ' + esc(f.profile.name) + '</button></p>' +
      '<h1>' + esc(DOC_TITLE[d.type] || d.type) + ' <span class="muted">' + esc(d.number) + '</span></h1>' +
      '</div><div class="actions">' +
      '<span class="badge' + (d.status === 'cancelled' ? ' danger' : ' ok') + '">' + esc(d.status) + '</span>' +
      '<span class="badge">version ' + d.version + '</span>' +
      (invoice ? '<span class="badge">' + esc(d.supplyType) + '-state</span>' : '') +
      '</div></div>' +

      '<div class="sheet">' +
      '<div class="sheet-head"><div class="who"><div class="strong">' + esc(f.profile.name) + '</div>' +
      '<div class="small muted">GSTIN ' + esc(f.profile.gstin || '—') + ' · ' + esc(f.profile.stateCode) + ' ' + esc(f.profile.stateName) + '</div>' +
      '<div class="small muted">' + (f.profile.isUtgst ? 'Union territory without legislature — UTGST applies' : 'Regular taxpayer — CGST/SGST applies') + '</div></div>' +
      '<div class="docno"><div class="strong">' + esc(DOC_TITLE[d.type] || d.type) + '</div>' +
      '<div class="small">' + dt(d.date) + '</div>' +
      (d.refNumber ? '<div class="small muted">Ref ' + esc(d.refNumber) + '</div>' : '') +
      '<div class="small muted">' + esc(f.profile.pan || '') + '</div></div></div>' +

      '<div class="facts">' +
      '<div><div class="k">Party</div><div>' + esc(d.partyName || (d.lines[0] ? d.lines[0].ledgerName : '—')) + '</div></div>' +
      (partyGstin ? '<div><div class="k">Party GSTIN</div><div>' + esc(partyGstin) + '</div></div>' : '') +
      (invoice ? '<div><div class="k">Place of supply</div><div>' + esc(d.placeOfSupply) + ' · ' + esc(d.placeOfSupplyName) + '</div></div>' : '') +
      (invoice ? '<div><div class="k">Supply type</div><div>' + esc(d.supplyType) + '</div></div>' : '') +
      '</div>' +

      '<div style="overflow-x:auto"><table class="grid" style="margin-top:14px"><thead><tr>' +
      '<th>#</th><th>' + (invoice ? 'Item' : 'Ledger') + '</th>' +
      (invoice ? '<th>HSN / SAC</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Taxable</th><th class="num">GST %</th><th class="num">Cess %</th>' : '<th class="num">Amount</th>') +
      '</tr></thead><tbody>' +
      d.lines
        .map(function (line, i) {
          return invoice
            ? '<tr><td class="num">' + (i + 1) + '</td><td>' + esc(line.description) + '</td>' +
              '<td class="small muted">' + esc(line.hsn) + '</td>' +
              '<td class="num">' + (line.quantity == null ? '—' : nf(line.quantity, 2)) + ' <span class="small muted">' + esc(line.unit) + '</span></td>' +
              '<td class="num">' + (line.rate == null ? '—' : nf(line.rate)) + '</td>' +
              '<td class="num">' + nf(line.taxable) + '</td>' +
              '<td class="num">' + (line.gstRate ? nf(line.gstRate, 2) : '—') + '</td>' +
              '<td class="num">' + (line.cessRate ? nf(line.cessRate, 2) : '—') + '</td></tr>'
            : '<tr><td class="num">' + (i + 1) + '</td><td>' + esc(line.ledgerName || line.description) + '</td>' +
              '<td class="num">' + nf(line.taxable) + '</td></tr>';
        })
        .join('') +
      '</tbody></table></div>' +

      (invoice
        ? '<div class="total-strip"><div class="small muted">Taxable value <strong>' + inr(d.subtotal) + '</strong></div>' +
          '<div class="small muted">' + esc(heads.a) + ' ' + inr(d.cgst) + '</div>' +
          '<div class="small muted">' + esc(heads.b) + ' ' + inr(d.sgst) + '</div>' +
          '<div class="small muted">IGST ' + inr(d.igst) + '</div>' +
          (d.cess ? '<div class="small muted">Cess ' + inr(d.cess) + '</div>' : '') +
          (d.roundOff ? '<div class="small muted">Round off ' + inr(d.roundOff) + '</div>' : '') +
          '<div class="grand">' + inr(d.total) + '</div></div>' +
          '<p class="small muted" style="margin-top:10px">Tax on this document: ' + inr(gstTotal) + ' of ' + pct(d.lines[0] ? d.lines[0].gstRate : 0) + ' slab.</p>'
        : '<div class="total-strip"><div class="grand">' + inr(d.total) + '</div></div>') +

      (d.narration ? '<p class="small muted">Narration — ' + esc(d.narration) + '</p>' : '') +
      (d.cancelReason ? '<p class="small danger-text">Cancelled: ' + esc(d.cancelReason) + '</p>' : '') +
      (d.alterReason ? '<p class="small muted">Last alteration: ' + esc(d.alterReason) + '</p>' : '') +
      '</div>' +

      '<div class="note" style="margin-top:12px">' + explainer + '</div>' +
      '<p class="small muted">The same row feeds the trial balance, the party ledger, the stock valuation and the GSTR-1 ' +
      'B2B table — there is one posting, not four entries. Press <kbd>Esc</kbd> to go back to the company.</p>'
    );
  }

  // ---------------------------------------------------------------- view: reports
  function renderReports() {
    var f = firm();
    var tabs = [['tb', 'Trial balance'], ['pl', 'Profit & loss'], ['bs', 'Balance sheet'], ['ra', 'Ratios']];
    var body;

    if (state.tab === 'tb') {
      var tb = f.reports.trialBalance;
      var groups = {};
      tb.rows.forEach(function (r) {
        (groups[r.group] = groups[r.group] || []).push(r);
      });
      body =
        '<div class="card table-scroll"><table class="grid"><thead><tr><th>Ledger</th><th>Group</th><th class="num">Opening</th><th class="num">Debit</th><th class="num">Credit</th><th class="num">Dr balance</th><th class="num">Cr balance</th></tr></thead><tbody>' +
        Object.keys(groups)
          .map(function (g) {
            var visible = groups[g].filter(function (r) { return r.opening || r.debit || r.credit; });
            if (!visible.length) return '';
            return (
              '<tr><td colspan="7" class="strong" style="background:var(--stripe-bg)">' + esc(g) + '</td></tr>' +
              visible
                .map(function (r) {
                  return (
                    '<tr><td>' + esc(r.name) + '</td><td class="small muted">' + esc(r.group) + '</td>' +
                    '<td class="num">' + nf(r.opening) + '</td><td class="num">' + nf(r.debit) + '</td><td class="num">' + nf(r.credit) + '</td>' +
                    '<td class="num">' + (r.debitBalance ? nf(r.debitBalance) : '—') + '</td>' +
                    '<td class="num">' + (r.creditBalance ? nf(r.creditBalance) : '—') + '</td></tr>'
                  );
                })
                .join('')
            );
          })
          .join('') +
        '</tbody><tfoot><tr><td colspan="5">Totals as at ' + dt(D.asOf) + '</td><td class="num">' + nf(tb.debitTotal) + '</td><td class="num">' + nf(tb.creditTotal) + '</td></tr></tfoot></table></div>' +
        '<p class="small muted">' + tb.rows.length + ' ledgers on the statement; the rows above carry movement or a balance. ' +
        'Difference ₹' + nf(tb.difference) + ' — zero is the only acceptable answer, and it is the engine’s, not the demo’s.</p>';
    } else if (state.tab === 'pl') {
      var p = f.reports.profitAndLoss;
      var line = function (label, value, strong) {
        return (
          '<div class="gsum-row" style="--gsum-cols:1' +
          (strong ? ';font-weight:650;border-top:2px solid var(--line)' : '') +
          '"><span>' + esc(label) + '</span><span class="num">' + nf(value) + '</span></div>'
        );
      };
      body =
        '<div class="card"><div class="gsum-head" style="--gsum-cols:1"><span>Particulars — FY 2026-27 to ' + dt(D.asOf) + '</span><span class="num">₹</span></div>' +
        line('Sales', p.revenue) +
        line('Less: sales returns (credit notes)', -p.salesReturns) +
        line('Net revenue', p.netRevenue, true) +
        line('Opening stock', p.openingStock) +
        line('Purchases', p.purchases) +
        line('Less: purchase returns', -p.purchaseReturns) +
        line('Less: closing stock', -p.closingStock) +
        line('Cost of goods sold', p.costOfGoodsSold, true) +
        line('Gross profit', p.grossProfit, true) +
        line('Expenses', p.expenses) +
        line('Other income', p.otherIncome) +
        line('Net profit for the year', p.netProfit, true) +
        '</div>' +
        '<div class="cards">' +
        card('Gross margin', pct(p.grossMarginPercent)) +
        card('Net margin', pct(p.netMarginPercent)) +
        card('Sales documents', p.salesCount) +
        card('Purchase documents', p.purchaseCount) +
        card('Closing stock', inr0(p.closingStock)) +
        card('COGS', inr0(p.costOfGoodsSold)) +
        '</div>' +
        '<p class="small muted">Gross profit ties to net revenue ₹' + nf(p.netRevenue) + ' less cost of goods sold ₹' + nf(p.costOfGoodsSold) +
        ' = ₹' + nf(p.grossProfit) + '. Closing stock comes from the derived movement ledger, not from a hand-keyed figure.</p>';
    } else if (state.tab === 'bs') {
      var bs = f.reports.balanceSheet;
      var side = function (title, rows) {
        return (
          '<div class="card"><div class="gsum-head" style="--gsum-cols:1"><span>' + esc(title) + '</span><span class="num">₹</span></div>' +
          rows
            .map(function (r) {
              return '<div class="gsum-row" style="--gsum-cols:1"><span>' + esc(r.label) + '</span><span class="num">' + nf(r.amount) + '</span></div>';
            })
            .join('') +
          '<div class="gsum-row gsum-side" style="--gsum-cols:1"><span>Total ' + esc(title.toLowerCase()) + '</span><span class="num">' +
          nf(title === 'Assets' ? bs.totalAssets : bs.totalLiabilities) + '</span></div></div>'
        );
      };
      body =
        '<div class="grid2">' + side('Liabilities', bs.liabilities) + side('Assets', bs.assets) + '</div>' +
        '<p class="small muted">Total ₹' + nf(bs.totalLiabilities) + ' on both sides; difference ₹' + nf(bs.difference) +
        '. Retained profit for the year is the P&L result carried straight into the balance sheet — the same number, one projection.</p>';
    } else {
      var r = f.reports.ratios;
      body =
        '<div class="cards">' +
        card('Gross margin', pct(r.grossMarginPercent)) +
        card('Net margin', pct(r.netMarginPercent)) +
        card('Current ratio', nf(r.currentRatio, 2)) +
        card('Quick ratio', nf(r.quickRatio, 2)) +
        card('Debtor days', nf(r.debtorDays, 1)) +
        card('Creditor days', nf(r.creditorDays, 1)) +
        card('Stock turnover', nf(r.stockTurnover, 2)) +
        card('Working capital', inr0(r.workingCapital)) +
        '</div>' +
        '<p class="small muted">Computed from the same projections as the statements, over FY 2026-27 up to ' + dt(D.asOf) +
        '. Ratios on three months of sample books are illustrative, not a credit opinion.</p>';
    }

    return (
      '<div class="page-head"><div><h1>Reports — ' + esc(f.profile.name) + '</h1>' +
      '<p class="muted small">As at ' + dt(D.asOf) + ' · financial year 2026-27</p></div>' +
      '<div class="actions">' + firmSelect() + '</div></div>' +
      '<div class="chips">' +
      tabs.map(function (t) {
        return '<button type="button" class="chip' + (state.tab === t[0] ? ' active' : '') + '" data-tab="' + t[0] + '">' + esc(t[1]) + '</button>';
      }).join('') +
      '</div>' + body
    );
  }

  // ---------------------------------------------------------------- view: returns
  function renderReturns() {
    var f = firm();
    var periods = returnPeriodsFor(state.firm);
    if (!periods.length) {
      return (
        '<div class="page-head"><div><h1>GST returns — ' + esc(f.profile.name) + '</h1></div><div class="actions">' + firmSelect() + '</div></div>' +
        '<div class="note">No saved sales or credit notes for this company in the sample books, so there is nothing to prepare. ' +
        'The register and the calendar would still show the months that fell due.</div>'
      );
    }
    if (periods.indexOf(state.returnPeriod) < 0) state.returnPeriod = periods.slice(-1)[0];
    var b = f.returns[state.returnPeriod];
    var heads = { a: b.headLabels.a, b: b.headLabels.b };
    var g1 = b.gstr1;
    var g3 = b.gstr3b;
    var hsn = b.hsn;
    var annual = b.annual;
    var headRow = function (label, row, cls) {
      return (
        '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + esc(label) + '</td>' +
        '<td class="num">' + nf(row.taxable) + '</td>' +
        '<td class="num">' + nf(row.cgst) + '</td>' +
        '<td class="num">' + nf(row.sgst) + '</td>' +
        '<td class="num">' + nf(row.igst) + '</td>' +
        '<td class="num">' + nf(row.cess) + '</td>' +
        '<td class="num">' + nf(row.total != null ? row.total : row.totalTax) + '</td></tr>'
      );
    };
    var tableHead =
      '<thead><tr><th>Table / line</th><th class="num">Taxable</th><th class="num">' + esc(heads.a) + '</th><th class="num">' + esc(heads.b) +
      '</th><th class="num">IGST</th><th class="num">Cess</th><th class="num">Total</th></tr></thead>';

    return (
      '<div class="page-head"><div><h1>GST returns — ' + esc(f.profile.name) + '</h1>' +
      '<p class="muted small">' + esc(b.period.label) + ' (' + dt(b.period.from) + ' – ' + dt(b.period.to) + ') · ' +
      'GSTR-1 due ' + dt(b.due.gstr1) + ' · GSTR-3B due ' + dt(b.due.gstr3b) + ' · ' + esc(b.firm.gstin || 'no GSTIN') + '</p></div>' +
      '<div class="actions">' + firmSelect() +
      '<select data-change="returnPeriod" aria-label="Return period">' +
      periods.map(function (p) { return '<option value="' + p + '"' + (p === state.returnPeriod ? ' selected' : '') + '>' + monthLabel(p) + '</option>'; }).join('') +
      '</select>' +
      '<button type="button" class="btn" data-action="period.open">Change period · Alt+F2</button></div></div>' +

      '<div class="cards">' +
      card('Outward documents', b.totals.documents + (b.totals.cancelledDocuments ? ' (+' + b.totals.cancelledDocuments + ' cancelled)' : '')) +
      card('Taxable (Table 4)', inr0(b.figures.taxable)) +
      card('Tax', inr0(b.figures.cgst + b.figures.sgst + b.figures.igst + b.figures.cess)) +
      card('Payable after set-off', inr0(b.figures.payable)) +
      card('ITC declared (3B)', inr0(g3.itc.total)) +
      card('Credit carried forward', inr0(g3.carriedForward)) +
      '</div>' +

      '<h2>GSTR-1 — outward supplies</h2>' +
      '<div class="card table-scroll"><table class="grid">' + tableHead + '<tbody>' +
      g1.sections.map(function (s) { return headRow('Table ' + s.table + ' · ' + s.label + ' (' + s.documents + ' docs)', s); }).join('') +
      headRow('Total outward taxable', g1, 'total-row') +
      '</tbody></table></div>' +
      '<p class="small muted">' + g1.invoiceCount + ' invoices and ' + g1.creditNoteCount + ' credit notes in the working. ' +
      'Zero-rated without a LUT: ' + nf(g1.zeroRated.withoutLut.taxable) + ' across ' + g1.zeroRated.withoutLut.documents +
      ' document(s); nil / exempt: ' + nf(g1.nonTaxable.taxable) + '.</p>' +

      '<h3>Rates</h3>' +
      '<div class="card table-scroll"><table class="grid"><thead><tr><th>Rate</th><th class="num">Taxable</th><th class="num">' + esc(heads.a) + '</th><th class="num">' + esc(heads.b) + '</th><th class="num">IGST</th><th class="num">Tax</th><th class="num">Lines</th></tr></thead><tbody>' +
      g1.rates
        .map(function (r) {
          return (
            '<tr><td>' + nf(r.rate, 2) + '%</td><td class="num">' + nf(r.taxable) + '</td><td class="num">' + nf(r.cgst) + '</td><td class="num">' +
            nf(r.sgst) + '</td><td class="num">' + nf(r.igst) + '</td><td class="num">' + nf(r.tax) + '</td><td class="num">' + r.lines + '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div>' +

      '<h2>GSTR-3B — summary return</h2>' +
      '<div class="card table-scroll"><table class="grid">' + tableHead + '<tbody>' +
      headRow('3.1 Outward taxable (Table 3.1)', g3.outward) +
      headRow('3.1.5 Inter-state to registered (Table 3.1.5)', g3.net) +
      headRow('4. Inward supplies / eligible ITC (Table 4)', g3.itc) +
      headRow('6.4 RCM (Table 6.4)', g3.rcm) +
      '</tbody></table>' +
      '<p class="small muted" style="padding:0 12px 10px">Zero-rated in the period: ' + nf(g3.zeroRatedTaxable) +
      ' · nil / exempt: ' + nf(g3.exemptNil) + ' · documents behind the figures: ' +
      g3.documents.sales + ' sales, ' + g3.documents.creditNotes + ' credit notes, ' +
      g3.documents.purchases + ' purchases, ' + g3.documents.debitNotes + ' debit notes.</p></div>' +

      '<h3>Rule 88A set-off, in order</h3>' +
      '<div class="card"><ol class="small" style="margin:6px 0 6px 18px;padding:0">' +
      (g3.setOffSteps.length
        ? g3.setOffSteps.map(function (s) { return '<li style="margin:2px 0">' + esc(s) + '</li>'; }).join('')
        : '<li style="margin:2px 0">' + (g3.payable
            ? 'No input credit was available in ' + monthLabel(b.period.id) + ', so the whole liability falls due in cash.'
            : 'Nothing to appropriate: the period carries no positive liability for credit to be set against.') +
          '</li>') +
      '</ol><div class="total-strip" style="border-top:1px solid var(--line);margin-top:6px">' +
      '<div class="small muted">Credit ledger after set-off — ' + esc(heads.a) + ' ' + inr(g3.creditsLeft.cgst) +
      ', ' + esc(heads.b) + ' ' + inr(g3.creditsLeft.sgst) + ', IGST ' + inr(g3.creditsLeft.igst) +
      (g3.creditsLeft.cess ? ', cess ' + inr(g3.creditsLeft.cess) : '') + '</div>' +
      '<div class="grand">Cash payable ' + inr(g3.payable) + '</div></div>' +
      '<p class="small muted">' + (g3.payable
        ? 'Cash due in the electronic cash ledger: IGST credit is applied before CGST and CGST before SGST/UTGST, and ' +
          'cess liability can only be paid from cess credit.'
        : g3.carriedForward
          ? 'Nothing falls due in cash. ₹' + nf(g3.carriedForward) + ' stays in the electronic credit ledger and is offered ' +
            'again in the next period. IGST credit is applied before CGST and CGST before SGST/UTGST; cess liability can only ' +
            'be paid from cess credit.'
          : 'A nil return: neither a payment nor a carried-forward credit arises from this working.') +
      '</p></div>' +

      '<h2>HSN summary (Table 12)</h2>' +
      '<div class="card table-scroll"><table class="grid"><thead><tr><th>HSN</th><th>Description</th><th>UQC</th><th class="num">Quantity</th><th class="num">Rate</th><th class="num">Taxable</th><th class="num">' + esc(heads.a) + '</th><th class="num">' + esc(heads.b) + '</th><th class="num">Total</th></tr></thead><tbody>' +
      hsn.rows
        .map(function (r) {
          return (
            '<tr><td>' + esc(r.hsn) + '</td><td>' + esc(r.description) + '</td><td class="small muted">' + esc(r.uqc) + '</td>' +
            '<td class="num">' + nf(r.quantity, 2) + '</td><td class="num">' + nf(r.rate, 2) + '%</td><td class="num">' + nf(r.taxable) + '</td>' +
            '<td class="num">' + nf(r.cgst) + '</td><td class="num">' + nf(r.sgst) + '</td><td class="num">' + nf(r.total) + '</td></tr>'
          );
        })
        .join('') +
      '</tbody><tfoot><tr><td colspan="5">Total</td><td class="num">' + nf(hsn.taxable) + '</td><td class="num">' + nf(hsn.cgst) + '</td><td class="num">' + nf(hsn.sgst) + '</td><td class="num">' + nf(hsn.total) + '</td></tr></tfoot></table></div>' +

      '<h2>Document series (Table 10)</h2>' +
      '<div class="card table-scroll"><table class="grid"><thead><tr><th>Series</th><th>From</th><th>To</th><th class="num">Count</th><th class="num">Cancelled</th><th class="num">Net value</th></tr></thead><tbody>' +
      b.documents
        .map(function (r) {
          return (
            '<tr><td>' + esc(r.label) + ' (' + esc(r.prefix) + ')</td><td class="small">' + esc(r.fromNumber) + '</td><td class="small">' + esc(r.toNumber) + '</td>' +
            '<td class="num">' + r.count + '</td><td class="num">' + (r.cancelledCount || '—') + '</td><td class="num">' + nf(r.netValue) + '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div>' +

      '<h2>Filing calendar — ' + esc(annual.fyLabel) + '</h2>' +
      '<div class="card table-scroll"><table class="grid"><thead><tr><th>Period</th><th>Due GSTR-1</th><th>Due GSTR-3B</th><th class="num">Liability</th><th>GSTR-1</th><th>GSTR-3B</th></tr></thead><tbody>' +
      b.calendar
        .map(function (m) {
          var status = function (s) {
            var cls = s === 'filed' ? 'ok' : s === 'overdue' ? 'danger' : s === 'reopened' ? 'warn' : '';
            return '<span class="badge' + (cls ? ' ' + cls : '') + '">' + esc(String(s).replace(/_/g, ' ')) + '</span>';
          };
          return (
            '<tr><td>' + esc(m.label) + '</td><td class="small nowrap">' + dt(m.gstr1Due) + '</td><td class="small nowrap">' + dt(m.gstr3bDue) + '</td>' +
            '<td class="num">' + nf(m.liability.total) + '</td><td>' + status(m.gstr1) + '</td><td>' + status(m.gstr3b) + '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div>' +

      '<h2>GSTR-9 annual working</h2>' +
      '<div class="card"><div class="gsum-head" style="--gsum-cols:1"><span>' + esc(annual.fyLabel) + ' (' + dt(annual.from) + ' – ' + dt(annual.to) + ')</span><span class="num">₹</span></div>' +
      [['Outward supplies', annual.outward.total], ['Credit notes', annual.creditNotes.total], ['Eligible ITC', annual.itc.total], ['Net payable', annual.netPayable], ['Credit carried forward', annual.carriedForward]]
        .map(function (r) {
          return '<div class="gsum-row" style="--gsum-cols:1"><span>' + esc(r[0]) + '</span><span class="num">' + nf(r[1]) + '</span></div>';
        }).join('') +
      '<p class="small muted" style="padding:8px 10px 0">' + annual.documents + ' documents, ' + annual.hsnLines +
      ' HSN lines, GSTR-1 filed for ' + annual.monthsFiledGstr1 + ' month(s) and GSTR-3B for ' + annual.monthsFiledGstr3b + ' month(s) on the register.</p></div>' +

      '<h2>Filing evidence</h2>' +
      (f.filings.length
        ? '<div class="card table-scroll"><table class="grid"><thead><tr><th>Form</th><th>Period</th><th>ARN</th><th>Filed on</th><th class="num">Liability</th><th>Status</th></tr></thead><tbody>' +
          f.filings
            .map(function (r) {
              return (
                '<tr><td>' + esc(r.form.toUpperCase()) + '</td><td>' + monthLabel(r.period) + '</td><td class="small">' + esc(r.arn) + '</td>' +
                '<td class="nowrap">' + dt(r.filedOn) + '</td><td class="num">' + nf(r.liability) + '</td><td>' + esc(r.status) + '</td></tr>'
              );
            })
            .join('') +
          '</tbody></table></div>'
        : '<div class="note">Nothing on the register for this company in the sample books: an export without an ARN stays ' +
          '<em>exported</em>, never <em>filed</em>. §28.2 — no acknowledgement number means the period cannot be marked filed, ' +
          'and un-filing is a named human action with a reason, not a delete.') +

      '<h2>Export notes carried with the working</h2>' +
      '<ul class="small muted" style="margin:6px 0 6px 18px;padding:0">' +
      b.notes.map(function (n) { return '<li style="margin:3px 0">' + esc(n) + '</li>'; }).join('') +
      '</ul>'
    );
  }

  // ---------------------------------------------------------------- view: audit
  function renderAudit() {
    var rows = D.audit.rows;
    return (
      '<div class="page-head"><div><h1>Audit trail</h1>' +
      '<p class="muted small">Insert-only, hash-chained: each row stores the hash of the one before it, so a tampered row breaks every link after it. ' +
      'The sample books carry ' + D.audit.total + ' events; ' + rows.length + ' are shown.</p></div>' +
      '<div class="actions"><span class="badge ' + (D.audit.chainOk ? 'ok' : 'danger') + '">chain ' + (D.audit.chainOk ? 'verified' : 'BROKEN') + '</span></div></div>' +
      '<div class="card table-scroll"><table class="grid"><thead><tr><th>When</th><th>Actor</th><th>Role</th><th>Action</th><th>Entity</th></tr></thead><tbody>' +
      rows
        .map(function (r) {
          var entity = r.entityType === 'session' ? '<span class="muted">session · id withheld</span>' : esc((r.entityType || '') + (r.entityId ? ' #' + r.entityId : ''));
          return (
            '<tr><td class="small nowrap">' + dtm(r.createdAt) + '</td><td>' + esc(r.actorName) + '</td>' +
            '<td class="small muted">' + esc(r.actorRole) + '</td><td><span class="badge">' + esc(r.action) + '</span></td><td class="small">' + entity + '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div>' +
      '<p class="small muted">A cancelled voucher and an alteration both keep their reason here and on the document, which is ' +
      'why the numbering still shows the gap: Table 10 reports a cancelled document instead of pretending it was never issued. ' +
      'Deleting a client firm leaves this trail behind — the hash chain is append-only, so removing an event would invalidate ' +
      'everything after it.</p>'
    );
  }

  // ---------------------------------------------------------------- view: about
  function renderAbout() {
    var dates = [];
    FIRMS.forEach(function (code) {
      D.firms[code].documents.forEach(function (d) { dates.push(d.date); });
    });
    dates.sort();
    return (
      '<div class="page-head"><div><h1>About this walkthrough</h1>' +
      '<p class="muted small">What is real, what is frozen, and what R1 does not do.</p></div></div>' +

      '<div class="grid2"><div class="card"><h3 style="margin-top:0">Every figure comes from the engine</h3>' +
      '<p class="small">A one-off export ran the same server services the live screens call — the practice rollup, the ledger ' +
      'projection, trial balance, balance sheet, P&amp;L, ratios, and the GSTR-1 / 3B / HSN / GSTR-9 working — against the seeded ' +
      'SQLite database, and wrote them into <code>demo-data.js</code>. Nothing here was typed by hand, so the trial balance ties, ' +
      'the tax heads follow the place of supply, and Rule 88A set-off runs in order.</p>' +
      '<p class="small">The sample books: <strong>' + D.firmCount + ' client firms</strong>, <strong>' + D.userCount +
      ' users</strong> and <strong>' + D.voucherCount + ' vouchers</strong> posted through the engine between ' +
      dt(dates[0]) + ' and ' + dt(dates[dates.length - 1]) + ' in FY 2026-27. Frozen on ' +
      dtm(D.generatedAt) + '.</p></div>' +

      '<div class="card"><h3 style="margin-top:0">What the live product does that a static copy cannot</h3>' +
      '<ul class="small" style="margin:4px 0 4px 18px;padding:0">' +
      '<li>Log in with a real session and tenancy: a CA firm sees every client, a client user sees only their own firm.</li>' +
      '<li>Post, alter and cancel vouchers with mandatory reasons, and issue credentials that are shown once.</li>' +
      '<li>Migrate BUSY .DAT and Tally XML, and restore a per-firm backup bundle with a checksum.</li>' +
      '<li>Snapshot a return and record the ARN, so “we filed ₹X for September” means the same thing five years later.</li>' +
      '<li>Keep the shortlist, the filters and the period per user.</li>' +
      '</ul></div></div>' +

      '<h2>Scope, honestly</h2>' +
      '<div class="cards">' +
      card('GSTIN on these books', 'fictional') +
      card('Parties / addresses', 'fictional') +
      card('GSTN connection', 'none, by design') +
      card('GSTR-2B matching', 'R2') +
      card('Approval lock', 'R2') +
      card('RCM / LUT capture', 'not on R1 vouchers') +
      '</div>' +
      '<p class="small">Nexora Books prepares and exports returns; a human being files them on the GST portal. There is no ' +
      'GSTN call anywhere in the product, so nothing in this walkthrough can transmit a figure. Limitations the export itself ' +
      'shows: credit-note reversals follow the tables R1 has, stock journals are transfers rather than supply, and the ' +
      'Rule 42/43 ITC reversals and 2B eligibility are not applied — the working says so in its own export notes.</p>' +

      '<h2>Keyboard shell in this copy</h2>' +
      '<p class="small">The bindings that work here are listed under <kbd>?</kbd> — Go To, Switch To, Select company, Change ' +
      'period, the Escape ladder and the legend. The live app runs the same registry as data: one table feeds the dispatcher, ' +
      'the legend and the palette, and filters entries by role and by screen, which is why a client login sees fewer keys than a ' +
      'CA does. Entry keys are shown in the legend but deliberately not bound in a read-only copy.</p>' +

      '<p class="small muted">Questions about the R1 build, the blueprint or a pilot on real books: ask the Nexora team for the ' +
      'hosted application — this page is a walkthrough of it, not the running system.</p>'
    );
  }

  // ---------------------------------------------------------------- chrome
  var NAV = [
    ['grid', 'Practice grid'],
    ['firm', 'Company'],
    ['reports', 'Reports'],
    ['returns', 'GST returns'],
    ['audit', 'Audit trail'],
    ['about', 'About'],
  ];

  function renderNav() {
    var active = state.view === 'doc' ? 'firm' : state.view;
    document.getElementById('viewnav').innerHTML = NAV.map(function (n) {
      return (
        '<button type="button" data-nav="' + n[0] + '"' + (active === n[0] ? ' aria-current="page"' : '') + '>' + esc(n[1]) + '</button>'
      );
    }).join('');
    document.getElementById('rolebadge').textContent =
      state.view === 'grid' ? 'CA practice · read-only' : firm().profile.name + ' · read-only';
  }

  function renderChips() {
    var chips = [];
    var onGrid = state.view === 'grid';
    var hasReturns = returnPeriodsFor(state.firm).length > 0;
    if (!onGrid && hasReturns) {
      chips.push({ label: monthLabel(state.returnPeriod), keys: 'Alt+F2' });
      chips.push({ label: 'Select company', keys: 'F3' });
    } else if (onGrid) {
      chips.push({ label: monthLabel(state.gridPeriod), keys: 'Alt+F2' });
      chips.push({ label: 'Switch To', keys: 'Ctrl+G' });
    } else {
      chips.push({ label: 'Select company', keys: 'F3' });
      chips.push({ label: 'Go To', keys: '/' });
    }
    document.getElementById('keychips').innerHTML = chips
      .map(function (c) {
        return '<span class="keychip">' + esc(c.label) + ' <kbd>' + esc(c.keys) + '</kbd></span>';
      })
      .join('');
  }

  function render() {
    renderNav();
    renderChips();
    var html;
    if (state.view === 'grid') html = renderGrid();
    else if (state.view === 'firm') html = renderFirm();
    else if (state.view === 'doc') html = renderDoc();
    else if (state.view === 'reports') html = renderReports();
    else if (state.view === 'returns') html = renderReturns();
    else if (state.view === 'audit') html = renderAudit();
    else html = renderAbout();
    main.innerHTML = html;
    document.getElementById('overlay').innerHTML = renderOverlay();
  }

  function refocus() {
    var el = state.focus && document.getElementById(state.focus);
    if (el) {
      el.focus();
      if (el.setSelectionRange && el.value != null) {
        var n = el.value.length;
        try { el.setSelectionRange(n, n); } catch (err) { /* non-text input */ }
      }
    }
    state.focus = null;
  }

  // ---------------------------------------------------------------- events
  function applySet(name, value) {
    if (name === 'gridPeriod') state.gridPeriod = value;
    else if (name === 'returnPeriod') state.returnPeriod = value;
    else if (name === 'q') { state.q = value; state.focus = 'q'; }
    else if (name === 'pq') { state.pq = value; state.pi = 0; state.focus = 'overlaysearch'; }
    else if (name === 'books') state.books = value;
    else if (name === 'filing') state.filing = value;
    else if (name === 'firm' || name === 'overlay-firm') {
      state.firm = value;
      state.returnPeriod = returnPeriodsFor(value).slice(-1)[0];
      state.doc = null;
      if (state.view === 'doc') state.view = 'firm';
      if (name === 'overlay-firm') state.overlay = null;
    }
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-nav],[data-firm],[data-doc],[data-pin],[data-pinonly],[data-sort],[data-tab],[data-set],[data-overlayclose],[data-action],[data-run],[data-legendtab],[data-pi]') : null;
    if (!el) return;

    if (el.dataset.overlayclose) return closeOverlay();
    if (el.dataset.nav) return go(el.dataset.nav);
    if (el.dataset.firm) return openFirm(el.dataset.firm);
    if (el.dataset.doc) return openDoc(el.dataset.doc.split('|')[0], el.dataset.doc.split('|')[1]);
    if (el.dataset.pin) {
      var code = el.dataset.pin;
      if (state.pinned[code]) delete state.pinned[code];
      else state.pinned[code] = true;
      return render();
    }
    if (el.dataset.pinonly) {
      state.pinnedOnly = !state.pinnedOnly;
      return render();
    }
    if (el.dataset.sort) {
      if (state.sort === el.dataset.sort) state.dir = state.dir === 'asc' ? 'desc' : 'asc';
      else {
        state.sort = el.dataset.sort;
        state.dir = 'asc';
      }
      return render();
    }
    if (el.dataset.tab) {
      state.tab = el.dataset.tab;
      return render();
    }
    if (el.dataset.set) {
      applySet(el.dataset.set, el.dataset.value);
      if (state.overlay === 'switch') return render();
      state.overlay = null;
      return render();
    }
    if (el.dataset.legendtab) {
      state.legendTab = el.dataset.legendtab;
      return render();
    }
    if (el.dataset.run) {
      var b = BINDINGS.filter(function (x) { return x.id === el.dataset.run; })[0];
      state.overlay = null;
      if (b) b.run();
      return render();
    }
    if (el.dataset.pi != null) {
      var matches = paletteMatches();
      var entry = matches[Number(el.dataset.pi)];
      state.overlay = null;
      if (entry) entry.run();
      return render();
    }
    if (el.dataset.action) {
      var combo = el.dataset.action.split('.')[0];
      var binding = BINDINGS.filter(function (b) {
        return b.id === (combo === 'palette' ? 'go-to' : combo === 'switch' ? 'switch-to' : combo === 'legend' ? 'legend' : combo);
      })[0];
      if (binding) binding.run();
      return;
    }
  });

  function fieldEvent(e) {
    var key = e.target.dataset && e.target.dataset.change;
    if (!key) return;
    applySet(key, e.target.value);
    render();
  }
  document.addEventListener('change', fieldEvent);
  document.addEventListener('input', fieldEvent);

  document.addEventListener('keydown', function (e) {
    if (state.overlay !== 'palette') return;
    var matches = paletteMatches();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      state.pi = Math.min(matches.length - 1, state.pi + 1);
      state.focus = 'overlaysearch';
      render();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      state.pi = Math.max(0, state.pi - 1);
      state.focus = 'overlaysearch';
      render();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      var entry = matches[state.pi];
      state.overlay = null;
      if (entry) entry.run();
      render();
    }
  });

  render();
})();
