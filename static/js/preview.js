/**
 * QuoteFlow AI — Screen 5: Quotation Preview & Submission Controller
 * Renders print-ready A4 document, provides template quick-switch,
 * client-side demo PDF export (clearly separated from future Django endpoint),
 * and Submit Quotation workflow transitioning status to SENT.
 */
(function (window) {
  'use strict';

  /**
   * ------------------------------------------------------------------------
   * DemoPdfExporter — FRONTEND DEMONSTRATION ONLY
   * In production with Django 5, replace calls to DemoPdfExporter.download()
   * with a redirect/fetch to QuotationAPI.getExportPdfUrl(quotation.id)
   * which hits GET /api/quotations/{id}/export/ (WeasyPrint / ReportLab).
   * ------------------------------------------------------------------------
   */
  const DemoPdfExporter = {
    async download(element, filename) {
      if (!element) return;
      const safeName = (filename || 'quotation') + '.pdf';

      if (typeof window.html2pdf === 'function') {
        try {
          AppUI.toast('Generating demo PDF (' + safeName + ')...', 'info');
          await window.html2pdf()
            .set({
              margin: 0,
              filename: safeName,
              image: { type: 'jpeg', quality: 0.96 },
              html2canvas: { scale: 2, useCORS: true, logging: false },
              jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
            })
            .from(element)
            .save();
          AppUI.toast('Demo PDF downloaded: ' + safeName, 'success');
          return;
        } catch (err) {
          console.warn('html2pdf export failed, falling back to browser print:', err);
        }
      }

      // Offline / fallback path using clean @media print A4 CSS
      AppUI.toast('PDF library unavailable offline — opening Print / Save as PDF dialog.', 'warning');
      setTimeout(function () { window.print(); }, 250);
    }
  };

  window.DemoPdfExporter = DemoPdfExporter;

  let activeQ = null;

  function init() {
    AppUI.updateStepper(4);
    activeQ = QuoteStore.getActiveQuotation();
    if (!activeQ) {
      activeQ = QuoteStore.createBlankQuotation();
      QuoteStore.upsertQuotation(activeQ, { silent: true });
    }

    renderDocument();
    bindEvents();

    window.addEventListener('quotation:updated', function () {
      const refreshed = QuoteStore.getQuotation(activeQ.id);
      if (refreshed) {
        activeQ = refreshed;
        renderDocument();
      }
    });
  }

  function renderDocument() {
    if (!activeQ) return;
    document.getElementById('previewHeading').textContent = activeQ.number;
    document.getElementById('previewStatusBadge').innerHTML = AppUI.statusBadge(activeQ.status);
    document.getElementById('previewEditBtn').href = '/quotations/edit/?id=' + encodeURIComponent(activeQ.id);

    const sheet = document.getElementById('a4DocumentSheet');
    sheet.innerHTML = QuoteRenderer.render(activeQ, activeQ.templateId);

    // Highlight template pill
    document.querySelectorAll('#previewTplSwitch [data-tpl]').forEach(function (btn) {
      const isCur = btn.getAttribute('data-tpl') === (activeQ.templateId || 'modern');
      btn.classList.toggle('btn-primary-saas', isCur);
      btn.classList.toggle('btn-outline-saas', !isCur);
    });

    // Submitted state UI
    const isSent = activeQ.status === 'SENT';
    document.getElementById('submittedBanner').classList.toggle('d-none', !isSent);
    const submitBtn = document.getElementById('previewSubmitBtn');
    if (isSent) {
      submitBtn.innerHTML = '<i class="bi bi-check2-circle"></i> Submitted (Sent)';
      submitBtn.classList.remove('btn-success-saas');
      submitBtn.classList.add('btn-outline-saas');
    } else if (activeQ.status === 'ACCEPTED') {
      submitBtn.innerHTML = '<i class="bi bi-award"></i> Accepted';
      submitBtn.classList.remove('btn-success-saas');
      submitBtn.classList.add('btn-outline-saas');
    } else {
      submitBtn.innerHTML = '<i class="bi bi-send-check"></i> Submit Quotation';
      submitBtn.classList.add('btn-success-saas');
      submitBtn.classList.remove('btn-outline-saas');
    }
  }

  function bindEvents() {
    document.querySelectorAll('#previewTplSwitch [data-tpl]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const tplId = btn.getAttribute('data-tpl');
        activeQ.templateId = tplId;
        QuoteStore.upsertQuotation(activeQ);
        AppUI.toast('Switched preview to ' + QuoteStore.getTemplateById(tplId).name + ' template.', 'info');
      });
    });

    document.getElementById('previewPrintBtn').addEventListener('click', function () {
      window.print();
    });

    document.getElementById('previewDownloadPdfBtn').addEventListener('click', function () {
      const sheet = document.getElementById('a4DocumentSheet');
      DemoPdfExporter.download(sheet, activeQ.number || 'quotation');
    });

    document.getElementById('previewSubmitBtn').addEventListener('click', async function () {
      if (activeQ.status === 'SENT') {
        AppUI.toast('This quotation is already marked as SENT.', 'info');
        return;
      }
      const ok = await AppUI.confirm({
        title: 'Submit quotation?',
        message: 'This will update ' + activeQ.number + ' status to SENT in the local demo store (future POST /api/quotations/{id}/submit/).',
        confirmText: 'Submit Now',
        variant: 'primary',
        btnClass: 'btn-success'
      });
      if (!ok) return;
      const updated = await QuotationAPI.submitQuotation(activeQ.id);
      if (updated) {
        activeQ = updated;
        renderDocument();
        AppUI.toast(activeQ.number + ' has been submitted! Status updated to SENT.', 'success', 'Quotation Submitted');
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
