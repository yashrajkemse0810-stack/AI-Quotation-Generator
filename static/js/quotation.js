/**
 * QuoteFlow AI — Screen 2: Create Quotation Form Controller
 * Dynamic line items, add/remove/duplicate/drag+button reorder, live calculations,
 * client & company prefill, form validation, and localStorage draft persistence.
 */
(function () {
  'use strict';

  let currentQuotation = null;
  let dragSrcIndex = null;

  function init() {
    AppUI.updateStepper(1);

    const params = new URLSearchParams(window.location.search);
    const isNew = params.get('new') === '1';
    const clientParam = params.get('client');
    const idParam = params.get('id');

    if (idParam && QuoteStore.getQuotation(idParam)) {
      currentQuotation = JSON.parse(JSON.stringify(QuoteStore.getQuotation(idParam)));
      QuoteStore.setActiveQuotationId(currentQuotation.id);
    } else if (isNew || clientParam) {
      let preClient = null;
      if (clientParam) {
        preClient = QuoteStore.getClients().find(function (c) { return c.id === clientParam; }) || null;
      }
      currentQuotation = QuoteStore.createBlankQuotation(preClient);
    } else {
      const active = QuoteStore.getActiveQuotation();
      currentQuotation = active ? JSON.parse(JSON.stringify(active)) : QuoteStore.createBlankQuotation();
    }

    populateClientSelect();
    populateForm();
    bindEvents();
    recalcSummary();

    window.addEventListener('quotation:updated', function (e) {
      // Sync live when AI assistant edits the quotation
      if (e.detail && e.detail.source === 'ai') {
        const refreshed = QuoteStore.getQuotation(currentQuotation.id);
        if (refreshed) {
          currentQuotation = JSON.parse(JSON.stringify(refreshed));
          populateForm();
          recalcSummary();
        }
      }
    });
  }

  function populateClientSelect() {
    const sel = document.getElementById('clientQuickSelect');
    if (!sel) return;
    const clients = QuoteStore.getClients();
    sel.innerHTML = '<option value="">Quick-fill saved client...</option>' +
      clients.map(function (c) {
        return '<option value="' + QuoteStore.escapeHtml(c.id) + '">' + QuoteStore.escapeHtml(c.name) + '</option>';
      }).join('');
  }

  function setVal(id, val) {
    const el = document.getElementById(id);
    if (el) el.value = val !== undefined && val !== null ? val : '';
  }

  function getVal(id) {
    const el = document.getElementById(id);
    return el ? el.value : '';
  }

  function populateForm() {
    const q = currentQuotation;
    setVal('quoteNumber', q.number);
    setVal('issueDate', q.issueDate || QuoteStore.todayISO());
    setVal('validUntil', q.validUntil || QuoteStore.addDaysISO(QuoteStore.todayISO(), 30));
    setVal('currency', q.currency || 'USD');
    setVal('reference', q.reference);

    const comp = q.company || {};
    setVal('companyName', comp.name);
    setVal('companyAddress', comp.address);
    setVal('companyEmail', comp.email);
    setVal('companyPhone', comp.phone);
    setVal('companyTaxId', comp.taxId);

    const cli = q.client || {};
    setVal('clientName', cli.name);
    setVal('clientContact', cli.contactPerson);
    setVal('clientAddress', cli.address);
    setVal('clientEmail', cli.email);
    setVal('clientPhone', cli.phone);

    setVal('paymentTerms', q.paymentTerms);
    setVal('deliveryTimeline', q.deliveryTimeline);
    setVal('additionalNotes', q.notes);
    setVal('termsConditions', q.terms);

    const statusBadge = document.getElementById('formStatusBadge');
    if (statusBadge) {
      statusBadge.outerHTML = AppUI.statusBadge(q.status || 'DRAFT').replace('class="status-badge', 'id="formStatusBadge" class="status-badge');
    }

    renderLineItems();
  }

  function readFormIntoModel() {
    const q = currentQuotation;
    const newNumber = getVal('quoteNumber').trim();
    q.number = newNumber || q.number;
    if (!QuoteStore.getQuotation(q.id)) {
      q.id = q.number;
    }
    q.issueDate = getVal('issueDate');
    q.validUntil = getVal('validUntil');
    q.currency = getVal('currency') || 'USD';
    q.reference = getVal('reference').trim();

    q.company = {
      name: getVal('companyName').trim(),
      address: getVal('companyAddress').trim(),
      email: getVal('companyEmail').trim(),
      phone: getVal('companyPhone').trim(),
      taxId: getVal('companyTaxId').trim()
    };

    q.client = {
      id: (q.client && q.client.id) || '',
      name: getVal('clientName').trim(),
      contactPerson: getVal('clientContact').trim(),
      address: getVal('clientAddress').trim(),
      email: getVal('clientEmail').trim(),
      phone: getVal('clientPhone').trim()
    };

    q.paymentTerms = getVal('paymentTerms').trim();
    q.deliveryTimeline = getVal('deliveryTimeline').trim();
    q.notes = getVal('additionalNotes').trim();
    q.terms = getVal('termsConditions').trim();
    return q;
  }

  function renderLineItems() {
    const tbody = document.getElementById('lineItemsBody');
    if (!tbody) return;
    const items = currentQuotation.items || [];
    const cur = getVal('currency') || currentQuotation.currency || 'USD';
    const esc = QuoteStore.escapeHtml;

    if (!items.length) {
      tbody.innerHTML =
        '<tr><td colspan="8" class="text-center py-4 text-muted">' +
          'No line items yet. Click <strong>Add Item</strong> to start building your quotation.' +
        '</td></tr>';
      return;
    }

    tbody.innerHTML = items.map(function (it, idx) {
      const c = QuoteStore.calcLine(it);
      return (
        '<tr class="line-item-row" draggable="true" data-index="' + idx + '">' +
          '<td class="text-center">' +
            '<span class="drag-handle" title="Drag to reorder"><i class="bi bi-grip-vertical"></i></span>' +
            '<div class="small text-muted fw-semibold" style="font-size:10.5px;">' + (idx + 1) + '</div>' +
          '</td>' +
          '<td>' +
            '<input type="text" required class="form-control form-control-sm item-field" data-field="description" data-index="' + idx + '" value="' + esc(it.description) + '" placeholder="Describe product or service...">' +
          '</td>' +
          '<td>' +
            '<input type="number" class="form-control form-control-sm text-center tabular-nums item-field" data-field="quantity" data-index="' + idx + '" value="' + (it.quantity ?? 1) + '" min="0.001" required step="any">' +
          '</td>' +
          '<td>' +
            '<input type="number" class="form-control form-control-sm text-end tabular-nums item-field" data-field="unitPrice" data-index="' + idx + '" value="' + (it.unitPrice ?? 0) + '" min="0" required step="0.01">' +
          '</td>' +
          '<td>' +
            '<input type="number" class="form-control form-control-sm text-end tabular-nums item-field" data-field="discountPct" data-index="' + idx + '" value="' + (it.discountPct ?? 0) + '" min="0" max="100" step="0.1">' +
          '</td>' +
          '<td>' +
            '<input type="number" class="form-control form-control-sm text-end tabular-nums item-field" data-field="taxPct" data-index="' + idx + '" value="' + (it.taxPct ?? 0) + '" min="0" max="100" step="0.1">' +
          '</td>' +
          '<td class="line-total-cell">' +
            '<div class="line-total-val">' + QuoteStore.formatMoney(c.total, cur) + '</div>' +
            '<div class="line-total-breakdown">Tax: ' + QuoteStore.formatMoney(c.taxAmount, cur) + '</div>' +
          '</td>' +
          '<td class="text-end text-nowrap">' +
            '<div class="d-inline-flex align-items-center gap-1">' +
              '<button type="button" class="icon-btn" style="width:28px;height:28px;" data-row-action="up" data-index="' + idx + '" title="Move up" ' + (idx === 0 ? 'disabled' : '') + '><i class="bi bi-arrow-up"></i></button>' +
              '<button type="button" class="icon-btn" style="width:28px;height:28px;" data-row-action="down" data-index="' + idx + '" title="Move down" ' + (idx === items.length - 1 ? 'disabled' : '') + '><i class="bi bi-arrow-down"></i></button>' +
              '<button type="button" class="icon-btn" style="width:28px;height:28px;" data-row-action="duplicate" data-index="' + idx + '" title="Duplicate item"><i class="bi bi-copy"></i></button>' +
              '<button type="button" class="icon-btn text-danger" style="width:28px;height:28px;" data-row-action="remove" data-index="' + idx + '" title="Remove item"><i class="bi bi-trash3"></i></button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    bindLineItemRowEvents();
  }

  function bindLineItemRowEvents() {
    const tbody = document.getElementById('lineItemsBody');
    if (!tbody) return;

    tbody.querySelectorAll('.item-field').forEach(function (input) {
      input.addEventListener('input', function () {
        const idx = Number(input.getAttribute('data-index'));
        const field = input.getAttribute('data-field');
        const item = currentQuotation.items[idx];
        if (!item) return;
        item[field] = field === 'description' ? input.value : Number(input.value) || 0;

        // Fast inline row total update without rebuilding DOM / losing focus
        const row = input.closest('tr');
        const cur = getVal('currency') || 'USD';
        const c = QuoteStore.calcLine(item);
        const totalVal = row.querySelector('.line-total-val');
        const breakdown = row.querySelector('.line-total-breakdown');
        if (totalVal) totalVal.textContent = QuoteStore.formatMoney(c.total, cur);
        if (breakdown) breakdown.textContent = 'Tax: ' + QuoteStore.formatMoney(c.taxAmount, cur);
        recalcSummary();
      });
    });

    tbody.querySelectorAll('[data-row-action]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const idx = Number(btn.getAttribute('data-index'));
        const action = btn.getAttribute('data-row-action');
        const items = currentQuotation.items;

        if (action === 'duplicate') {
          const clone = Object.assign({}, items[idx], { id: QuoteStore.uid('li') });
          items.splice(idx + 1, 0, clone);
          renderLineItems();
          recalcSummary();
          AppUI.toast('Line item duplicated.', 'info');
        } else if (action === 'remove') {
          if (items.length <= 1) {
            AppUI.toast('A quotation needs at least one line item.', 'warning');
            return;
          }
          items.splice(idx, 1);
          renderLineItems();
          recalcSummary();
        } else if (action === 'up' && idx > 0) {
          const tmp = items[idx - 1];
          items[idx - 1] = items[idx];
          items[idx] = tmp;
          renderLineItems();
        } else if (action === 'down' && idx < items.length - 1) {
          const tmp = items[idx + 1];
          items[idx + 1] = items[idx];
          items[idx] = tmp;
          renderLineItems();
        }
      });
    });

    // Drag and drop reordering
    tbody.querySelectorAll('.line-item-row').forEach(function (row) {
      row.addEventListener('dragstart', function (e) {
        dragSrcIndex = Number(row.getAttribute('data-index'));
        row.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(dragSrcIndex));
      });
      row.addEventListener('dragend', function () {
        row.classList.remove('dragging');
        tbody.querySelectorAll('.drag-over').forEach(function (r) { r.classList.remove('drag-over'); });
      });
      row.addEventListener('dragover', function (e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        row.classList.add('drag-over');
      });
      row.addEventListener('dragleave', function () {
        row.classList.remove('drag-over');
      });
      row.addEventListener('drop', function (e) {
        e.preventDefault();
        row.classList.remove('drag-over');
        const targetIndex = Number(row.getAttribute('data-index'));
        if (dragSrcIndex === null || dragSrcIndex === targetIndex) return;
        const moved = currentQuotation.items.splice(dragSrcIndex, 1)[0];
        currentQuotation.items.splice(targetIndex, 0, moved);
        dragSrcIndex = null;
        renderLineItems();
        recalcSummary();
      });
    });
  }

  function recalcSummary() {
    const cur = getVal('currency') || currentQuotation.currency || 'USD';
    const t = QuoteStore.calcTotals(currentQuotation.items);
    const fmt = QuoteStore.formatMoney;
    const set = function (id, txt) {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    set('summarySubtotal', fmt(t.subtotal, cur));
    set('summaryDiscount', '−' + fmt(t.discountTotal, cur));
    set('summaryTaxable', fmt(t.taxableTotal, cur));
    set('summaryTax', fmt(t.taxTotal, cur));
    set('summaryGrandTotal', fmt(t.grandTotal, cur));
    set('stickyGrandTotal', fmt(t.grandTotal, cur));
  }

  function addItem() {
    const defaultTax = Number(QuoteStore.getCompanyProfile().defaultTaxPct) || 0;
    currentQuotation.items.push({
      id: QuoteStore.uid('li'),
      description: '',
      quantity: 1,
      unitPrice: 0,
      discountPct: 0,
      taxPct: defaultTax
    });
    renderLineItems();
    recalcSummary();
    const inputs = document.querySelectorAll('#lineItemsBody .item-field[data-field="description"]');
    if (inputs.length) inputs[inputs.length - 1].focus();
  }

  function validateForm() {
    readFormIntoModel();
    const form = document.getElementById('quotationForm');
    const q = currentQuotation;
    let valid = true;

    const validUntilEl = document.getElementById('validUntil');
    if (q.issueDate && q.validUntil && q.validUntil < q.issueDate) {
      validUntilEl.setCustomValidity('Due date cannot be before issue date.');
      valid = false;
    } else {
      validUntilEl.setCustomValidity('');
    }

    if (!form.checkValidity()) {
      valid = false;
    }

    form.classList.add('was-validated');

    const hasValidLine = q.items.some(function (it) {
      return it.description && it.description.trim() && Number(it.quantity) > 0 && Number(it.unitPrice) >= 0 &&
        Number(it.discountPct) >= 0 && Number(it.discountPct) <= 100 && Number(it.taxPct) >= 0 && Number(it.taxPct) <= 100;
    });
    if (!hasValidLine) {
      AppUI.toast('Add at least one complete line item with a description and quantity greater than zero.', 'warning', 'Line items incomplete');
      valid = false;
    }

    if (!valid) {
      AppUI.toast('Please complete the highlighted required fields.', 'error', 'Validation Error');
      const firstInvalid = form.querySelector(':invalid');
      if (firstInvalid) firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    return valid;
  }

  async function saveDraft(silent) {
    readFormIntoModel();
    const saved = await QuotationAPI.createQuotation(currentQuotation);
    if (saved) {
      currentQuotation.id = saved.id;
      const indicator = document.getElementById('draftSavedIndicator');
      if (indicator) {
        indicator.innerHTML = '<i class="bi bi-check-circle-fill me-1 text-success"></i>Saved at ' +
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
      if (!silent) AppUI.toast('Draft ' + saved.number + ' saved locally.', 'success');
    }
    return saved;
  }

  const TERMS_LIBRARY_KEY = 'quoteflow_terms_library_v1';

  function getTermsLibrary() {
    try { const data = JSON.parse(localStorage.getItem(TERMS_LIBRARY_KEY) || '[]'); return Array.isArray(data) ? data : []; }
    catch (_) { return []; }
  }

  function renderTermsLibrary() {
    const select = document.getElementById('termsLibrarySelect');
    if (!select) return;
    const selected = select.value;
    const entries = getTermsLibrary();
    select.innerHTML = '<option value="">Saved terms library...</option>' + entries.map(function (entry) {
      return '<option value="' + QuoteStore.escapeHtml(entry.id) + '">' + QuoteStore.escapeHtml(entry.name) + '</option>';
    }).join('');
    if (entries.some(function (entry) { return entry.id === selected; })) select.value = selected;
  }

  function bindEvents() {
    document.getElementById('addLineItemBtn').addEventListener('click', addItem);
    document.getElementById('addLineItemBottomBtn').addEventListener('click', addItem);

    document.getElementById('currency').addEventListener('change', function () {
      currentQuotation.currency = getVal('currency');
      renderLineItems();
      recalcSummary();
    });

    document.getElementById('regenNumberBtn').addEventListener('click', function () {
      const next = QuoteStore.generateNextNumber();
      setVal('quoteNumber', next);
      currentQuotation.number = next;
      AppUI.toast('Generated new quotation number: ' + next, 'info');
    });

    document.getElementById('prefillCompanyBtn').addEventListener('click', function () {
      const cp = QuoteStore.getCompanyProfile();
      setVal('companyName', cp.name);
      setVal('companyAddress', cp.address);
      setVal('companyEmail', cp.email);
      setVal('companyPhone', cp.phone);
      setVal('companyTaxId', cp.taxId);
      AppUI.toast('Company details prefilled from Company Profile.', 'success');
    });

    document.getElementById('restoreDefaultTermsBtn').addEventListener('click', function () {
      const cp = QuoteStore.getCompanyProfile();
      setVal('paymentTerms', cp.defaultPaymentTerms);
      setVal('deliveryTimeline', cp.defaultDeliveryTimeline);
      setVal('additionalNotes', cp.defaultNotes);
      setVal('termsConditions', cp.defaultTerms);
      AppUI.toast('Default notes & terms restored.', 'info');
    });

    renderTermsLibrary();
    document.getElementById('saveTermsBtn').addEventListener('click', function () {
      const content = getVal('termsConditions').trim();
      if (!content) { AppUI.toast('Enter terms and conditions before saving them.', 'warning'); return; }
      const name = window.prompt('Name these reusable terms:', 'Standard Terms');
      if (!name || !name.trim()) return;
      const entries = getTermsLibrary();
      entries.push({ id: QuoteStore.uid('terms'), name: name.trim(), content: content, updatedAt: new Date().toISOString() });
      localStorage.setItem(TERMS_LIBRARY_KEY, JSON.stringify(entries));
      renderTermsLibrary();
      AppUI.toast('Terms saved to your reusable library.', 'success');
    });
    document.getElementById('loadTermsBtn').addEventListener('click', function () {
      const id = document.getElementById('termsLibrarySelect').value;
      const entry = getTermsLibrary().find(function (item) { return item.id === id; });
      if (!entry) { AppUI.toast('Choose saved terms to load.', 'warning'); return; }
      setVal('termsConditions', entry.content);
      AppUI.toast('Loaded: ' + entry.name, 'success');
    });

    document.getElementById('clientQuickSelect').addEventListener('change', function () {
      const cid = this.value;
      if (!cid) return;
      const client = QuoteStore.getClients().find(function (c) { return c.id === cid; });
      if (client) {
        currentQuotation.client = Object.assign({}, client);
        setVal('clientName', client.name);
        setVal('clientContact', client.contactPerson);
        setVal('clientAddress', client.address);
        setVal('clientEmail', client.email);
        setVal('clientPhone', client.phone);
        AppUI.toast('Prefilled client: ' + client.name, 'success');
      }
    });

    document.getElementById('issueDate').addEventListener('change', function () {
      const days = Number(QuoteStore.getCompanyProfile().defaultValidityDays) || 30;
      if (!getVal('validUntil') || getVal('validUntil') < getVal('issueDate')) {
        setVal('validUntil', QuoteStore.addDaysISO(getVal('issueDate'), days));
      }
    });

    document.getElementById('saveDraftBtn').addEventListener('click', function () {
      saveDraft(false);
    });

    document.getElementById('formOpenAiBtn').addEventListener('click', async function () {
      // Save current edits first so AI operates on latest form state
      await saveDraft(true);
      if (window.QuoteAIChat) window.QuoteAIChat.open();
    });

    document.getElementById('quotationForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!validateForm()) return;
      const saved = await saveDraft(true);
      if (saved) {
        window.location.href = '/quotations/templates/?id=' + encodeURIComponent(saved.id);
      }
    });

    // Save button in stepper links before leaving
    document.querySelectorAll('#workflowStepper .step-item').forEach(function (link) {
      link.addEventListener('click', async function (e) {
        const href = link.getAttribute('href');
        if (href.includes('/create/')) return;
        e.preventDefault();
        const saved = await saveDraft(true);
        if (saved) {
          window.location.href = href + '?id=' + encodeURIComponent(saved.id);
        } else {
          window.location.href = href;
        }
      });
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
