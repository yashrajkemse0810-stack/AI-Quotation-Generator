/**
 * QuoteFlow AI — Secondary Pages Controller
 * Handles Clients Directory, Company Profile, and Settings screens.
 */
(function () {
  'use strict';

  const page = document.body.getAttribute('data-page');

  /* ============================================================
     CLIENTS PAGE
     ============================================================ */
  function initClients() {
    let query = '';
    const modalEl = document.getElementById('clientModal');
    const bsModal = modalEl ? bootstrap.Modal.getOrCreateInstance(modalEl) : null;

    function render() {
      const clients = QuoteStore.getClients();
      const quotes = QuoteStore.getQuotations();
      const filtered = clients.filter(function (c) {
        if (!query) return true;
        return [c.name, c.contactPerson, c.email, c.phone, c.address].join(' ').toLowerCase().includes(query);
      });

      document.getElementById('clientsTotalBadge').textContent = clients.length;
      const tbody = document.getElementById('clientsTableBody');
      if (!filtered.length) {
        tbody.innerHTML = '<tr><td colspan="5"><div class="empty-state"><h6 class="fw-bold text-dark">No clients found</h6><p class="small mb-0">Add a client to quickly prefill future quotations.</p></div></td></tr>';
        return;
      }

      const esc = QuoteStore.escapeHtml;
      tbody.innerHTML = filtered.map(function (c) {
        const qCount = quotes.filter(function (q) {
          return q.client && (q.client.id === c.id || (q.client.name || '').toLowerCase() === (c.name || '').toLowerCase());
        }).length;
        return (
          '<tr>' +
            '<td>' +
              '<div class="d-flex align-items-center gap-2">' +
                '<span class="avatar-circle avatar-sm" style="background:#eef2ff;color:#4f46e5;">' + esc(QuoteStore.getInitials(c.name)) + '</span>' +
                '<div><div class="fw-semibold text-dark">' + esc(c.name) + '</div><div class="small text-muted text-truncate" style="max-width:230px;">' + esc((c.address || '').replace(/\n/g, ', ')) + '</div></div>' +
              '</div>' +
            '</td>' +
            '<td>' + esc(c.contactPerson || '—') + '</td>' +
            '<td><div>' + esc(c.email || '—') + '</div><div class="small text-muted">' + esc(c.phone || '') + '</div></td>' +
            '<td><span class="badge bg-light text-dark border">' + qCount + (qCount === 1 ? ' quote' : ' quotes') + '</span></td>' +
            '<td class="text-end text-nowrap">' +
              '<a href="/quotations/create/?client=' + encodeURIComponent(c.id) + '" class="btn btn-sm btn-soft-primary me-1"><i class="bi bi-plus-lg"></i> New Quote</a>' +
              '<button type="button" class="icon-btn" data-edit-cli="' + esc(c.id) + '" title="Edit"><i class="bi bi-pencil"></i></button>' +
              '<button type="button" class="icon-btn text-danger" data-del-cli="' + esc(c.id) + '" title="Delete"><i class="bi bi-trash3"></i></button>' +
            '</td>' +
          '</tr>'
        );
      }).join('');

      tbody.querySelectorAll('[data-edit-cli]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const c = QuoteStore.getClients().find(function (x) { return x.id === btn.getAttribute('data-edit-cli'); });
          if (!c) return;
          document.getElementById('clientModalTitle').textContent = 'Edit Client';
          document.getElementById('cliId').value = c.id;
          document.getElementById('cliName').value = c.name || '';
          document.getElementById('cliContact').value = c.contactPerson || '';
          document.getElementById('cliPhone').value = c.phone || '';
          document.getElementById('cliEmail').value = c.email || '';
          document.getElementById('cliAddress').value = c.address || '';
          bsModal.show();
        });
      });

      tbody.querySelectorAll('[data-del-cli]').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          const id = btn.getAttribute('data-del-cli');
          const ok = await AppUI.confirm({
            title: 'Delete client?',
            message: 'Remove this client from your saved directory? Existing quotations will keep their snapshot.',
            confirmText: 'Delete'
          });
          if (ok) {
            QuoteStore.deleteClient(id);
            AppUI.toast('Client removed.', 'info');
          }
        });
      });
    }

    document.getElementById('addClientBtn').addEventListener('click', function () {
      document.getElementById('clientModalTitle').textContent = 'Add Client';
      document.getElementById('clientForm').reset();
      document.getElementById('cliId').value = '';
      bsModal.show();
    });

    document.getElementById('clientForm').addEventListener('submit', function (e) {
      e.preventDefault();
      const client = {
        id: document.getElementById('cliId').value || undefined,
        name: document.getElementById('cliName').value.trim(),
        contactPerson: document.getElementById('cliContact').value.trim(),
        phone: document.getElementById('cliPhone').value.trim(),
        email: document.getElementById('cliEmail').value.trim(),
        address: document.getElementById('cliAddress').value.trim()
      };
      QuoteStore.saveClient(client);
      bsModal.hide();
      AppUI.toast('Client "' + client.name + '" saved.', 'success');
    });

    document.getElementById('clientSearchInput').addEventListener('input', function () {
      query = this.value.trim().toLowerCase();
      render();
    });

    window.addEventListener('quotation:updated', render);
    render();
  }

  /* ============================================================
     COMPANY PROFILE PAGE
     ============================================================ */
  function initCompany() {
    const cp = QuoteStore.getCompanyProfile();
    const map = {
      cpName: 'name', cpAddress: 'address', cpEmail: 'email', cpPhone: 'phone',
      cpTaxId: 'taxId', cpWebsite: 'website', cpPaymentTerms: 'defaultPaymentTerms',
      cpDelivery: 'defaultDeliveryTimeline', cpNotes: 'defaultNotes', cpTerms: 'defaultTerms',
      cpUserName: 'userName', cpUserRole: 'userRole', cpUserEmail: 'userEmail',
      cpCurrency: 'defaultCurrency', cpTaxPct: 'defaultTaxPct', cpValidityDays: 'defaultValidityDays'
    };

    Object.keys(map).forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.value = cp[map[id]] !== undefined && cp[map[id]] !== null ? cp[map[id]] : '';
    });

    function save() {
      const form = document.getElementById('companyProfileForm');
      if (form && !form.reportValidity()) return;
      const updated = {};
      Object.keys(map).forEach(function (id) {
        const el = document.getElementById(id);
        if (!el) return;
        updated[map[id]] = el.type === 'number' ? Number(el.value) || 0 : el.value.trim();
      });
      QuoteStore.saveCompanyProfile(updated);
      AppUI.toast('Company profile saved! New quotations will prefill these defaults.', 'success');
    }

    document.getElementById('saveCompanyTopBtn').addEventListener('click', save);
    document.getElementById('companyProfileForm').addEventListener('submit', function (e) {
      e.preventDefault();
      save();
    });
  }

  /* ============================================================
     SETTINGS PAGE
     ============================================================ */
  function initSettings() {
    const s = QuoteStore.getSettings();
    document.getElementById('setPrefix').value = s.numberPrefix || 'QT-2026-';
    document.getElementById('setAutoSave').checked = s.autoSaveDrafts !== false;
    document.getElementById('setNextPreview').textContent = QuoteStore.generateNextNumber();

    document.getElementById('settingsForm').addEventListener('submit', function (e) {
      e.preventDefault();
      QuoteStore.saveSettings({
        numberPrefix: document.getElementById('setPrefix').value.trim() || 'QT-2026-',
        autoSaveDrafts: document.getElementById('setAutoSave').checked
      });
      document.getElementById('setNextPreview').textContent = QuoteStore.generateNextNumber();
      AppUI.toast('Workspace preferences updated.', 'success');
    });

    document.getElementById('exportJsonBtn').addEventListener('click', function () {
      const data = JSON.stringify(QuoteStore.getState(), null, 2);
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'quoteflow-demo-backup.json';
      a.click();
      URL.revokeObjectURL(url);
      AppUI.toast('Demo JSON backup downloaded.', 'success');
    });

    document.getElementById('settingsResetBtn').addEventListener('click', async function () {
      const ok = await AppUI.confirm({
        title: 'Reset all demo data?',
        message: 'This clears local changes and restores the default sample quotations and clients.',
        confirmText: 'Reset Now'
      });
      if (ok) {
        QuoteStore.resetDemoData();
        AppUI.toast('Demo data restored to defaults.', 'success');
        document.getElementById('setNextPreview').textContent = QuoteStore.generateNextNumber();
      }
    });

  }

  document.addEventListener('DOMContentLoaded', function () {
    if (page === 'clients') initClients();
    else if (page === 'company') initCompany();
    else if (page === 'settings') initSettings();
  });
})();
