/**
 * QuoteFlow AI — Persistent AI Chat Assistant (Frontend Mock Simulator)
 * --------------------------------------------------------------------------
 * IMPORTANT: Does NOT call Groq or any LLM directly from the browser.
 * All real AI calls will be routed through Django server-side endpoint:
 *   POST /api/quotations/{id}/chat/
 *   GET  /api/quotations/{id}/chat/
 *
 * Applies realistic live edits to the active quotation in localStorage and
 * dispatches `quotation:updated` (source: 'ai') so open forms, templates,
 * previews, and tables refresh immediately.
 */
(function (window) {
  'use strict';

  let drawerEl = null;
  let messagesEl = null;
  let inputEl = null;
  let isBusy = false;

  function getActiveQuotation() {
    let q = QuoteStore.getActiveQuotation();
    if (!q) {
      q = QuoteStore.createBlankQuotation();
      QuoteStore.upsertQuotation(q, { silent: true });
    }
    return q;
  }

  function open() {
    if (!drawerEl) return;
    drawerEl.classList.add('open');
    drawerEl.setAttribute('aria-hidden', 'false');
    renderHeader();
    renderMessages();
    setTimeout(function () { if (inputEl) inputEl.focus(); }, 220);
  }

  function close() {
    if (!drawerEl) return;
    drawerEl.classList.remove('open');
    drawerEl.setAttribute('aria-hidden', 'true');
  }

  function toggle() {
    if (!drawerEl) return;
    if (drawerEl.classList.contains('open')) close();
    else open();
  }

  function renderHeader() {
    const label = document.getElementById('aiActiveQuoteLabel');
    const q = QuoteStore.getActiveQuotation();
    if (label) {
      label.textContent = q
        ? 'Editing ' + q.number + ' • Mock Demo'
        : 'Ready • Mock Demo';
    }
  }

  function renderMessages() {
    if (!messagesEl) return;
    const q = getActiveQuotation();
    const history = QuoteStore.getChatHistory(q.id);
    const esc = QuoteStore.escapeHtml;

    if (!history.length) {
      messagesEl.innerHTML =
        '<div class="ai-msg-row assistant">' +
          '<span class="ai-avatar assistant"><i class="bi bi-stars"></i></span>' +
          '<div class="ai-bubble">' +
            '<div class="fw-semibold mb-1">Hi! I&rsquo;m your Quotation Assistant.</div>' +
            '<div>I can demonstrate live edits on <strong>' + esc(q.number) + '</strong> (' + esc((q.client && q.client.name) || 'Untitled') + ').</div>' +
            '<div class="small text-muted mt-2">Try a suggested chip below or type commands like <em>&ldquo;Change currency to EUR&rdquo;</em> or <em>&ldquo;Add 10% discount to line 2&rdquo;</em>.</div>' +
          '</div>' +
        '</div>';
      return;
    }

    messagesEl.innerHTML = history.map(function (msg) {
      const isUser = msg.role === 'user';
      return (
        '<div class="ai-msg-row ' + (isUser ? 'user' : 'assistant') + '">' +
          '<span class="ai-avatar ' + (isUser ? 'user' : 'assistant') + '">' +
            (isUser ? QuoteStore.getInitials(QuoteStore.getCompanyProfile().userName || 'You') : '<i class="bi bi-stars"></i>') +
          '</span>' +
          '<div class="ai-bubble">' +
            '<div>' + esc(msg.text) + '</div>' +
            (msg.badge ? '<div class="ai-edit-badge"><i class="bi bi-check-circle-fill"></i>' + esc(msg.badge) + '</div>' : '') +
          '</div>' +
        '</div>'
      );
    }).join('');

    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function showTyping() {
    const row = document.createElement('div');
    row.className = 'ai-msg-row assistant';
    row.id = 'aiTypingRow';
    row.innerHTML =
      '<span class="ai-avatar assistant"><i class="bi bi-stars"></i></span>' +
      '<div class="ai-bubble"><div class="typing-dots"><span></span><span></span><span></span></div></div>';
    messagesEl.appendChild(row);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function removeTyping() {
    const row = document.getElementById('aiTypingRow');
    if (row) row.remove();
  }

  /**
   * Natural-language mock command parser for frontend demonstration.
   */
  function applyMockCommand(rawText, q) {
    const text = rawText.trim();
    const lower = text.toLowerCase();

    // 1. Change currency
    const curMatch = lower.match(/\b(usd|eur|inr|gbp|euro|euros|rupee|rupees|pound|pounds|dollar|dollars)\b/);
    if (curMatch && (lower.includes('currency') || lower.includes('change') || lower.includes('switch') || lower.includes('use') || lower.includes('to '))) {
      const map = {
        usd: 'USD', dollar: 'USD', dollars: 'USD',
        eur: 'EUR', euro: 'EUR', euros: 'EUR',
        inr: 'INR', rupee: 'INR', rupees: 'INR',
        gbp: 'GBP', pound: 'GBP', pounds: 'GBP'
      };
      const code = map[curMatch[1]];
      if (code) {
        q.currency = code;
        QuoteStore.upsertQuotation(q, { source: 'ai' });
        return {
          text: 'AI edit applied: Currency changed to ' + code + '.',
          badge: 'Currency → ' + code
        };
      }
    }

    // 2. Add/set discount on line item or all items
    const discLineMatch = text.match(/(\d+(?:\.\d+)?)\s*%\s*discount.*?(?:line|item)\s*(\d+)/i) ||
                          text.match(/discount.*?(?:line|item)\s*(\d+).*?(\d+(?:\.\d+)?)\s*%/i);
    if (discLineMatch) {
      let pct, lineNum;
      if (/^\d/.test(discLineMatch[1]) && lower.indexOf('%') < lower.indexOf('line') && lower.indexOf('line') > -1) {
        pct = parseFloat(discLineMatch[1]);
        lineNum = parseInt(discLineMatch[2], 10);
      } else if (/line|item/i.test(text) && text.match(/(\d+(?:\.\d+)?)\s*%/)) {
        pct = parseFloat(text.match(/(\d+(?:\.\d+)?)\s*%/)[1]);
        const lm = text.match(/(?:line|item)\s*(\d+)/i);
        lineNum = lm ? parseInt(lm[1], 10) : 1;
      }
      const idx = lineNum - 1;
      if (q.items[idx]) {
        q.items[idx].discountPct = Math.min(100, Math.max(0, pct));
        QuoteStore.upsertQuotation(q, { source: 'ai' });
        const totals = QuoteStore.calcTotals(q.items);
        return {
          text: 'AI edit applied: Added ' + pct + '% discount to line item ' + lineNum + ' (' + (q.items[idx].description || 'item') + '). New grand total is ' + QuoteStore.formatMoney(totals.grandTotal, q.currency) + '.',
          badge: 'Line ' + lineNum + ' Discount → ' + pct + '%'
        };
      }
      return { text: 'I could not find line item ' + lineNum + '. This quotation currently has ' + q.items.length + ' line item(s).' };
    }

    if (lower.includes('discount') && lower.includes('all')) {
      const m = text.match(/(\d+(?:\.\d+)?)\s*%/);
      const pct = m ? parseFloat(m[1]) : 10;
      q.items.forEach(function (it) { it.discountPct = Math.min(100, Math.max(0, pct)); });
      QuoteStore.upsertQuotation(q, { source: 'ai' });
      const totals = QuoteStore.calcTotals(q.items);
      return {
        text: 'AI edit applied: Set ' + pct + '% discount across all ' + q.items.length + ' line items. Updated grand total: ' + QuoteStore.formatMoney(totals.grandTotal, q.currency) + '.',
        badge: 'All Discounts → ' + pct + '%'
      };
    }

    // 3. Remove line item
    if ((lower.includes('remove') || lower.includes('delete')) && (lower.includes('line') || lower.includes('item'))) {
      const lm = text.match(/(?:line|item)\s*(?:number\s*)?(\d+)/i);
      const lineNum = lm ? parseInt(lm[1], 10) : q.items.length;
      const idx = lineNum - 1;
      if (q.items.length <= 1) {
        return { text: 'Cannot remove the last remaining line item — every quotation needs at least one item.' };
      }
      if (q.items[idx]) {
        const removed = q.items.splice(idx, 1)[0];
        QuoteStore.upsertQuotation(q, { source: 'ai' });
        const totals = QuoteStore.calcTotals(q.items);
        return {
          text: 'AI edit applied: Removed line item ' + lineNum + ' ("' + (removed.description || 'Untitled') + '"). Updated grand total: ' + QuoteStore.formatMoney(totals.grandTotal, q.currency) + '.',
          badge: 'Removed Line ' + lineNum
        };
      }
      return { text: 'Line item ' + lineNum + ' does not exist (currently ' + q.items.length + ' items).' };
    }

    // 4. Add a new line item
    if (lower.includes('add') && (lower.includes('line') || lower.includes('item') || lower.includes('service'))) {
      let desc = 'Post-Launch Maintenance & Support Package';
      let qty = 1;
      let price = 1200;
      const qtyM = text.match(/qty\s*(\d+(?:\.\d+)?)/i);
      const priceM = text.match(/price\s*(\d+(?:\.\d+)?)/i);
      if (qtyM) qty = parseFloat(qtyM[1]);
      if (priceM) price = parseFloat(priceM[1]);

      const quotedM = text.match(/"([^"]+)"/);
      if (quotedM) desc = quotedM[1];
      else if (text.toLowerCase().includes('maintenance')) desc = 'Website Maintenance & Security Retainer';
      else if (text.toLowerCase().includes('seo')) desc = 'Technical SEO & Performance Setup';
      else if (text.toLowerCase().includes('training')) desc = 'Team Onboarding & Documentation Workshop';

      q.items.push({
        id: QuoteStore.uid('li'),
        description: desc,
        quantity: qty,
        unitPrice: price,
        discountPct: 0,
        taxPct: Number(QuoteStore.getCompanyProfile().defaultTaxPct) || 10
      });
      QuoteStore.upsertQuotation(q, { source: 'ai' });
      const totals = QuoteStore.calcTotals(q.items);
      return {
        text: 'AI edit applied: Added line item "' + desc + '" (Qty ' + qty + ' × ' + QuoteStore.formatMoney(price, q.currency) + '). New grand total: ' + QuoteStore.formatMoney(totals.grandTotal, q.currency) + '.',
        badge: 'Added Line #' + q.items.length
      };
    }

    // 5. Update tax
    if (lower.includes('tax')) {
      const m = text.match(/(\d+(?:\.\d+)?)\s*%/);
      if (m) {
        const tax = Math.min(100, Math.max(0, parseFloat(m[1])));
        q.items.forEach(function (it) { it.taxPct = tax; });
        QuoteStore.upsertQuotation(q, { source: 'ai' });
        const totals = QuoteStore.calcTotals(q.items);
        return {
          text: 'AI edit applied: Updated tax rate to ' + tax + '% on all line items. New grand total: ' + QuoteStore.formatMoney(totals.grandTotal, q.currency) + '.',
          badge: 'Tax → ' + tax + '%'
        };
      }
    }

    // 6. Update quantity
    if (lower.includes('quantity') || lower.includes('qty')) {
      const lm = text.match(/(?:line|item)\s*(\d+)/i);
      const qm = text.match(/to\s+(\d+(?:\.\d+)?)/i);
      if (lm && qm) {
        const idx = parseInt(lm[1], 10) - 1;
        const newQty = parseFloat(qm[1]);
        if (q.items[idx]) {
          q.items[idx].quantity = newQty;
          QuoteStore.upsertQuotation(q, { source: 'ai' });
          const totals = QuoteStore.calcTotals(q.items);
          return {
            text: 'AI edit applied: Line ' + (idx + 1) + ' quantity updated to ' + newQty + '. Grand total: ' + QuoteStore.formatMoney(totals.grandTotal, q.currency) + '.',
            badge: 'Line ' + (idx + 1) + ' Qty → ' + newQty
          };
        }
      }
    }

    // 7. Update client name
    if (lower.includes('client') && (lower.includes('name') || lower.includes('update') || lower.includes('change'))) {
      const toMatch = text.match(/to\s+(.+?)\.?$/i);
      const newName = toMatch ? toMatch[1].replace(/^["']|["']$/g, '').trim() : 'Vertex Global Technologies';
      if (!q.client) q.client = {};
      q.client.name = newName;
      QuoteStore.upsertQuotation(q, { source: 'ai' });
      return {
        text: 'AI edit applied: Client name updated to "' + newName + '".',
        badge: 'Client → ' + newName
      };
    }

    // 8. Change payment terms
    if (lower.includes('payment') && lower.includes('term')) {
      const toMatch = text.match(/to\s+(.+?)\.?$/i);
      const terms = toMatch ? toMatch[1].trim() : '50% upfront upon acceptance, 50% due Net 15 after delivery.';
      q.paymentTerms = terms;
      QuoteStore.upsertQuotation(q, { source: 'ai' });
      return {
        text: 'AI edit applied: Payment terms updated to "' + terms + '".',
        badge: 'Payment Terms Updated'
      };
    }

    // 9. Switch template
    const tplMatch = lower.match(/\b(classic|modern|minimal|bold|corporate|creative)\b/);
    if (tplMatch && (lower.includes('template') || lower.includes('switch') || lower.includes('use') || lower.includes('change'))) {
      const tplId = tplMatch[1];
      q.templateId = tplId;
      QuoteStore.upsertQuotation(q, { source: 'ai' });
      const tpl = QuoteStore.getTemplateById(tplId);
      return {
        text: 'AI edit applied: Switched quotation template to ' + tpl.name + '.',
        badge: 'Template → ' + tpl.name
      };
    }

    // 10. Delivery timeline / notes
    if (lower.includes('delivery')) {
      const toMatch = text.match(/to\s+(.+?)\.?$/i);
      const timeline = toMatch ? toMatch[1].trim() : '3 weeks from kickoff';
      q.deliveryTimeline = timeline;
      QuoteStore.upsertQuotation(q, { source: 'ai' });
      return {
        text: 'AI edit applied: Delivery timeline updated to "' + timeline + '".',
        badge: 'Delivery Updated'
      };
    }

    if (lower.includes('note')) {
      const m = text.match(/note[:\s]+(.+)$/i);
      const noteText = m ? m[1].trim() : 'Priority onboarding included at no extra charge.';
      q.notes = q.notes ? q.notes + '\n' + noteText : noteText;
      QuoteStore.upsertQuotation(q, { source: 'ai' });
      return {
        text: 'AI edit applied: Added note to quotation.',
        badge: 'Note Added'
      };
    }

    // 11. Summary / total query
    if (lower.includes('total') || lower.includes('summary') || lower.includes('summarize')) {
      const t = QuoteStore.calcTotals(q.items);
      return {
        text: q.number + ' for ' + ((q.client && q.client.name) || 'Untitled') +
          ' has ' + q.items.length + ' line item(s), Subtotal ' + QuoteStore.formatMoney(t.subtotal, q.currency) +
          ', Discount ' + QuoteStore.formatMoney(t.discountTotal, q.currency) +
          ', Tax ' + QuoteStore.formatMoney(t.taxTotal, q.currency) +
          ', and Grand Total ' + QuoteStore.formatMoney(t.grandTotal, q.currency) + '.'
      };
    }

    // Default helpful response
    return {
      text: 'Demo simulator did not match a specific edit rule for that prompt. Try: "Change currency to EUR", "Add 10% discount to line 2", "Add a new line item", "Update the client name to Vertex Global", "Remove line item 2", or "Switch template to Bold". In production, natural-language requests will be processed server-side by Groq via POST /api/quotations/{id}/chat/.'
    };
  }

  async function sendMessage(promptText) {
    const clean = (promptText || '').trim();
    if (!clean || isBusy) return;

    isBusy = true;
    const q = getActiveQuotation();
    QuoteStore.appendChatMessage(q.id, { role: 'user', text: clean });
    if (inputEl) {
      inputEl.value = '';
      inputEl.style.height = 'auto';
    }
    renderMessages();
    showTyping();

    // Call API adapter (mocked locally until Django 5 backend is live)
    await QuotationAPI.sendChatMessage(q.id, clean);

    setTimeout(function () {
      removeTyping();
      const freshQ = getActiveQuotation();
      const result = applyMockCommand(clean, freshQ);
      QuoteStore.appendChatMessage(freshQ.id, {
        role: 'assistant',
        text: result.text,
        badge: result.badge || ''
      });
      renderMessages();
      if (result.badge) {
        AppUI.toast(result.badge, 'success', 'AI Edit Applied');
      }
      isBusy = false;
    }, 520);
  }

  function init() {
    drawerEl = document.getElementById('aiDrawer');
    messagesEl = document.getElementById('aiMessages');
    inputEl = document.getElementById('aiChatInput');
    if (!drawerEl) return;

    const fab = document.getElementById('aiFabBtn');
    const navBtn = document.getElementById('navbarAiBtn');
    const closeBtn = document.getElementById('aiCloseBtn');
    const clearBtn = document.getElementById('aiClearChatBtn');
    const form = document.getElementById('aiChatForm');

    if (fab) fab.addEventListener('click', toggle);
    if (navBtn) navBtn.addEventListener('click', toggle);
    if (closeBtn) closeBtn.addEventListener('click', close);

    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        const q = getActiveQuotation();
        QuoteStore.clearChatHistory(q.id);
        renderMessages();
        AppUI.toast('Chat history cleared for ' + q.number + '.', 'info');
      });
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        sendMessage(inputEl.value);
      });
    }

    if (inputEl) {
      inputEl.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          sendMessage(inputEl.value);
        }
      });
      inputEl.addEventListener('input', function () {
        inputEl.style.height = 'auto';
        inputEl.style.height = Math.min(110, inputEl.scrollHeight) + 'px';
      });
    }

    document.querySelectorAll('#aiChips .ai-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        sendMessage(chip.getAttribute('data-prompt'));
      });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && drawerEl.classList.contains('open')) close();
    });

    window.addEventListener('quotation:updated', function () {
      renderHeader();
    });

    renderHeader();
    renderMessages();
  }

  document.addEventListener('DOMContentLoaded', init);

  window.QuoteAIChat = {
    open: open,
    close: close,
    toggle: toggle,
    send: sendMessage
  };
})(window);
