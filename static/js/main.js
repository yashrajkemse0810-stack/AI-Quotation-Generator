/**
 * QuoteFlow AI — Application Shell & Shared UI Utilities
 * Handles navigation highlighting, mobile sidebar, notifications, search,
 * toast alerts, confirmation modal, and workflow stepper state.
 */
(function (window) {
  'use strict';

  function toast(message, type, title) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const t = type || 'info';
    const icons = {
      success: 'bi-check-circle-fill text-success',
      error: 'bi-x-circle-fill text-danger',
      warning: 'bi-exclamation-triangle-fill text-warning',
      info: 'bi-info-circle-fill text-info'
    };
    const el = document.createElement('div');
    el.className = 'saas-toast ' + t;
    el.innerHTML =
      '<i class="bi ' + (icons[t] || icons.info) + ' mt-1 flex-shrink-0"></i>' +
      '<div class="flex-fill">' +
        (title ? '<div class="fw-bold mb-1">' + QuoteStore.escapeHtml(title) + '</div>' : '') +
        '<div>' + QuoteStore.escapeHtml(message) + '</div>' +
      '</div>' +
      '<button type="button" class="btn-close btn-close-white ms-2" style="font-size:10px;opacity:0.65;" aria-label="Close"></button>';
    el.querySelector('.btn-close').addEventListener('click', function () { el.remove(); });
    container.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) {
        el.style.opacity = '0';
        el.style.transition = 'opacity 0.25s ease';
        setTimeout(function () { el.remove(); }, 260);
      }
    }, 4200);
  }

  function confirmDialog(options) {
    return new Promise(function (resolve) {
      const modalEl = document.getElementById('confirmModal');
      if (!modalEl || typeof bootstrap === 'undefined') {
        resolve(window.confirm(options.message || 'Are you sure?'));
        return;
      }
      document.getElementById('confirmModalTitle').textContent = options.title || 'Confirm action';
      document.getElementById('confirmModalMessage').textContent = options.message || 'Are you sure?';
      const okBtn = document.getElementById('confirmModalOkBtn');
      okBtn.textContent = options.confirmText || 'Confirm';
      okBtn.className = 'btn btn-sm px-3 ' + (options.btnClass || 'btn-danger');
      const iconWrap = document.getElementById('confirmModalIcon');
      if (options.variant === 'primary') {
        iconWrap.style.background = '#eef2ff';
        iconWrap.style.color = '#4f46e5';
        iconWrap.innerHTML = '<i class="bi bi-question-circle"></i>';
      } else {
        iconWrap.style.background = '#fff1f2';
        iconWrap.style.color = '#e11d48';
        iconWrap.innerHTML = '<i class="bi bi-exclamation-triangle"></i>';
      }

      const bsModal = bootstrap.Modal.getOrCreateInstance(modalEl);
      let decided = false;

      function onOk() {
        decided = true;
        cleanup();
        bsModal.hide();
        resolve(true);
      }
      function onHide() {
        cleanup();
        if (!decided) resolve(false);
      }
      function cleanup() {
        okBtn.removeEventListener('click', onOk);
        modalEl.removeEventListener('hidden.bs.modal', onHide);
      }

      okBtn.addEventListener('click', onOk);
      modalEl.addEventListener('hidden.bs.modal', onHide);
      bsModal.show();
    });
  }

  function statusBadgeHtml(status) {
    const s = (status || 'DRAFT').toUpperCase();
    const map = {
      DRAFT: { cls: 'status-draft', label: 'Draft' },
      SENT: { cls: 'status-sent', label: 'Sent' },
      ACCEPTED: { cls: 'status-accepted', label: 'Accepted' },
      REJECTED: { cls: 'status-rejected', label: 'Rejected' }
    };
    const info = map[s] || map.DRAFT;
    return '<span class="status-badge ' + info.cls + '">' + info.label + '</span>';
  }

  function updateSidebarAndNavbar() {
    const pageId = document.body.getAttribute('data-page') || 'dashboard';
    const navMap = {
      dashboard: 'dashboard',
      quotations: 'quotations',
      create: 'create',
      edit: 'quotations',
      templates: 'templates',
      branding: 'create',
      preview: 'quotations',
      clients: 'clients',
      company: 'company',
      settings: 'settings'
    };
    const activeKey = navMap[pageId] || pageId;

    document.querySelectorAll('.sidebar-link[data-nav]').forEach(function (link) {
      link.classList.toggle('active', link.getAttribute('data-nav') === activeKey);
    });

    const stats = QuoteStore.getStats();
    const qCountEl = document.getElementById('sidebarQuoteCount');
    if (qCountEl) qCountEl.textContent = stats.total;
    const cCountEl = document.getElementById('sidebarClientCount');
    if (cCountEl) cCountEl.textContent = QuoteStore.getClients().length;

    // Breadcrumb
    const crumbLabels = {
      dashboard: 'Dashboard',
      quotations: 'Quotations',
      create: 'Create Quotation',
      templates: 'Template Selection',
      branding: 'Logo & Signature',
      preview: 'Quotation Preview',
      edit: 'Edit Quotation',
      clients: 'Clients',
      company: 'Company Profile',
      settings: 'Settings'
    };
    const crumbEl = document.getElementById('navbarCrumbCurrent');
    if (crumbEl) crumbEl.textContent = crumbLabels[pageId] || 'Workspace';

    // Profile info
    const cp = QuoteStore.getCompanyProfile();
    const name = cp.userName || 'Aarav Mehta';
    const initials = QuoteStore.getInitials(name);
    ['sidebarUserName', 'navbarUserName'].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.textContent = name;
    });
    ['sidebarUserInitials', 'navbarUserInitials'].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.textContent = initials;
    });
    const roleEl = document.getElementById('sidebarUserRole');
    if (roleEl) roleEl.textContent = cp.userRole || 'Sales Director';
    const emailEl = document.getElementById('navbarUserEmail');
    if (emailEl) emailEl.textContent = cp.userEmail || cp.email || '';


    // Notifications
    renderNotifications();
  }

  function renderNotifications() {
    const list = document.getElementById('notificationsList');
    const dot = document.getElementById('notifUnreadDot');
    if (!list) return;
    const items = QuoteStore.getNotifications();
    const hasUnread = items.some(function (n) { return n.unread; });
    if (dot) dot.style.display = hasUnread ? 'block' : 'none';
    if (!items.length) {
      list.innerHTML = '<div class="p-4 text-center small text-muted">You are all caught up!</div>';
      return;
    }
    list.innerHTML = items.map(function (n) {
      return (
        '<div class="notif-item ' + (n.unread ? 'unread' : '') + '">' +
          '<i class="bi ' + QuoteStore.escapeHtml(n.icon || 'bi-info-circle-fill') + ' fs-6 mt-1 flex-shrink-0" style="color:' + QuoteStore.escapeHtml(n.color || '#4f46e5') + ';"></i>' +
          '<div class="min-w-0 flex-fill">' +
            '<div class="fw-semibold text-dark">' + QuoteStore.escapeHtml(n.title) + '</div>' +
            '<div class="text-muted">' + QuoteStore.escapeHtml(n.message) + '</div>' +
            '<div class="text-muted mt-1" style="font-size:11px;">' + QuoteStore.escapeHtml(n.time) + '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  function updateStepper(currentStep) {
    const stepper = document.getElementById('workflowStepper');
    if (!stepper) return;
    stepper.querySelectorAll('.step-item').forEach(function (el) {
      const s = Number(el.getAttribute('data-step'));
      el.classList.remove('active', 'completed');
      if (s === currentStep) el.classList.add('active');
      else if (s < currentStep) el.classList.add('completed');
    });
    stepper.querySelectorAll('.step-connector').forEach(function (el) {
      const c = Number(el.getAttribute('data-connector'));
      el.classList.toggle('completed', c < currentStep);
    });
  }

  function initShellEvents() {
    // Mobile sidebar toggle
    const mobileBtn = document.getElementById('mobileMenuBtn');
    const sidebar = document.getElementById('appSidebar');
    const backdrop = document.getElementById('sidebarBackdrop');

    function closeSidebar() {
      if (sidebar) sidebar.classList.remove('open');
      if (backdrop) backdrop.classList.remove('show');
    }

    if (mobileBtn && sidebar && backdrop) {
      mobileBtn.addEventListener('click', function () {
        sidebar.classList.toggle('open');
        backdrop.classList.toggle('show');
      });
      backdrop.addEventListener('click', closeSidebar);
    }

    // Mark all notifications read
    const markAllBtn = document.getElementById('markAllReadBtn');
    if (markAllBtn) {
      markAllBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        QuoteStore.markAllNotificationsRead();
        toast('All notifications marked as read.', 'info');
      });
    }

    // Sidebar Reset Demo Data
    const resetBtn = document.getElementById('sidebarResetDemoBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', async function () {
        const ok = await confirmDialog({
          title: 'Reset demo data?',
          message: 'This restores all sample quotations, clients, and company defaults to their initial state.',
          confirmText: 'Reset Data'
        });
        if (ok) {
          QuoteStore.resetDemoData();
          toast('Sample demo data has been restored.', 'success');
          setTimeout(function () { window.location.reload(); }, 450);
        }
      });
    }

    // Global search input
    const globalSearch = document.getElementById('globalSearchInput');
    if (globalSearch) {
      globalSearch.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          const val = globalSearch.value.trim();
          const pageSearch = document.getElementById('tableSearchInput');
          if (pageSearch) {
            pageSearch.value = val;
            pageSearch.dispatchEvent(new Event('input'));
          } else {
            window.location.href = '/quotations/?q=' + encodeURIComponent(val);
          }
        }
      });
    }

    // Keyboard shortcuts: Cmd/Ctrl + K -> search
    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (globalSearch) globalSearch.focus();
      }
    });

    // React to store updates
    window.addEventListener('quotation:updated', updateSidebarAndNavbar);
  }

  document.addEventListener('DOMContentLoaded', function () {
    updateSidebarAndNavbar();
    initShellEvents();
  });

  window.AppUI = {
    toast: toast,
    confirm: confirmDialog,
    statusBadge: statusBadgeHtml,
    updateStepper: updateStepper,
    refreshShell: updateSidebarAndNavbar
  };
})(window);
