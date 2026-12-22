/**
 * QuoteFlow AI — Shared A4 Quotation Document Renderer
 * Renders six quotation templates using real quotation data.
 * Used across Template Selection, Branding Preview, Quotation Preview, and Edit screens.
 */
(function (window) {
  'use strict';

  function nl2br(text) {
    return QuoteStore.escapeHtml(text || '').replace(/\n/g, '<br>');
  }

  function renderLogo(q, cls) {
    const esc = QuoteStore.escapeHtml;
    if (q.logoDataUrl) {
      return '<img src="' + esc(q.logoDataUrl) + '" alt="Company logo" class="qdoc-logo-img ' + (cls || '') + '">';
    }
    const initials = QuoteStore.getInitials((q.company && q.company.name) || 'Company');
    return '<div class="qdoc-logo-placeholder">' + esc(initials) + ' &bull; LOGO SLOT</div>';
  }

  function renderSignature(q) {
    const esc = QuoteStore.escapeHtml;
    const companyName = (q.company && q.company.name) || 'Authorised Signatory';
    if (q.signatureDataUrl) {
      return (
        '<div>' +
          '<img src="' + esc(q.signatureDataUrl) + '" alt="Authorised signature" class="qdoc-sig-img">' +
          '<div style="border-top:1px solid #334155;margin-top:6px;padding-top:4px;min-width:170px;">' +
            '<div style="font-size:11px;font-weight:700;color:#0f172a;">Authorised Signatory</div>' +
            '<div style="font-size:10.5px;color:#64748b;">' + esc(companyName) + '</div>' +
          '</div>' +
        '</div>'
      );
    }
    return (
      '<div style="min-width:170px;text-align:left;">' +
        '<div style="height:44px;border-bottom:1px dashed #94a3b8;display:flex;align-items:flex-end;padding-bottom:4px;font-size:10px;color:#94a3b8;">Signature not uploaded</div>' +
        '<div style="padding-top:5px;">' +
          '<div style="font-size:11px;font-weight:700;color:#0f172a;">Authorised Signatory</div>' +
          '<div style="font-size:10.5px;color:#64748b;">' + esc(companyName) + '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function buildLineRows(q) {
    const esc = QuoteStore.escapeHtml;
    const fmt = QuoteStore.formatMoney;
    const items = Array.isArray(q.items) ? q.items : [];
    if (!items.length) {
      return '<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:24px;">No line items added yet.</td></tr>';
    }
    return items.map(function (it, idx) {
      const c = QuoteStore.calcLine(it);
      return (
        '<tr>' +
          '<td style="width:40%;">' +
            '<div style="font-weight:600;color:#0f172a;">' + (idx + 1) + '. ' + esc(it.description || 'Untitled item') + '</div>' +
          '</td>' +
          '<td style="text-align:center;width:8%;">' + (Number(it.quantity) || 0) + '</td>' +
          '<td style="text-align:right;width:14%;">' + fmt(it.unitPrice, q.currency) + '</td>' +
          '<td style="text-align:right;width:10%;">' + (Number(it.discountPct) || 0).toFixed(1).replace(/\.0$/, '') + '%</td>' +
          '<td style="text-align:right;width:10%;">' + (Number(it.taxPct) || 0).toFixed(1).replace(/\.0$/, '') + '%</td>' +
          '<td style="text-align:right;width:18%;font-weight:700;">' + fmt(c.total, q.currency) + '</td>' +
        '</tr>'
      );
    }).join('');
  }

  function renderClassic(q, totals) {
    const esc = QuoteStore.escapeHtml;
    const fmt = QuoteStore.formatMoney;
    const fd = QuoteStore.formatDate;
    const comp = q.company || {};
    const cli = q.client || {};
    return (
      '<div class="qdoc qdoc-classic">' +
        '<div class="classic-header">' +
          '<div class="classic-top-row">' +
            '<div>' +
              renderLogo(q) +
              '<div class="classic-company-name">' + esc(comp.name || 'Your Company') + '</div>' +
              '<div style="font-size:11px;color:#333;font-family:Inter,sans-serif;line-height:1.5;">' +
                nl2br(comp.address) +
                (comp.email ? '<br>' + esc(comp.email) : '') +
                (comp.phone ? ' &bull; ' + esc(comp.phone) : '') +
                (comp.taxId ? '<br>Tax / GST ID: <strong>' + esc(comp.taxId) + '</strong>' : '') +
              '</div>' +
            '</div>' +
            '<div style="text-align:right;">' +
              '<h1 class="classic-doc-title">QUOTATION</h1>' +
              '<div style="font-family:Inter,sans-serif;font-size:12px;color:#333;">Official Price Estimate</div>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="classic-meta-box">' +
          '<div><div style="color:#666;font-size:10px;text-transform:uppercase;font-weight:600;">Quotation No.</div><div style="font-weight:700;">' + esc(q.number) + '</div></div>' +
          '<div><div style="color:#666;font-size:10px;text-transform:uppercase;font-weight:600;">Issue Date</div><div style="font-weight:700;">' + fd(q.issueDate) + '</div></div>' +
          '<div><div style="color:#666;font-size:10px;text-transform:uppercase;font-weight:600;">Due Date</div><div style="font-weight:700;">' + fd(q.validUntil) + '</div></div>' +
          '<div><div style="color:#666;font-size:10px;text-transform:uppercase;font-weight:600;">Reference / PO</div><div style="font-weight:700;">' + esc(q.reference || '—') + '</div></div>' +
        '</div>' +

        '<div style="margin-bottom:18px;font-family:Inter,sans-serif;">' +
          '<div class="classic-section-label">Prepared For</div>' +
          '<div style="font-size:14px;font-weight:700;">' + esc(cli.name || 'Client Name') + '</div>' +
          (cli.contactPerson ? '<div style="font-size:12px;">Attn: ' + esc(cli.contactPerson) + '</div>' : '') +
          '<div style="font-size:11.5px;color:#333;margin-top:2px;">' +
            nl2br(cli.address) +
            (cli.email ? '<br>' + esc(cli.email) : '') +
            (cli.phone ? ' &bull; ' + esc(cli.phone) : '') +
          '</div>' +
        '</div>' +

        '<table class="qdoc-table">' +
          '<thead><tr>' +
            '<th>Description</th>' +
            '<th style="text-align:center;">Qty</th>' +
            '<th style="text-align:right;">Unit Price</th>' +
            '<th style="text-align:right;">Disc.</th>' +
            '<th style="text-align:right;">Tax</th>' +
            '<th style="text-align:right;">Line Total</th>' +
          '</tr></thead>' +
          '<tbody>' + buildLineRows(q) + '</tbody>' +
        '</table>' +

        '<div class="classic-totals">' +
          '<div class="classic-totals-row"><span>Subtotal</span><span>' + fmt(totals.subtotal, q.currency) + '</span></div>' +
          '<div class="classic-totals-row"><span>Discount</span><span>&minus;' + fmt(totals.discountTotal, q.currency) + '</span></div>' +
          '<div class="classic-totals-row"><span>Tax</span><span>' + fmt(totals.taxTotal, q.currency) + '</span></div>' +
          '<div class="classic-totals-row grand"><span>GRAND TOTAL</span><span>' + fmt(totals.grandTotal, q.currency) + '</span></div>' +
        '</div>' +

        '<div class="classic-notes">' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-bottom:12px;">' +
            '<div><div class="classic-section-label">Payment Terms</div><div>' + nl2br(q.paymentTerms || '—') + '</div></div>' +
            '<div><div class="classic-section-label">Delivery Timeline</div><div>' + nl2br(q.deliveryTimeline || '—') + '</div></div>' +
          '</div>' +
          (q.notes ? '<div style="margin-bottom:10px;"><div class="classic-section-label">Notes</div><div>' + nl2br(q.notes) + '</div></div>' : '') +
          (q.terms ? '<div><div class="classic-section-label">Terms &amp; Conditions</div><div style="font-size:10.5px;color:#444;">' + nl2br(q.terms) + '</div></div>' : '') +
        '</div>' +

        '<div class="classic-footer">' +
          '<div style="font-family:Inter,sans-serif;font-size:10.5px;color:#555;">Thank you for your business consideration.<br>Currency: <strong>' + esc(q.currency) + '</strong></div>' +
          renderSignature(q) +
        '</div>' +
      '</div>'
    );
  }

  function renderModern(q, totals) {
    const esc = QuoteStore.escapeHtml;
    const fmt = QuoteStore.formatMoney;
    const fd = QuoteStore.formatDate;
    const comp = q.company || {};
    const cli = q.client || {};
    return (
      '<div class="qdoc qdoc-modern">' +
        '<div class="modern-header">' +
          '<div>' +
            '<h1 class="modern-doc-title">QUOTATION</h1>' +
            '<div class="modern-doc-sub">' + esc(comp.name || 'Your Company') + ' &bull; ' + esc(q.number) + '</div>' +
          '</div>' +
          '<div class="modern-logo-box">' + renderLogo(q) + '</div>' +
        '</div>' +

        '<div class="modern-body">' +
          '<div class="modern-strip">' +
            '<div><div class="modern-strip-label">Quotation No.</div><div class="modern-strip-val">' + esc(q.number) + '</div></div>' +
            '<div><div class="modern-strip-label">Issue Date</div><div class="modern-strip-val">' + fd(q.issueDate) + '</div></div>' +
            '<div><div class="modern-strip-label">Due Date</div><div class="modern-strip-val">' + fd(q.validUntil) + '</div></div>' +
            '<div><div class="modern-strip-label">Reference / PO</div><div class="modern-strip-val">' + esc(q.reference || '—') + '</div></div>' +
          '</div>' +

          '<div class="modern-parties">' +
            '<div>' +
              '<div class="modern-party-label">From</div>' +
              '<div style="font-size:13.5px;font-weight:700;color:#0f172a;">' + esc(comp.name || 'Your Company') + '</div>' +
              '<div style="font-size:11.5px;color:#475569;margin-top:3px;">' +
                nl2br(comp.address) +
                (comp.email ? '<br>' + esc(comp.email) : '') +
                (comp.phone ? '<br>' + esc(comp.phone) : '') +
                (comp.taxId ? '<br><span style="color:#0f172a;font-weight:600;">Tax ID:</span> ' + esc(comp.taxId) : '') +
              '</div>' +
            '</div>' +
            '<div>' +
              '<div class="modern-party-label">Prepared For</div>' +
              '<div style="font-size:13.5px;font-weight:700;color:#0f172a;">' + esc(cli.name || 'Client Name') + '</div>' +
              (cli.contactPerson ? '<div style="font-size:12px;color:#334155;font-weight:600;">Attn: ' + esc(cli.contactPerson) + '</div>' : '') +
              '<div style="font-size:11.5px;color:#475569;margin-top:3px;">' +
                nl2br(cli.address) +
                (cli.email ? '<br>' + esc(cli.email) : '') +
                (cli.phone ? '<br>' + esc(cli.phone) : '') +
              '</div>' +
            '</div>' +
          '</div>' +

          '<table class="qdoc-table">' +
            '<thead><tr>' +
              '<th>Item Description</th>' +
              '<th style="text-align:center;">Qty</th>' +
              '<th style="text-align:right;">Unit Price</th>' +
              '<th style="text-align:right;">Disc.</th>' +
              '<th style="text-align:right;">Tax</th>' +
              '<th style="text-align:right;">Total</th>' +
            '</tr></thead>' +
            '<tbody>' + buildLineRows(q) + '</tbody>' +
          '</table>' +

          '<div class="modern-totals">' +
            '<div class="modern-totals-row"><span>Subtotal</span><strong style="color:#0f172a;">' + fmt(totals.subtotal, q.currency) + '</strong></div>' +
            '<div class="modern-totals-row"><span>Discount</span><strong style="color:#047857;">&minus;' + fmt(totals.discountTotal, q.currency) + '</strong></div>' +
            '<div class="modern-totals-row"><span>Tax</span><strong style="color:#0f172a;">' + fmt(totals.taxTotal, q.currency) + '</strong></div>' +
            '<div class="modern-totals-row grand"><span>Grand Total</span><span>' + fmt(totals.grandTotal, q.currency) + '</span></div>' +
          '</div>' +

          '<div style="margin-top:24px;display:grid;grid-template-columns:1fr 1fr;gap:20px;font-size:11.5px;color:#475569;">' +
            '<div style="background:#f8fafc;border-radius:8px;padding:12px 14px;border:1px solid #e2e8f0;">' +
              '<div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#4f46e5;margin-bottom:4px;">Payment Terms</div>' +
              nl2br(q.paymentTerms || '—') +
            '</div>' +
            '<div style="background:#f8fafc;border-radius:8px;padding:12px 14px;border:1px solid #e2e8f0;">' +
              '<div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#4f46e5;margin-bottom:4px;">Delivery Timeline</div>' +
              nl2br(q.deliveryTimeline || '—') +
            '</div>' +
          '</div>' +

          (q.notes ? '<div style="margin-top:14px;font-size:11.5px;color:#475569;"><strong style="color:#0f172a;">Notes:</strong> ' + nl2br(q.notes) + '</div>' : '') +

          '<div class="modern-footer">' +
            '<div style="max-width:440px;font-size:10.5px;color:#64748b;">' +
              '<div style="font-weight:700;color:#334155;text-transform:uppercase;font-size:9.5px;letter-spacing:0.06em;margin-bottom:4px;">Terms &amp; Conditions</div>' +
              nl2br(q.terms || '') +
            '</div>' +
            renderSignature(q) +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderMinimal(q, totals) {
    const esc = QuoteStore.escapeHtml;
    const fmt = QuoteStore.formatMoney;
    const fd = QuoteStore.formatDate;
    const comp = q.company || {};
    const cli = q.client || {};
    return (
      '<div class="qdoc qdoc-minimal">' +
        '<div class="minimal-header">' +
          '<div>' +
            '<h1 class="minimal-doc-title">QUOTATION</h1>' +
            '<div style="font-size:12px;color:#6b7280;margin-top:6px;">' + esc(q.number) + (q.reference ? ' &nbsp;/&nbsp; Ref: ' + esc(q.reference) : '') + '</div>' +
          '</div>' +
          '<div>' + renderLogo(q) + '</div>' +
        '</div>' +

        '<div class="minimal-meta-row">' +
          '<div><div class="minimal-label">Issued</div><div style="font-size:12.5px;font-weight:600;color:#111827;">' + fd(q.issueDate) + '</div></div>' +
          '<div><div class="minimal-label">Due Date</div><div style="font-size:12.5px;font-weight:600;color:#111827;">' + fd(q.validUntil) + '</div></div>' +
          '<div><div class="minimal-label">Currency</div><div style="font-size:12.5px;font-weight:600;color:#111827;">' + esc(q.currency) + '</div></div>' +
          '<div><div class="minimal-label">Total Estimate</div><div style="font-size:12.5px;font-weight:700;color:#111827;">' + fmt(totals.grandTotal, q.currency) + '</div></div>' +
        '</div>' +

        '<div class="minimal-parties">' +
          '<div>' +
            '<div class="minimal-label">From</div>' +
            '<div style="font-size:13.5px;font-weight:600;color:#111827;margin-bottom:4px;">' + esc(comp.name || 'Your Company') + '</div>' +
            '<div style="font-size:11.5px;color:#6b7280;line-height:1.6;">' +
              nl2br(comp.address) +
              (comp.email ? '<br>' + esc(comp.email) : '') +
              (comp.phone ? '<br>' + esc(comp.phone) : '') +
              (comp.taxId ? '<br>Tax ID: ' + esc(comp.taxId) : '') +
            '</div>' +
          '</div>' +
          '<div>' +
            '<div class="minimal-label">To</div>' +
            '<div style="font-size:13.5px;font-weight:600;color:#111827;margin-bottom:4px;">' + esc(cli.name || 'Client Name') + '</div>' +
            (cli.contactPerson ? '<div style="font-size:11.5px;color:#374151;">' + esc(cli.contactPerson) + '</div>' : '') +
            '<div style="font-size:11.5px;color:#6b7280;line-height:1.6;margin-top:2px;">' +
              nl2br(cli.address) +
              (cli.email ? '<br>' + esc(cli.email) : '') +
              (cli.phone ? '<br>' + esc(cli.phone) : '') +
            '</div>' +
          '</div>' +
        '</div>' +

        '<table class="qdoc-table">' +
          '<thead><tr>' +
            '<th>Description</th>' +
            '<th style="text-align:center;">Qty</th>' +
            '<th style="text-align:right;">Price</th>' +
            '<th style="text-align:right;">Disc.</th>' +
            '<th style="text-align:right;">Tax</th>' +
            '<th style="text-align:right;">Amount</th>' +
          '</tr></thead>' +
          '<tbody>' + buildLineRows(q) + '</tbody>' +
        '</table>' +

        '<div class="minimal-totals">' +
          '<div class="minimal-totals-row"><span>Subtotal</span><span>' + fmt(totals.subtotal, q.currency) + '</span></div>' +
          '<div class="minimal-totals-row"><span>Discount</span><span>&minus;' + fmt(totals.discountTotal, q.currency) + '</span></div>' +
          '<div class="minimal-totals-row"><span>Tax</span><span>' + fmt(totals.taxTotal, q.currency) + '</span></div>' +
          '<div class="minimal-totals-row grand"><span>Grand Total</span><span>' + fmt(totals.grandTotal, q.currency) + '</span></div>' +
        '</div>' +

        '<div class="minimal-notes">' +
          '<div><div class="minimal-label">Payment Terms</div><div>' + nl2br(q.paymentTerms || '—') + '</div></div>' +
          '<div><div class="minimal-label">Delivery Timeline</div><div>' + nl2br(q.deliveryTimeline || '—') + '</div></div>' +
          (q.notes ? '<div style="grid-column:1/-1;"><div class="minimal-label">Notes</div><div>' + nl2br(q.notes) + '</div></div>' : '') +
        '</div>' +

        '<div class="minimal-footer">' +
          '<div style="max-width:410px;font-size:10px;color:#9ca3af;line-height:1.55;">' +
            '<div class="minimal-label">Terms &amp; Conditions</div>' + nl2br(q.terms || '') +
          '</div>' +
          renderSignature(q) +
        '</div>' +
      '</div>'
    );
  }

  function renderBold(q, totals) {
    const esc = QuoteStore.escapeHtml;
    const fmt = QuoteStore.formatMoney;
    const fd = QuoteStore.formatDate;
    const comp = q.company || {};
    const cli = q.client || {};
    return (
      '<div class="qdoc qdoc-bold">' +
        '<div class="bold-accent-bar"></div>' +
        '<div class="bold-hero">' +
          '<div>' +
            '<div style="display:flex;align-items:center;gap:14px;margin-bottom:10px;">' +
              '<div style="background:#fff;padding:6px 10px;border-radius:8px;">' + renderLogo(q) + '</div>' +
            '</div>' +
            '<h1 class="bold-doc-title">QUOTATION</h1>' +
            '<div style="color:#94a3b8;font-size:12.5px;margin-top:6px;">' + esc(q.number) + ' &bull; Issued ' + fd(q.issueDate) + '</div>' +
          '</div>' +
          '<div class="bold-grand-card">' +
            '<div class="bold-grand-label">Grand Total (' + esc(q.currency) + ')</div>' +
            '<div class="bold-grand-value">' + fmt(totals.grandTotal, q.currency) + '</div>' +
            '<div style="font-size:11px;color:rgba(255,255,255,0.82);margin-top:4px;">Due ' + fd(q.validUntil) + '</div>' +
          '</div>' +
        '</div>' +

        '<div class="bold-body">' +
          '<div class="bold-grid">' +
            '<div class="bold-info-card dark-border">' +
              '<div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;margin-bottom:4px;">From</div>' +
              '<div style="font-weight:700;font-size:12.5px;">' + esc(comp.name || 'Your Company') + '</div>' +
              '<div style="font-size:11px;color:#475569;margin-top:3px;">' + nl2br(comp.address) + (comp.email ? '<br>' + esc(comp.email) : '') + (comp.taxId ? '<br>Tax ID: ' + esc(comp.taxId) : '') + '</div>' +
            '</div>' +
            '<div class="bold-info-card">' +
              '<div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;color:#4f46e5;margin-bottom:4px;">Client</div>' +
              '<div style="font-weight:700;font-size:12.5px;">' + esc(cli.name || 'Client Name') + '</div>' +
              (cli.contactPerson ? '<div style="font-size:11px;font-weight:600;">' + esc(cli.contactPerson) + '</div>' : '') +
              '<div style="font-size:11px;color:#475569;margin-top:2px;">' + nl2br(cli.address) + (cli.email ? '<br>' + esc(cli.email) : '') + '</div>' +
            '</div>' +
            '<div class="bold-info-card violet-border">' +
              '<div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;color:#7c3aed;margin-bottom:4px;">Reference</div>' +
              '<div style="font-size:11.5px;margin-bottom:4px;"><strong>PO / Ref:</strong> ' + esc(q.reference || '—') + '</div>' +
              '<div style="font-size:11.5px;margin-bottom:4px;"><strong>Phone:</strong> ' + esc(comp.phone || '—') + '</div>' +
              '<div style="font-size:11.5px;"><strong>Status:</strong> ' + esc(q.status || 'DRAFT') + '</div>' +
            '</div>' +
          '</div>' +

          '<table class="qdoc-table">' +
            '<thead><tr>' +
              '<th>Deliverable / Item</th>' +
              '<th style="text-align:center;">Qty</th>' +
              '<th style="text-align:right;">Unit Price</th>' +
              '<th style="text-align:right;">Disc.</th>' +
              '<th style="text-align:right;">Tax</th>' +
              '<th style="text-align:right;">Line Total</th>' +
            '</tr></thead>' +
            '<tbody>' + buildLineRows(q) + '</tbody>' +
          '</table>' +

          '<div class="bold-totals-wrap">' +
            '<div style="flex:1;max-width:360px;font-size:11.5px;color:#475569;">' +
              '<div style="font-weight:800;font-size:10.5px;text-transform:uppercase;color:#0f172a;margin-bottom:3px;">Payment Terms</div>' +
              '<div style="margin-bottom:10px;">' + nl2br(q.paymentTerms || '—') + '</div>' +
              '<div style="font-weight:800;font-size:10.5px;text-transform:uppercase;color:#0f172a;margin-bottom:3px;">Delivery Timeline</div>' +
              '<div>' + nl2br(q.deliveryTimeline || '—') + '</div>' +
            '</div>' +
            '<div class="bold-totals-box">' +
              '<div class="bold-totals-row"><span>Subtotal</span><strong>' + fmt(totals.subtotal, q.currency) + '</strong></div>' +
              '<div class="bold-totals-row"><span>Discount</span><strong style="color:#047857;">&minus;' + fmt(totals.discountTotal, q.currency) + '</strong></div>' +
              '<div class="bold-totals-row"><span>Tax</span><strong>' + fmt(totals.taxTotal, q.currency) + '</strong></div>' +
              '<div class="bold-totals-row grand"><span>GRAND TOTAL</span><span>' + fmt(totals.grandTotal, q.currency) + '</span></div>' +
            '</div>' +
          '</div>' +

          (q.notes ? '<div style="margin-top:16px;padding:10px 14px;background:#f5f3ff;border-left:3px solid #7c3aed;font-size:11.5px;border-radius:0 6px 6px 0;"><strong>Notes:</strong> ' + nl2br(q.notes) + '</div>' : '') +

          '<div class="bold-footer">' +
            '<div style="max-width:440px;font-size:10px;color:#64748b;">' +
              '<div style="font-weight:800;color:#0f172a;text-transform:uppercase;margin-bottom:3px;">Terms &amp; Conditions</div>' +
              nl2br(q.terms || '') +
            '</div>' +
            renderSignature(q) +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderQuotationHtml(quotation, templateIdOverride) {
    if (!quotation) return '<div class="p-5 text-center text-muted">No quotation data available.</div>';
    const totals = QuoteStore.calcTotals(quotation.items);
    const tpl = (templateIdOverride || quotation.templateId || 'modern').toLowerCase();
    switch (tpl) {
      case 'classic': return renderClassic(quotation, totals);
      case 'minimal': return renderMinimal(quotation, totals);
      case 'bold': return renderBold(quotation, totals);
      case 'corporate': return renderClassic(quotation, totals);
      case 'creative': return renderBold(quotation, totals);
      case 'modern':
      default: return renderModern(quotation, totals);
    }
  }

  window.QuoteRenderer = {
    render: renderQuotationHtml
  };
})(window);
