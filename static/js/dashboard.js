/**
 * QuoteFlow AI — Dashboard & Quotations Library Controller
 */
(function () {
  'use strict';

  const isListPage = document.body.getAttribute('data-page') === 'quotations';
  let statusFilter = 'ALL';
  let currencyFilter = 'ALL';
  let searchQuery = '';
  let sortMode = 'newest';
  let viewMode = 'table';

  function init() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('q')) {
      searchQuery = params.get('q');
      const input = document.getElementById('tableSearchInput');
      if (input) input.value = searchQuery;
    }

    const dashAiBtn = document.getElementById('dashOpenAiBtn');
    if (dashAiBtn) {
      dashAiBtn.addEventListener('click', function () {
        if (window.QuoteAIChat) window.QuoteAIChat.open();
      });
    }

    const pills = document.querySelectorAll('#statusFilterPills .filter-pill');
    pills.forEach(function (pill) {
      pill.addEventListener('click', function () {
        pills.forEach(function (p) { p.classList.remove('active'); });
        pill.classList.add('active');
        statusFilter = pill.getAttribute('data-status') || 'ALL';
        render();
      });
    });

    const searchInput = document.getElementById('tableSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        searchQuery = searchInput.value.trim().toLowerCase();
        render();
      });
    }

    const currencySelect = document.getElementById('currencyFilterSelect');
    if (currencySelect) {
      currencySelect.addEventListener('change', function () {
        currencyFilter = currencySelect.value;
        render();
      });
    }

    const sortSelect = document.getElementById('sortSelect');
    if (sortSelect) {
      sortSelect.addEventListener('change', function () {
        sortMode = sortSelect.value;
        render();
      });
    }

    const viewTableBtn = document.getElementById('viewTableBtn');
    const viewGridBtn = document.getElementById('viewGridBtn');
    if (viewTableBtn && viewGridBtn) {
      viewTableBtn.addEventListener('click', function () {
        viewMode = 'table';
        viewTableBtn.classList.add('active');
        viewGridBtn.classList.remove('active');
        render();
      });
      viewGridBtn.addEventListener('click', function () {
        viewMode = 'grid';
        viewGridBtn.classList.add('active');
        viewTableBtn.classList.remove('active');
        render();
      });
    }

    window.addEventListener('quotation:updated', render);
    render();
  }

  function getFiltered() {
    const all = QuoteStore.getQuotations().slice();
    const filtered = all.filter(function (q) {
      if (statusFilter !== 'ALL' && (q.status || 'DRAFT').toUpperCase() !== statusFilter) return false;
      if (currencyFilter !== 'ALL' && q.currency !== currencyFilter) return false;
      if (searchQuery) {
        const hay = [
          q.number,
          q.reference,
          q.client && q.client.name,
          q.client && q.client.contactPerson,
          q.client && q.client.email,
          q.templateId
        ].join(' ').toLowerCase();
        if (!hay.includes(searchQuery)) return false;
      }
      return true;
    });

    filtered.sort(function (a, b) {
      if (sortMode === 'oldest') return (a.issueDate || '').localeCompare(b.issueDate || '');
      if (sortMode === 'amount_desc') return QuoteStore.calcTotals(b.items).grandTotal - QuoteStore.calcTotals(a.items).grandTotal;
      if (sortMode === 'amount_asc') return QuoteStore.calcTotals(a.items).grandTotal - QuoteStore.calcTotals(b.items).grandTotal;
      if (sortMode === 'valid_soon') return (a.validUntil || '').localeCompare(b.validUntil || '');
      return (b.issueDate || '').localeCompare(a.issueDate || '');
    });

    return filtered;
  }

  function updateKPIs() {
    const stats = QuoteStore.getStats();
    const cp = QuoteStore.getCompanyProfile();
    const welcomeEl = document.getElementById('welcomeUserFirst');
    if (welcomeEl && cp.userName) welcomeEl.textContent = cp.userName.split(' ')[0];

    const setTxt = function (id, val) {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setTxt('kpiTotal', stats.total);
    setTxt('kpiDraft', stats.draft);
    setTxt('kpiSent', stats.sent);
    setTxt('kpiAccepted', stats.accepted);
    setTxt('kpiRejectedMeta', stats.rejected + ' rejected');
    setTxt('dashDefaultCurrency', cp.defaultCurrency || 'USD');

    const decided = stats.accepted + stats.rejected;
    const winRate = decided > 0 ? Math.round((stats.accepted / decided) * 100) : (stats.total > 0 ? Math.round((stats.accepted / stats.total) * 100) : 0);
    setTxt('kpiWinRateBadge', winRate + '% win');

    const currencies = new Set(QuoteStore.getQuotations().map(function (q) { return q.currency; }));
    setTxt('kpiTotalMeta', 'Across ' + (currencies.size || 1) + (currencies.size === 1 ? ' currency' : ' currencies'));

    // Pill counts
    ['ALL', 'DRAFT', 'SENT', 'ACCEPTED', 'REJECTED'].forEach(function (st) {
      const el = document.querySelector('[data-count="' + st + '"]');
      if (!el) return;
      if (st === 'ALL') el.textContent = stats.total;
      else el.textContent = stats[st.toLowerCase()] || 0;
    });

    // Pipeline distribution bars
    const barsEl = document.getElementById('dashPipelineBars');
    if (barsEl) {
      const total = stats.total || 1;
      const rows = [
        { label: 'Draft', count: stats.draft, color: '#94a3b8' },
        { label: 'Sent', count: stats.sent, color: '#4f46e5' },
        { label: 'Accepted', count: stats.accepted, color: '#10b981' },
        { label: 'Rejected', count: stats.rejected, color: '#f43f5e' }
      ];
      barsEl.innerHTML = rows.map(function (r) {
        const pct = Math.round((r.count / total) * 100);
        return (
          '<div>' +
            '<div class="d-flex justify-content-between small mb-1">' +
              '<span class="fw-medium text-secondary">' + r.label + '</span>' +
              '<span class="fw-bold tabular-nums">' + r.count + ' <span class="text-muted fw-normal">(' + pct + '%)</span></span>' +
            '</div>' +
            '<div style="height:6px;background:#eef0f6;border-radius:999px;overflow:hidden;">' +
              '<div style="width:' + pct + '%;height:100%;background:' + r.color + ';border-radius:999px;transition:width 0.3s ease;"></div>' +
            '</div>' +
          '</div>'
        );
      }).join('');
    }
  }

  function renderActions(q) {
    const id = encodeURIComponent(q.id);
    return (
      '<div class="d-inline-flex align-items-center gap-1 justify-content-end">' +
        '<a href="/quotations/preview/?id=' + id + '" class="icon-btn" title="Preview A4 & PDF" aria-label="Preview"><i class="bi bi-eye"></i></a>' +
        '<a href="/quotations/edit/?id=' + id + '" class="icon-btn" title="Edit quotation" aria-label="Edit"><i class="bi bi-pencil"></i></a>' +
        '<div class="dropdown">' +
          '<button type="button" class="icon-btn" data-bs-toggle="dropdown" aria-expanded="false" aria-label="More actions"><i class="bi bi-three-dots-vertical"></i></button>' +
          '<ul class="dropdown-menu dropdown-menu-end shadow-sm border" style="border-radius:11px;font-size:13px;">' +
            '<li><a class="dropdown-item" href="/quotations/preview/?id=' + id + '"><i class="bi bi-file-earmark-pdf me-2 text-primary"></i>Preview / Download PDF</a></li>' +
            '<li><a class="dropdown-item" href="/quotations/edit/?id=' + id + '"><i class="bi bi-pencil-square me-2"></i>Reopen &amp; Edit</a></li>' +
            '<li><button class="dropdown-item" type="button" data-action="duplicate" data-id="' + QuoteStore.escapeHtml(q.id) + '"><i class="bi bi-copy me-2"></i>Duplicate</button></li>' +
            '<li><hr class="dropdown-divider"></li>' +
            '<li class="dropdown-header small text-uppercase">Mark Status</li>' +
            '<li><button class="dropdown-item" type="button" data-action="status" data-status="SENT" data-id="' + QuoteStore.escapeHtml(q.id) + '"><i class="bi bi-send me-2 text-primary"></i>Mark as Sent</button></li>' +
            '<li><button class="dropdown-item" type="button" data-action="status" data-status="ACCEPTED" data-id="' + QuoteStore.escapeHtml(q.id) + '"><i class="bi bi-check-circle me-2 text-success"></i>Mark as Accepted</button></li>' +
            '<li><button class="dropdown-item" type="button" data-action="status" data-status="REJECTED" data-id="' + QuoteStore.escapeHtml(q.id) + '"><i class="bi bi-x-circle me-2 text-danger"></i>Mark as Rejected</button></li>' +
            '<li><hr class="dropdown-divider"></li>' +
            '<li><button class="dropdown-item text-danger" type="button" data-action="delete" data-id="' + QuoteStore.escapeHtml(q.id) + '"><i class="bi bi-trash3 me-2"></i>Delete</button></li>' +
          '</ul>' +
        '</div>' +
      '</div>'
    );
  }

  function bindRowActions(container) {
    container.querySelectorAll('[data-action]').forEach(function (btn) {
      btn.addEventListener('click', async function (e) {
        e.preventDefault();
        const action = btn.getAttribute('data-action');
        const id = btn.getAttribute('data-id');
        if (action === 'duplicate') {
          const copy = QuoteStore.duplicateQuotation(id);
          if (copy) AppUI.toast('Duplicated as ' + copy.number + ' (Draft).', 'success');
        } else if (action === 'status') {
          const newStatus = btn.getAttribute('data-status');
          QuoteStore.setQuotationStatus(id, newStatus);
          AppUI.toast('Quotation ' + id + ' marked as ' + newStatus + '.', 'success');
        } else if (action === 'delete') {
          const ok = await AppUI.confirm({
            title: 'Delete quotation?',
            message: 'Are you sure you want to permanently remove ' + id + ' from local demo storage?',
            confirmText: 'Delete'
          });
          if (ok) {
            QuoteStore.deleteQuotation(id);
            AppUI.toast('Quotation ' + id + ' deleted.', 'info');
          }
        }
      });
    });
  }

  function render() {
    updateKPIs();
    const list = getFiltered();
    const tbody = document.getElementById('quotationsTableBody');
    const gridBody = document.getElementById('quotationsGridBody');
    const tableWrap = document.getElementById('tableViewWrap');
    const gridWrap = document.getElementById('gridViewWrap');
    const summaryEl = document.getElementById('tableResultSummary');

    if (summaryEl) {
      summaryEl.textContent = 'Showing ' + list.length + (list.length === 1 ? ' quotation' : ' quotations');
    }

    if (isListPage && tableWrap && gridWrap) {
      tableWrap.classList.toggle('d-none', viewMode !== 'table');
      gridWrap.classList.toggle('d-none', viewMode !== 'grid');
    }

    if (!list.length) {
      const cols = isListPage ? 8 : 7;
      if (tbody) {
        tbody.innerHTML =
          '<tr><td colspan="' + cols + '">' +
            '<div class="empty-state">' +
              '<div class="empty-state-icon"><i class="bi bi-file-earmark-x"></i></div>' +
              '<h6 class="fw-bold text-dark">No quotations match your filters</h6>' +
              '<p class="small mb-3">Try clearing your search or create a brand new quotation.</p>' +
              '<a href="/quotations/create/?new=1" class="btn btn-sm btn-primary-saas"><i class="bi bi-plus-lg"></i>Create Quotation</a>' +
            '</div>' +
          '</td></tr>';
      }
      if (gridBody) {
        gridBody.innerHTML = '<div class="col-12"><div class="empty-state"><h6 class="fw-bold text-dark">No quotations found</h6></div></div>';
      }
      return;
    }

    const esc = QuoteStore.escapeHtml;
    if (tbody) {
      tbody.innerHTML = list.map(function (q) {
        const totals = QuoteStore.calcTotals(q.items);
        const tpl = QuoteStore.getTemplateById(q.templateId);
        return (
          '<tr>' +
            '<td><a href="/quotations/preview/?id=' + encodeURIComponent(q.id) + '" class="quote-number-link">' + esc(q.number) + '</a></td>' +
            '<td>' +
              '<div class="fw-semibold text-dark">' + esc((q.client && q.client.name) || 'Untitled Client') + '</div>' +
              '<div class="small text-muted">' + esc((q.client && q.client.contactPerson) || q.reference || '') + '</div>' +
            '</td>' +
            (isListPage ? '<td><span class="badge bg-light text-secondary border fw-semibold">' + esc(tpl.name) + '</span></td>' : '') +
            '<td class="text-nowrap">' + QuoteStore.formatDate(q.issueDate) + '</td>' +
            '<td class="text-nowrap">' + QuoteStore.formatDate(q.validUntil) + '</td>' +
            '<td class="text-end fw-bold tabular-nums text-nowrap">' + QuoteStore.formatMoney(totals.grandTotal, q.currency) + '</td>' +
            '<td>' + AppUI.statusBadge(q.status) + '</td>' +
            '<td class="text-end">' + renderActions(q) + '</td>' +
          '</tr>'
        );
      }).join('');
      bindRowActions(tbody);
    }

    if (gridBody) {
      gridBody.innerHTML = list.map(function (q) {
        const totals = QuoteStore.calcTotals(q.items);
        const tpl = QuoteStore.getTemplateById(q.templateId);
        return (
          '<div class="col-md-6 col-xl-4">' +
            '<div class="saas-card saas-card-hover p-3 h-100 d-flex flex-column">' +
              '<div class="d-flex justify-content-between align-items-start gap-2 mb-2">' +
                '<a href="/quotations/preview/?id=' + encodeURIComponent(q.id) + '" class="quote-number-link">' + esc(q.number) + '</a>' +
                AppUI.statusBadge(q.status) +
              '</div>' +
              '<div class="fw-bold text-dark fs-6 mb-1">' + esc((q.client && q.client.name) || 'Untitled Client') + '</div>' +
              '<div class="small text-muted mb-3">' + esc((q.client && q.client.contactPerson) || 'No contact person') + ' &bull; ' + esc(tpl.name) + ' template</div>' +
              '<div class="mt-auto pt-3 border-top d-flex justify-content-between align-items-end">' +
                '<div>' +
                  '<div class="small text-muted" style="font-size:11px;">Grand Total</div>' +
                  '<div class="fw-bold fs-5 tabular-nums text-primary">' + QuoteStore.formatMoney(totals.grandTotal, q.currency) + '</div>' +
                '</div>' +
                '<div class="d-flex gap-1">' +
                  '<a href="/quotations/edit/?id=' + encodeURIComponent(q.id) + '" class="btn btn-sm btn-outline-saas">Edit</a>' +
                  '<a href="/quotations/preview/?id=' + encodeURIComponent(q.id) + '" class="btn btn-sm btn-soft-primary">Preview</a>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>'
        );
      }).join('');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
