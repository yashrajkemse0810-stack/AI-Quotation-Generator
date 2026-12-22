/**
 * QuoteFlow AI — Screen 4: Logo & Signature Upload Controller
 * Supports drag-and-drop, file picker, MIME/size validation, live preview,
 * replace/remove, amber missing-slot warnings, and Company Profile reuse.
 */
(function () {
  'use strict';

  const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
  const MAX_BYTES = 2 * 1024 * 1024; // 2 MB for browser localStorage friendliness
  let activeQ = null;

  function formatBytes(bytes) {
    if (!bytes) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function init() {
    AppUI.updateStepper(3);
    activeQ = QuoteStore.getActiveQuotation();
    if (!activeQ) {
      activeQ = QuoteStore.createBlankQuotation();
      QuoteStore.upsertQuotation(activeQ, { silent: true });
    }

    const numEl = document.getElementById('brandQuoteNum');
    if (numEl) numEl.textContent = activeQ.number;
    const tpl = QuoteStore.getTemplateById(activeQ.templateId);
    const tplEl = document.getElementById('brandTemplateName');
    if (tplEl) tplEl.textContent = tpl.name;

    const idQ = '?id=' + encodeURIComponent(activeQ.id);
    document.getElementById('brandBackBtn').href = '/quotations/templates/' + idQ;
    document.getElementById('brandPreviewBtn').href = '/quotations/preview/' + idQ;

    setupUploader('logo', {
      dropZone: 'logoDropZone',
      fileInput: 'logoFileInput',
      browseBtn: 'logoBrowseBtn',
      replaceBtn: 'logoReplaceBtn',
      removeBtn: 'logoRemoveBtn',
      errorEl: 'logoErrorMsg'
    });

    setupUploader('signature', {
      dropZone: 'sigDropZone',
      fileInput: 'sigFileInput',
      browseBtn: 'sigBrowseBtn',
      replaceBtn: 'sigReplaceBtn',
      removeBtn: 'sigRemoveBtn',
      errorEl: 'sigErrorMsg'
    });

    renderUI();
  }

  function setupUploader(kind, ids) {
    const zone = document.getElementById(ids.dropZone);
    const input = document.getElementById(ids.fileInput);
    const browseBtn = document.getElementById(ids.browseBtn);
    const replaceBtn = document.getElementById(ids.replaceBtn);
    const removeBtn = document.getElementById(ids.removeBtn);
    const errEl = document.getElementById(ids.errorEl);

    function openPicker(e) {
      if (e) e.stopPropagation();
      input.value = '';
      input.click();
    }

    zone.addEventListener('click', openPicker);
    zone.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openPicker();
      }
    });
    browseBtn.addEventListener('click', openPicker);
    replaceBtn.addEventListener('click', openPicker);

    ['dragenter', 'dragover'].forEach(function (evt) {
      zone.addEventListener(evt, function (e) {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.add('drag-over');
      });
    });

    ['dragleave', 'drop'].forEach(function (evt) {
      zone.addEventListener(evt, function (e) {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.remove('drag-over');
      });
    });

    zone.addEventListener('drop', function (e) {
      const files = e.dataTransfer && e.dataTransfer.files;
      if (files && files[0]) handleFile(kind, files[0], errEl);
    });

    input.addEventListener('change', function () {
      if (input.files && input.files[0]) handleFile(kind, input.files[0], errEl);
    });

    removeBtn.addEventListener('click', async function () {
      if (kind === 'logo') {
        activeQ.logoDataUrl = '';
        activeQ.logoMeta = null;
      } else {
        activeQ.signatureDataUrl = '';
        activeQ.signatureMeta = null;
      }
      await QuotationAPI.uploadFile(activeQ.id, kind, '', null);
      if (document.getElementById('saveAsCompanyDefault').checked) {
        const patch = kind === 'logo' ? { logoDataUrl: '', logoMeta: null } : { signatureDataUrl: '', signatureMeta: null };
        QuoteStore.saveCompanyProfile(patch);
      }
      errEl.textContent = '';
      renderUI();
      AppUI.toast((kind === 'logo' ? 'Company logo' : 'Authorised signature') + ' removed.', 'info');
    });
  }

  function handleFile(kind, file, errEl) {
    errEl.textContent = '';
    if (!ALLOWED_TYPES.includes(file.type)) {
      errEl.textContent = 'Unsupported file type. Please upload a PNG, JPG, WEBP, or SVG image.';
      AppUI.toast('Invalid image format.', 'error');
      return;
    }
    if (file.size > MAX_BYTES) {
      errEl.textContent = 'File is too large (' + formatBytes(file.size) + '). Maximum size is 2 MB.';
      AppUI.toast('Image exceeds 2 MB limit.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = async function (evt) {
      const dataUrl = evt.target.result;
      const meta = { name: file.name, size: file.size, type: file.type };
      if (kind === 'logo') {
        activeQ.logoDataUrl = dataUrl;
        activeQ.logoMeta = meta;
      } else {
        activeQ.signatureDataUrl = dataUrl;
        activeQ.signatureMeta = meta;
      }
      await QuotationAPI.uploadFile(activeQ.id, kind, dataUrl, meta);

      if (document.getElementById('saveAsCompanyDefault').checked) {
        const patch = kind === 'logo'
          ? { logoDataUrl: dataUrl, logoMeta: meta }
          : { signatureDataUrl: dataUrl, signatureMeta: meta };
        QuoteStore.saveCompanyProfile(patch);
      }
      renderUI();
      AppUI.toast((kind === 'logo' ? 'Company logo' : 'Authorised signature') + ' uploaded!', 'success');
    };
    reader.readAsDataURL(file);
  }

  function renderWarnings() {
    const wrap = document.getElementById('brandingWarnings');
    const tpl = QuoteStore.getTemplateById(activeQ.templateId);
    const msgs = [];

    if (tpl.hasLogoSlot && !activeQ.logoDataUrl) {
      msgs.push(
        '<div class="amber-warning-banner">' +
          '<i class="bi bi-exclamation-triangle-fill fs-5 flex-shrink-0"></i>' +
          '<div><strong>Company logo missing:</strong> The <strong>' + QuoteStore.escapeHtml(tpl.name) + '</strong> template includes a logo slot, but you have not uploaded a logo yet. A placeholder badge will appear until you upload one.</div>' +
        '</div>'
      );
    }
    if (tpl.hasSignatureSlot && !activeQ.signatureDataUrl) {
      msgs.push(
        '<div class="amber-warning-banner">' +
          '<i class="bi bi-exclamation-triangle-fill fs-5 flex-shrink-0"></i>' +
          '<div><strong>Authorised signature missing:</strong> The <strong>' + QuoteStore.escapeHtml(tpl.name) + '</strong> template includes a signature block. Upload a signature image or leave blank to sign manually after printing.</div>' +
        '</div>'
      );
    }

    wrap.innerHTML = msgs.join('');
  }

  function renderUI() {
    // Logo state
    const hasLogo = !!activeQ.logoDataUrl;
    document.getElementById('logoDropZone').classList.toggle('d-none', hasLogo);
    document.getElementById('logoPreviewWrap').classList.toggle('d-none', !hasLogo);
    const logoPill = document.getElementById('logoStatusPill');
    if (hasLogo) {
      document.getElementById('logoPreviewImg').src = activeQ.logoDataUrl;
      document.getElementById('logoFileMeta').textContent = activeQ.logoMeta
        ? activeQ.logoMeta.name + ' (' + formatBytes(activeQ.logoMeta.size) + ')'
        : 'Uploaded logo';
      logoPill.className = 'badge bg-success-subtle text-success border border-success-subtle';
      logoPill.textContent = 'Uploaded';
    } else {
      logoPill.className = 'badge bg-warning-subtle text-warning-emphasis border border-warning-subtle';
      logoPill.textContent = 'Missing';
    }

    // Signature state
    const hasSig = !!activeQ.signatureDataUrl;
    document.getElementById('sigDropZone').classList.toggle('d-none', hasSig);
    document.getElementById('sigPreviewWrap').classList.toggle('d-none', !hasSig);
    const sigPill = document.getElementById('sigStatusPill');
    if (hasSig) {
      document.getElementById('sigPreviewImg').src = activeQ.signatureDataUrl;
      document.getElementById('sigFileMeta').textContent = activeQ.signatureMeta
        ? activeQ.signatureMeta.name + ' (' + formatBytes(activeQ.signatureMeta.size) + ')'
        : 'Uploaded signature';
      sigPill.className = 'badge bg-success-subtle text-success border border-success-subtle';
      sigPill.textContent = 'Uploaded';
    } else {
      sigPill.className = 'badge bg-warning-subtle text-warning-emphasis border border-warning-subtle';
      sigPill.textContent = 'Missing';
    }

    // Mini placement checks
    const miniLogo = document.getElementById('miniLogoPlacement');
    miniLogo.innerHTML =
      '<div><div class="fw-bold text-dark">' + QuoteStore.escapeHtml((activeQ.company && activeQ.company.name) || 'Your Company') + '</div><div class="small text-muted">' + QuoteStore.escapeHtml(activeQ.number) + '</div></div>' +
      (hasLogo
        ? '<img src="' + QuoteStore.escapeHtml(activeQ.logoDataUrl) + '" alt="Logo" style="max-height:42px;max-width:120px;object-fit:contain;">'
        : '<span class="qdoc-logo-placeholder">LOGO SLOT</span>');

    const miniSig = document.getElementById('miniSigPlacement');
    miniSig.innerHTML = hasSig
      ? '<img src="' + QuoteStore.escapeHtml(activeQ.signatureDataUrl) + '" alt="Signature" style="max-height:46px;max-width:160px;object-fit:contain;"><div class="border-top mt-1 pt-1 small fw-semibold">Authorised Signatory</div>'
      : '<div style="height:36px;border-bottom:1px dashed #cbd5e1;font-size:11px;color:#94a3b8;display:flex;align-items:flex-end;padding-bottom:3px;">Signature slot empty</div><div class="pt-1 small fw-semibold">Authorised Signatory</div>';

    renderWarnings();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
