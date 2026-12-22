/**
 * QuoteFlow AI — Screen 3: Template Selection Controller
 * Renders real live previews of the six available quotation templates
 * using the active quotation data, with selection highlight & zoom modal.
 */
(function () {
  'use strict';

  let activeQ = null;
  let zoomTemplateId = null;

  function init() {
    AppUI.updateStepper(2);
    activeQ = QuoteStore.getActiveQuotation();
    if (!activeQ) {
      activeQ = QuoteStore.createBlankQuotation();
      QuoteStore.upsertQuotation(activeQ, { silent: true });
    }

    populateQuoteSwitcher();
    renderGallery();
    updateLinks();

    const zoomSelectBtn = document.getElementById('templateZoomSelectBtn');
    if (zoomSelectBtn) {
      zoomSelectBtn.addEventListener('click', function () {
        if (zoomTemplateId) {
          selectTemplate(zoomTemplateId);
          const modal = bootstrap.Modal.getInstance(document.getElementById('templateZoomModal'));
          if (modal) modal.hide();
        }
      });
    }

    window.addEventListener('quotation:updated', function () {
      activeQ = QuoteStore.getQuotation(activeQ.id) || QuoteStore.getActiveQuotation();
      renderGallery();
      updateLinks();
    });
  }

  function populateQuoteSwitcher() {
    const sel = document.getElementById('tplQuoteSwitcher');
    if (!sel) return;
    const qs = QuoteStore.getQuotations();
    sel.innerHTML = qs.map(function (q) {
      const label = q.number + ' — ' + ((q.client && q.client.name) || 'Untitled');
      return '<option value="' + QuoteStore.escapeHtml(q.id) + '" ' + (q.id === activeQ.id ? 'selected' : '') + '>' + QuoteStore.escapeHtml(label) + '</option>';
    }).join('');
    sel.addEventListener('change', function () {
      activeQ = QuoteStore.getQuotation(sel.value);
      if (activeQ) {
        QuoteStore.setActiveQuotationId(activeQ.id);
        renderGallery();
        updateLinks();
      }
    });
  }

  function updateLinks() {
    if (!activeQ) return;
    const numEl = document.getElementById('tplActiveQuoteNum');
    if (numEl) numEl.textContent = activeQ.number;
    const tpl = QuoteStore.getTemplateById(activeQ.templateId);
    const selName = document.getElementById('tplSelectedName');
    if (selName) selName.textContent = tpl.name;
    const idQ = '?id=' + encodeURIComponent(activeQ.id);
    const backBtn = document.getElementById('tplBackBtn');
    const contBtn = document.getElementById('tplContinueBtn');
    if (backBtn) backBtn.href = '/quotations/create/' + idQ;
    if (contBtn) contBtn.href = '/quotations/branding/' + idQ;
  }

  function selectTemplate(tplId) {
    if (!activeQ) return;
    activeQ.templateId = tplId;
    QuoteStore.upsertQuotation(activeQ);
    const tpl = QuoteStore.getTemplateById(tplId);
    AppUI.toast(tpl.name + ' template applied to ' + activeQ.number + '.', 'success');
    renderGallery();
    updateLinks();
  }

  function openZoom(tpl) {
    zoomTemplateId = tpl.id;
    document.getElementById('templateZoomTitle').textContent = tpl.name + ' Template Preview';
    document.getElementById('templateZoomDesc').textContent = tpl.tagline + ' — rendered with ' + activeQ.number;
    document.getElementById('templateZoomContent').innerHTML = QuoteRenderer.render(activeQ, tpl.id);
    const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('templateZoomModal'));
    modal.show();
  }

  function renderGallery() {
    const grid = document.getElementById('templateGalleryGrid');
    if (!grid || !activeQ) return;
    const templates = QuoteStore.getTemplates();
    const selectedId = activeQ.templateId || 'modern';

    grid.innerHTML = templates.map(function (tpl) {
      const isSelected = tpl.id === selectedId;
      const previewHtml = QuoteRenderer.render(activeQ, tpl.id);
      return (
        '<div class="col-md-6 col-xl-6">' +
          '<div class="template-card ' + (isSelected ? 'selected' : '') + '" data-template-id="' + tpl.id + '" role="button" tabindex="0" aria-label="Select ' + tpl.name + ' template">' +
            '<span class="template-selected-badge"><i class="bi bi-check-circle-fill"></i> Selected</span>' +
            '<div class="template-preview-viewport">' +
              '<div class="template-preview-scaler">' + previewHtml + '</div>' +
            '</div>' +
            '<div class="template-card-footer">' +
              '<div class="d-flex align-items-center justify-content-between gap-2">' +
                '<div>' +
                  '<div class="d-flex align-items-center gap-2">' +
                    '<h5 class="fw-bold mb-0" style="font-size:16px;">' + QuoteStore.escapeHtml(tpl.name) + '</h5>' +
                    '<span class="badge rounded-pill" style="background:' + tpl.accent + '18;color:' + tpl.accent + ';font-size:10.5px;">' + QuoteStore.escapeHtml(tpl.badge) + '</span>' +
                  '</div>' +
                  '<div class="small text-muted mt-1">' + QuoteStore.escapeHtml(tpl.tagline) + '</div>' +
                '</div>' +
                '<div class="d-flex gap-2 flex-shrink-0">' +
                  '<button type="button" class="btn btn-sm btn-outline-saas" data-zoom-id="' + tpl.id + '" title="Expand full A4 preview"><i class="bi bi-arrows-fullscreen"></i></button>' +
                  '<button type="button" class="btn btn-sm ' + (isSelected ? 'btn-primary-saas' : 'btn-soft-primary') + '" data-select-id="' + tpl.id + '">' +
                    (isSelected ? '<i class="bi bi-check2"></i> Selected' : 'Select') +
                  '</button>' +
                '</div>' +
              '</div>' +
              '<div class="d-flex flex-wrap gap-1 mt-1">' +
                tpl.features.map(function (f) {
                  return '<span class="template-feature-pill">' + QuoteStore.escapeHtml(f) + '</span>';
                }).join('') +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    // Adjust scaler dynamically for narrow/wide cards
    requestAnimationFrame(scalePreviews);

    grid.querySelectorAll('.template-card').forEach(function (card) {
      card.addEventListener('click', function (e) {
        if (e.target.closest('[data-zoom-id]')) return;
        selectTemplate(card.getAttribute('data-template-id'));
      });
    });

    grid.querySelectorAll('[data-zoom-id]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        const tpl = QuoteStore.getTemplateById(btn.getAttribute('data-zoom-id'));
        openZoom(tpl);
      });
    });
  }

  function scalePreviews() {
    document.querySelectorAll('.template-preview-viewport').forEach(function (vp) {
      const scaler = vp.querySelector('.template-preview-scaler');
      if (!scaler) return;
      const availW = Math.max(200, vp.clientWidth - 36);
      const scale = Math.min(0.56, availW / 794);
      scaler.style.transform = 'scale(' + scale.toFixed(3) + ')';
      vp.style.height = Math.round(Math.min(440, 1123 * scale * 0.72 + 24)) + 'px';
    });
  }

  window.addEventListener('resize', scalePreviews);
  document.addEventListener('DOMContentLoaded', init);
})();
