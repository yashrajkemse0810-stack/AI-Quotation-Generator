/**
 * QuoteFlow AI — Screen 6: Post-Submission Editing Controller
 * Allows reopening any submitted or draft quotation, editing all key fields,
 * switching templates, seeing instant live A4 preview updates, saving changes,
 * and exporting an updated PDF.
 */
(function () {
  'use strict';

  let draft = null;
  let dirty = false;

  function setVal(id, val) {
    const el = document.getElementById(id);
    if (el) el.value = val !== undefined && val !== null ? val : '';
  }
  function getVal(id) {
    const el = document.getElementById(id);
    return el ? el.value : '';
  }

  function init() {
    const active = QuoteStore.getActiveQuotation();
    if (!active) {
      draft = QuoteStore.createBlankQuotation();
      QuoteStore.upsertQuotation(draft, { silent: true });
    } else {
      draft = JSON.parse(JSON.stringify(active));
    }

    populateQuoteSwitcher();
    populateFields();
    renderLineItems();
    updateLivePreview();
    bindEvents();
    requestAnimationFrame(scaleLivePreview);

    window.addEventListener('resize', scaleLivePreview);
    window.addEventListener('quotation:updated', function (e) {
      if (e.detail && e.detail.source === 'ai') {
        const refreshed = QuoteStore.getQuotation(draft.id);
        if (refreshed) {
          draft = JSON.parse(JSON.stringify(refreshed));
          populateFields();
          renderLineItems();
          updateLivePreview();
          setDirty(false);
        }
      }
    });
  }

  function populateQuoteSwitcher() {
    const sel = document.getElementById('editQuoteSwitcher');
    if (!sel) return;
    sel.innerHTML = QuoteStore.getQuotations().map(function (q) {
      return '<option value="' + QuoteStore.escapeHtml(q.id) + '" ' + (q.id === draft.id ? 'selected' : '') + '>' +
        QuoteStore.escapeHtml(q.number + ' (' + q.status + ')') + '</option>';
    }).join('');
    sel.addEventListener('change', function () {
      window.location.href = '/quotations/edit/?id=' + encodeURIComponent(sel.value);
    });
  }

  function populateFields() {
    document.getElementById('editHeading').textContent = 'Edit ' + draft.number;
    document.getElementById('editStatusBadge').innerHTML = AppUI.statusBadge(draft.status);
    document.getElementById('editFullPreviewLink').href = '/quotations/preview/?id=' + encodeURIComponent(draft.id);
    document.getElementById('revisionNotice').classList.toggle('d-none', draft.status !== 'SENT' && draft.status !== 'ACCEPTED');

    setVal('eIssueDate', draft.issueDate);
    setVal('eValidUntil', draft.validUntil);
    setVal('eCurrency', draft.currency || 'USD');
    setVal('eReference', draft.reference);
    setVal('eTemplate', draft.templateId || 'modern');
    setVal('eStatus', draft.status || 'DRAFT');

    const cli = draft.client || {};
    setVal('eClientName', cli.name);
    setVal('eClientContact', cli.contactPerson);
    setVal('eClientEmail', cli.email);
    setVal('eClientPhone', cli.phone);
    setVal('eClientAddress', cli.address);

    setVal('ePaymentTerms', draft.paymentTerms);
    setVal('eDelivery', draft.deliveryTimeline);
    setVal('eNotes', draft.notes);
    setVal('eTerms', draft.terms);
  }

  function syncFromFields() {
    draft.issueDate = getVal('eIssueDate');
    draft.validUntil = getVal('eValidUntil');
    draft.currency = getVal('eCurrency') || 'USD';
    draft.reference = getVal('eReference').trim();
    draft.templateId = getVal('eTemplate') || 'modern';
    draft.status = getVal('eStatus') || 'DRAFT';

    draft.client = Object.assign({}, draft.client, {
      name: getVal('eClientName').trim(),
      contactPerson: getVal('eClientContact').trim(),
      email: getVal('eClientEmail').trim(),
      phone: getVal('eClientPhone').trim(),
      address: getVal('eClientAddress').trim()
    });

    draft.paymentTerms = getVal('ePaymentTerms');
    draft.deliveryTimeline = getVal('eDelivery');
    draft.notes = getVal('eNotes');
    draft.terms = getVal('eTerms');
  }

  function setDirty(flag) {
    dirty = flag;
    const badge = document.getElementById('editDirtyBadge');
    if (!badge) return;
    if (dirty) {
      badge.className = 'badge bg-warning-subtle text-warning-emphasis border border-warning-subtle';
      badge.textContent = 'Unsaved edits';
    } else {
      badge.className = 'badge bg-success-subtle text-success border border-success-subtle';
      badge.textContent = 'Saved';
    }
  }

  function renderLineItems() {
    const tbody = document.getElementById('editLineItemsBody');
    const esc = QuoteStore.escapeHtml;
    const items = draft.items || [];
    tbody.innerHTML = items.map(function (it, idx) {
      return (
        '<tr>' +
          '<td><input type="text" class="form-control form-control-sm e-item" data-idx="' + idx + '" data-f="description" value="' + esc(it.description) + '"></td>' +
          '<td><input type="number" class="form-control form-control-sm text-center tabular-nums e-item" data-idx="' + idx + '" data-f="quantity" value="' + (it.quantity ?? 1) + '" min="0" step="any"></td>' +
          '<td><input type="number" class="form-control form-control-sm text-end tabular-nums e-item" data-idx="' + idx + '" data-f="unitPrice" value="' + (it.unitPrice ?? 0) + '" min="0" step="0.01"></td>' +
          '<td><input type="number" class="form-control form-control-sm text-end tabular-nums e-item" data-idx="' + idx + '" data-f="discountPct" value="' + (it.discountPct ?? 0) + '" min="0" max="100" step="0.1"></td>' +
          '<td><input type="number" class="form-control form-control-sm text-end tabular-nums e-item" data-idx="' + idx + '" data-f="taxPct" value="' + (it.taxPct ?? 0) + '" min="0" max="100" step="0.1"></td>' +
          '<td class="text-center"><button type="button" class="icon-btn text-danger" style="width:28px;height:28px;" data-del-idx="' + idx + '" title="Remove"><i class="bi bi-trash3"></i></button></td>' +
        '</tr>'
      );
    }).join('');

    tbody.querySelectorAll('.e-item').forEach(function (inp) {
      inp.addEventListener('input', function () {
        const idx = Number(inp.getAttribute('data-idx'));
        const f = inp.getAttribute('data-f');
        draft.items[idx][f] = f === 'description' ? inp.value : Number(inp.value) || 0;
        setDirty(true);
        updateLivePreview();
      });
    });

    tbody.querySelectorAll('[data-del-idx]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (draft.items.length <= 1) {
          AppUI.toast('At least one line item is required.', 'warning');
          return;
        }
        draft.items.splice(Number(btn.getAttribute('data-del-idx')), 1);
        setDirty(true);
        renderLineItems();
        updateLivePreview();
      });
    });
  }

  function updateLivePreview() {
    const totals = QuoteStore.calcTotals(draft.items);
    const fmt = QuoteStore.formatMoney;
    document.getElementById('eSubtotal').textContent = fmt(totals.subtotal, draft.currency);
    document.getElementById('eDiscount').textContent = '−' + fmt(totals.discountTotal, draft.currency);
    document.getElementById('eTax').textContent = fmt(totals.taxTotal, draft.currency);
    document.getElementById('eGrandTotal').textContent = fmt(totals.grandTotal, draft.currency);
    document.getElementById('editStatusBadge').innerHTML = AppUI.statusBadge(draft.status);

    document.getElementById('editA4Sheet').innerHTML = QuoteRenderer.render(draft, draft.templateId);
    scaleLivePreview();
  }

  function scaleLivePreview() {
    const vp = document.getElementById('editPreviewViewport');
    const scaler = document.getElementById('editPreviewScaler');
    if (!vp || !scaler) return;
    const availW = Math.max(240, vp.clientWidth - 36);
    const scale = Math.min(0.72, availW / 794);
    scaler.style.transform = 'scale(' + scale.toFixed(3) + ')';
    scaler.style.height = Math.round(1123 * scale) + 'px';
  }

  async function saveChanges(silent) {
    syncFromFields();
    const saved = await QuotationAPI.updateQuotation(draft.id, draft);
    if (saved) {
      draft = JSON.parse(JSON.stringify(saved));
      setDirty(false);
      document.getElementById('revisionNotice').classList.toggle('d-none', draft.status !== 'SENT' && draft.status !== 'ACCEPTED');
      if (!silent) AppUI.toast('Changes saved to ' + draft.number + '.', 'success');
    }
  }

  async function exportUpdatedPdf() {
    await saveChanges(true);
    const sheet = document.getElementById('editA4Sheet');
    if (window.DemoPdfExporter) {
      window.DemoPdfExporter.download(sheet, (draft.number || 'quotation') + '-updated');
    } else {
      window.print();
    }
  }

  function bindEvents() {
    const fieldIds = [
      'eIssueDate', 'eValidUntil', 'eCurrency', 'eReference', 'eTemplate', 'eStatus',
      'eClientName', 'eClientContact', 'eClientEmail', 'eClientPhone', 'eClientAddress',
      'ePaymentTerms', 'eDelivery', 'eNotes', 'eTerms'
    ];
    fieldIds.forEach(function (id) {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', function () {
        syncFromFields();
        setDirty(true);
        updateLivePreview();
      });
      el.addEventListener('change', function () {
        syncFromFields();
        setDirty(true);
        updateLivePreview();
      });
    });

    document.getElementById('editAddItemBtn').addEventListener('click', function () {
      draft.items.push({
        id: QuoteStore.uid('li'),
        description: 'New deliverable item',
        quantity: 1,
        unitPrice: 500,
        discountPct: 0,
        taxPct: Number(QuoteStore.getCompanyProfile().defaultTaxPct) || 0
      });
      setDirty(true);
      renderLineItems();
      updateLivePreview();
    });

    document.getElementById('editSaveTopBtn').addEventListener('click', function () { saveChanges(false); });
    document.getElementById('editSaveBottomBtn').addEventListener('click', function () { saveChanges(false); });
    document.getElementById('editExportPdfBtn').addEventListener('click', exportUpdatedPdf);
    document.getElementById('editExportPdfBottomBtn').addEventListener('click', exportUpdatedPdf);

    document.getElementById('editOpenAiBtn').addEventListener('click', async function () {
      await saveChanges(true);
      if (window.QuoteAIChat) window.QuoteAIChat.open();
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
