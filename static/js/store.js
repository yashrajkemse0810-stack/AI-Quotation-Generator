/**
 * QuoteFlow AI — Local State Store & Calculation Engine
 * Persists demo data in browser localStorage.
 * Designed to swap seamlessly to Django 5 + DRF backend via api.js.
 */
(function (window) {
  'use strict';

  const STORAGE_KEY = 'quoteflow_ai_state_v1';

  const CURRENCIES = {
    USD: { code: 'USD', symbol: '$', label: 'US Dollar ($)' },
    EUR: { code: 'EUR', symbol: '€', label: 'Euro (€)' },
    INR: { code: 'INR', symbol: '₹', label: 'Indian Rupee (₹)' },
    GBP: { code: 'GBP', symbol: '£', label: 'British Pound (£)' }
  };

  const TEMPLATES = [
    {
      id: 'classic',
      name: 'Classic',
      tagline: 'Timeless black & white business format',
      description: 'Traditional single-column layout with crisp serif heading, bordered ledger table, and structured signature block.',
      badge: 'Traditional',
      hasLogoSlot: true,
      hasSignatureSlot: true,
      accent: '#111827',
      features: ['Monochrome B&W', 'Single Column', 'Print Classic']
    },
    {
      id: 'modern',
      name: 'Modern',
      tagline: 'Vibrant indigo-violet header with top-right logo',
      description: 'Contemporary SaaS proposal aesthetic featuring a bold gradient header bar, top-right logo badge, and clean card strips.',
      badge: 'Most Popular',
      hasLogoSlot: true,
      hasSignatureSlot: true,
      accent: '#4f46e5',
      features: ['Gradient Header', 'Logo Top-Right', 'Modern Sans']
    },
    {
      id: 'minimal',
      name: 'Minimal',
      tagline: 'Generous whitespace and whisper-thin dividers',
      description: 'Editorial, ultra-clean aesthetic that keeps the spotlight on scope, pricing clarity, and refined typography.',
      badge: 'Editorial',
      hasLogoSlot: true,
      hasSignatureSlot: true,
      accent: '#64748b',
      features: ['Airy Whitespace', 'Thin Rules', 'Elegant']
    },
    {
      id: 'bold',
      name: 'Bold',
      tagline: 'High-impact dark hero with prominent grand total',
      description: 'Executive-ready presentation with deep navy contrast, strong indigo accents, and an unmistakable hero total callout.',
      badge: 'High Impact',
      hasLogoSlot: true,
      hasSignatureSlot: true,
      accent: '#0f172a',
      features: ['Strong Contrast', 'Hero Grand Total', 'Executive']
    },
    {
      id: 'corporate',
      name: 'Corporate',
      tagline: 'Polished formal layout for established businesses',
      description: 'Professional monochrome presentation with structured party details, a ledger-style table, and a restrained signature area.',
      badge: 'Professional',
      hasLogoSlot: true,
      hasSignatureSlot: true,
      accent: '#334155',
      features: ['Formal Layout', 'Ledger Table', 'Business Ready']
    },
    {
      id: 'creative',
      name: 'Creative',
      tagline: 'Energetic presentation for agencies and studios',
      description: 'Expressive dark-hero proposal with high-contrast totals and vivid accent cards for creative teams and campaigns.',
      badge: 'Creative',
      hasLogoSlot: true,
      hasSignatureSlot: true,
      accent: '#7c3aed',
      features: ['Accent Cards', 'Bold Hero', 'Agency Style']
    }
  ];

  // Utility helpers
  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function todayISO() {
    return new Date().toISOString().slice(0, 10);
  }

  function addDaysISO(dateStr, days) {
    const base = dateStr ? new Date(dateStr + 'T00:00:00') : new Date();
    base.setDate(base.getDate() + Number(days || 0));
    return base.toISOString().slice(0, 10);
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr + 'T00:00:00');
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function formatMoney(amount, currencyCode) {
    const code = CURRENCIES[currencyCode] ? currencyCode : 'USD';
    const num = Number(amount) || 0;
    try {
      return new Intl.NumberFormat(code === 'INR' ? 'en-IN' : 'en-US', {
        style: 'currency',
        currency: code,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }).format(num);
    } catch (_) {
      return CURRENCIES[code].symbol + num.toFixed(2);
    }
  }

  function uid(prefix) {
    return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }

  function getInitials(name) {
    if (!name) return 'QF';
    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(function (p) { return p.charAt(0).toUpperCase(); })
      .join('');
  }

  // Exact formula required by project brief:
  //   Line total before tax = Quantity * Unit price * (1 - Discount% / 100)
  //   Tax amount = Discounted line amount * Tax% / 100
  //   Grand total = Sum(discounted line amounts) + Sum(tax amounts)
  function calcLine(item) {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
    const discountPct = Math.min(100, Math.max(0, Number(item.discountPct) || 0));
    const taxPct = Math.min(100, Math.max(0, Number(item.taxPct) || 0));

    const gross = qty * unitPrice;
    const discountAmount = gross * (discountPct / 100);
    const beforeTax = gross - discountAmount;
    const taxAmount = beforeTax * (taxPct / 100);
    const total = beforeTax + taxAmount;

    return {
      gross: round2(gross),
      discountAmount: round2(discountAmount),
      beforeTax: round2(beforeTax),
      taxAmount: round2(taxAmount),
      total: round2(total)
    };
  }

  function calcTotals(items) {
    const list = Array.isArray(items) ? items : [];
    let subtotal = 0;       // Gross before discount
    let discountTotal = 0;  // Sum of discount amounts
    let taxableTotal = 0;   // Sum of discounted line amounts (before tax)
    let taxTotal = 0;       // Sum of tax amounts

    list.forEach(function (item) {
      const c = calcLine(item);
      subtotal += c.gross;
      discountTotal += c.discountAmount;
      taxableTotal += c.beforeTax;
      taxTotal += c.taxAmount;
    });

    const grandTotal = taxableTotal + taxTotal;
    return {
      subtotal: round2(subtotal),
      discountTotal: round2(discountTotal),
      taxableTotal: round2(taxableTotal),
      taxTotal: round2(taxTotal),
      grandTotal: round2(grandTotal)
    };
  }

  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  // Realistic seed dataset
  function buildSeedState() {
    const today = todayISO();
    const companyProfile = {
      name: 'Northstar Digital Labs Pvt. Ltd.',
      address: '410 Horizon Tech Park, Indiranagar\nBengaluru, KA 560038, India',
      email: 'billing@northstardigital.io',
      phone: '+91 80 4128 9200',
      taxId: '29AABCN4829K1Z5',
      website: 'https://northstardigital.io',
      defaultCurrency: 'USD',
      defaultTaxPct: 18,
      defaultValidityDays: 30,
      defaultPaymentTerms: '50% advance upon quotation acceptance; remaining 50% due within 15 days of final delivery (Net 15).',
      defaultDeliveryTimeline: '4–6 weeks from project kickoff and receipt of brand assets.',
      defaultNotes: 'Pricing includes weekly progress check-ins, staging deployment, and 30 days of post-launch warranty support.',
      defaultTerms: '1. Payment for this quotation is due by the date stated above.\n2. Any scope changes outside listed deliverables will be quoted separately.\n3. Late payments beyond due date may attract 1.5% monthly interest.\n4. All intellectual property transfers upon receipt of final payment.',
      userName: 'Aarav Mehta',
      userRole: 'Sales Director',
      userEmail: 'aarav@northstardigital.io',
      logoDataUrl: '',
      logoMeta: null,
      signatureDataUrl: '',
      signatureMeta: null
    };

    const clients = [
      {
        id: 'cli_acme',
        name: 'Acme Cloud Systems',
        contactPerson: 'Elena Rostova',
        email: 'procurement@acmecloud.io',
        phone: '+1 (415) 890-2341',
        address: '620 Mission St, Suite 900\nSan Francisco, CA 94105, USA'
      },
      {
        id: 'cli_veridian',
        name: 'Veridian Logistics GmbH',
        contactPerson: 'Lukas Weber',
        email: 'l.weber@veridian-logistics.de',
        phone: '+49 30 5683 2210',
        address: 'Torstraße 142, 10119\nBerlin, Germany'
      },
      {
        id: 'cli_solstice',
        name: 'Solstice Health India',
        contactPerson: 'Priya Nair',
        email: 'priya.nair@solsticehealth.in',
        phone: '+91 22 6140 8877',
        address: '14th Floor, One BKC, Bandra East\nMumbai, MH 400051, India'
      },
      {
        id: 'cli_albion',
        name: 'Albion FinTech Ltd.',
        contactPerson: 'Oliver Bennett',
        email: 'o.bennett@albionfintech.co.uk',
        phone: '+44 20 7946 0912',
        address: '28 Bishopsgate, Level 18\nLondon EC2N 4BQ, United Kingdom'
      },
      {
        id: 'cli_kestrel',
        name: 'Kestrel Retail Group',
        contactPerson: 'Maya Chen',
        email: 'maya@kestrelretail.com',
        phone: '+1 (212) 555-0194',
        address: '195 Broadway, Floor 12\nNew York, NY 10007, USA'
      },
      {
        id: 'cli_meridian',
        name: 'Meridian Energy Partners',
        contactPerson: 'Rohan Kulkarni',
        email: 'rohan@meridianenergy.in',
        phone: '+91 44 2815 4490',
        address: '72 Anna Salai, Teynampet\nChennai, TN 600006, India'
      }
    ];

    const quotations = [
      {
        id: 'QT-2026-1048',
        number: 'QT-2026-1048',
        reference: 'PO-ACME-2026-88',
        issueDate: addDaysISO(today, -2),
        validUntil: addDaysISO(today, 28),
        currency: 'USD',
        status: 'DRAFT',
        templateId: 'modern',
        company: {
          name: companyProfile.name,
          address: companyProfile.address,
          email: companyProfile.email,
          phone: companyProfile.phone,
          taxId: companyProfile.taxId
        },
        client: Object.assign({}, clients[0]),
        items: [
          { id: 'li_1', description: 'Discovery Workshop & Solution Architecture', quantity: 1, unitPrice: 2800, discountPct: 0, taxPct: 10 },
          { id: 'li_2', description: 'UI/UX Design System & Interactive Prototypes (Figma)', quantity: 1, unitPrice: 6400, discountPct: 5, taxPct: 10 },
          { id: 'li_3', description: 'Django 5 + DRF Backend API Development', quantity: 120, unitPrice: 85, discountPct: 0, taxPct: 10 },
          { id: 'li_4', description: 'QA Automation, Security Review & Cloud Deployment', quantity: 1, unitPrice: 3200, discountPct: 0, taxPct: 10 }
        ],
        paymentTerms: '40% upfront deposit, 40% at staging milestone, 20% upon production sign-off.',
        deliveryTimeline: '8 weeks from kickoff',
        notes: 'Includes dedicated Slack channel and bi-weekly executive sprint demos.',
        terms: companyProfile.defaultTerms,
        logoDataUrl: '',
        logoMeta: null,
        signatureDataUrl: '',
        signatureMeta: null,
        updatedAt: new Date().toISOString()
      },
      {
        id: 'QT-2026-1047',
        number: 'QT-2026-1047',
        reference: 'VLD-EU-409',
        issueDate: addDaysISO(today, -5),
        validUntil: addDaysISO(today, 25),
        currency: 'EUR',
        status: 'SENT',
        templateId: 'minimal',
        company: {
          name: companyProfile.name,
          address: companyProfile.address,
          email: companyProfile.email,
          phone: companyProfile.phone,
          taxId: companyProfile.taxId
        },
        client: Object.assign({}, clients[1]),
        items: [
          { id: 'li_21', description: 'Fleet Telemetry Dashboard Redesign', quantity: 1, unitPrice: 9500, discountPct: 0, taxPct: 19 },
          { id: 'li_22', description: 'Multi-language Localization (DE / EN / FR)', quantity: 3, unitPrice: 1100, discountPct: 10, taxPct: 19 },
          { id: 'li_23', description: 'Performance Optimization & Core Web Vitals Audit', quantity: 1, unitPrice: 2400, discountPct: 0, taxPct: 19 }
        ],
        paymentTerms: '50% on acceptance, 50% Net 30 after final acceptance.',
        deliveryTimeline: '6 weeks from contract signature',
        notes: 'VAT reverse-charge provisions may apply upon verification of EU VAT ID.',
        terms: companyProfile.defaultTerms,
        logoDataUrl: '',
        logoMeta: null,
        signatureDataUrl: '',
        signatureMeta: null,
        updatedAt: addDaysISO(today, -5) + 'T11:20:00Z'
      },
      {
        id: 'QT-2026-1046',
        number: 'QT-2026-1046',
        reference: 'SOL-PO-7721',
        issueDate: addDaysISO(today, -9),
        validUntil: addDaysISO(today, 21),
        currency: 'INR',
        status: 'ACCEPTED',
        templateId: 'bold',
        company: {
          name: companyProfile.name,
          address: companyProfile.address,
          email: companyProfile.email,
          phone: companyProfile.phone,
          taxId: companyProfile.taxId
        },
        client: Object.assign({}, clients[2]),
        items: [
          { id: 'li_31', description: 'Patient Portal Web Application (Django Templates + Bootstrap 5)', quantity: 1, unitPrice: 480000, discountPct: 5, taxPct: 18 },
          { id: 'li_32', description: 'WhatsApp & SMS Appointment Notification Gateway', quantity: 1, unitPrice: 95000, discountPct: 0, taxPct: 18 },
          { id: 'li_33', description: 'Annual Hosting, Monitoring & SLA Support', quantity: 1, unitPrice: 120000, discountPct: 10, taxPct: 18 }
        ],
        paymentTerms: '30% advance, 40% UAT release, 30% Go-Live.',
        deliveryTimeline: '10 weeks from PO receipt',
        notes: 'HIPAA-aligned encryption and audit logging enabled by default.',
        terms: companyProfile.defaultTerms,
        logoDataUrl: '',
        logoMeta: null,
        signatureDataUrl: '',
        signatureMeta: null,
        updatedAt: addDaysISO(today, -7) + 'T15:10:00Z'
      },
      {
        id: 'QT-2026-1045',
        number: 'QT-2026-1045',
        reference: 'ALB-Q4-112',
        issueDate: addDaysISO(today, -12),
        validUntil: addDaysISO(today, 18),
        currency: 'GBP',
        status: 'SENT',
        templateId: 'classic',
        company: {
          name: companyProfile.name,
          address: companyProfile.address,
          email: companyProfile.email,
          phone: companyProfile.phone,
          taxId: companyProfile.taxId
        },
        client: Object.assign({}, clients[3]),
        items: [
          { id: 'li_41', description: 'Automated KYC Onboarding Workflow Engine', quantity: 1, unitPrice: 14200, discountPct: 0, taxPct: 20 },
          { id: 'li_42', description: 'Penetration Testing & Compliance Documentation', quantity: 1, unitPrice: 3800, discountPct: 0, taxPct: 20 }
        ],
        paymentTerms: 'Net 15 from invoice issue date.',
        deliveryTimeline: '5 weeks',
        notes: 'Includes FCA readiness documentation checklist.',
        terms: companyProfile.defaultTerms,
        logoDataUrl: '',
        logoMeta: null,
        signatureDataUrl: '',
        signatureMeta: null,
        updatedAt: addDaysISO(today, -11) + 'T09:00:00Z'
      },
      {
        id: 'QT-2026-1044',
        number: 'QT-2026-1044',
        reference: 'KST-2026-019',
        issueDate: addDaysISO(today, -18),
        validUntil: addDaysISO(today, 12),
        currency: 'USD',
        status: 'ACCEPTED',
        templateId: 'modern',
        company: {
          name: companyProfile.name,
          address: companyProfile.address,
          email: companyProfile.email,
          phone: companyProfile.phone,
          taxId: companyProfile.taxId
        },
        client: Object.assign({}, clients[4]),
        items: [
          { id: 'li_51', description: 'E-Commerce Checkout Conversion Sprint', quantity: 1, unitPrice: 7500, discountPct: 10, taxPct: 8.875 },
          { id: 'li_52', description: 'A/B Testing Analytics & Tag Manager Setup', quantity: 2, unitPrice: 1400, discountPct: 0, taxPct: 8.875 }
        ],
        paymentTerms: '100% Net 30 upon completion.',
        deliveryTimeline: '3 weeks',
        notes: 'Estimated +12–18% checkout lift target based on prior benchmarks.',
        terms: companyProfile.defaultTerms,
        logoDataUrl: '',
        logoMeta: null,
        signatureDataUrl: '',
        signatureMeta: null,
        updatedAt: addDaysISO(today, -15) + 'T14:40:00Z'
      },
      {
        id: 'QT-2026-1043',
        number: 'QT-2026-1043',
        reference: 'MER-EN-55',
        issueDate: addDaysISO(today, -24),
        validUntil: addDaysISO(today, 6),
        currency: 'INR',
        status: 'REJECTED',
        templateId: 'classic',
        company: {
          name: companyProfile.name,
          address: companyProfile.address,
          email: companyProfile.email,
          phone: companyProfile.phone,
          taxId: companyProfile.taxId
        },
        client: Object.assign({}, clients[5]),
        items: [
          { id: 'li_61', description: 'Solar Grid Monitoring Mobile Companion App', quantity: 1, unitPrice: 650000, discountPct: 0, taxPct: 18 },
          { id: 'li_62', description: 'IoT Broker Integration & Alerting Rules', quantity: 1, unitPrice: 180000, discountPct: 0, taxPct: 18 }
        ],
        paymentTerms: '50% advance, 50% on delivery.',
        deliveryTimeline: '12 weeks',
        notes: 'Client deferred initiative to Q2 fiscal cycle.',
        terms: companyProfile.defaultTerms,
        logoDataUrl: '',
        logoMeta: null,
        signatureDataUrl: '',
        signatureMeta: null,
        updatedAt: addDaysISO(today, -20) + 'T16:15:00Z'
      },
      {
        id: 'QT-2026-1042',
        number: 'QT-2026-1042',
        reference: 'ACME-RET-04',
        issueDate: addDaysISO(today, -27),
        validUntil: addDaysISO(today, 3),
        currency: 'USD',
        status: 'DRAFT',
        templateId: 'minimal',
        company: {
          name: companyProfile.name,
          address: companyProfile.address,
          email: companyProfile.email,
          phone: companyProfile.phone,
          taxId: companyProfile.taxId
        },
        client: Object.assign({}, clients[0]),
        items: [
          { id: 'li_71', description: 'Monthly Engineering Retainer (40 hrs)', quantity: 3, unitPrice: 3600, discountPct: 5, taxPct: 0 }
        ],
        paymentTerms: 'Billed on the 1st of each month, Net 15.',
        deliveryTimeline: 'Quarterly engagement',
        notes: 'Unused hours roll over up to 10 hours per month.',
        terms: companyProfile.defaultTerms,
        logoDataUrl: '',
        logoMeta: null,
        signatureDataUrl: '',
        signatureMeta: null,
        updatedAt: addDaysISO(today, -27) + 'T10:00:00Z'
      }
    ];

    const notifications = [
      { id: 'nt_1', title: 'QT-2026-1046 accepted', message: 'Solstice Health India accepted your quotation.', time: '2 hours ago', unread: true, icon: 'bi-check-circle-fill', color: '#10b981' },
      { id: 'nt_2', title: 'QT-2026-1047 viewed', message: 'Veridian Logistics GmbH opened the proposal link.', time: 'Yesterday', unread: true, icon: 'bi-eye-fill', color: '#4f46e5' },
      { id: 'nt_3', title: 'Draft ready to review', message: 'QT-2026-1048 for Acme Cloud Systems has no logo uploaded yet.', time: '2 days ago', unread: false, icon: 'bi-exclamation-circle-fill', color: '#f59e0b' }
    ];

    return {
      companyProfile: companyProfile,
      clients: clients,
      quotations: quotations,
      activeQuotationId: 'QT-2026-1048',
      nextNumberSeq: 1049,
      settings: {
        numberPrefix: 'QT-2026-',
        dateFormat: 'DD MMM YYYY',
        autoSaveDrafts: true,
        compactTables: false
      },
      notifications: notifications,
      chatHistory: {}
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = buildSeedState();
        saveState(seed);
        return seed;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.quotations)) {
        const seed = buildSeedState();
        saveState(seed);
        return seed;
      }
      return parsed;
    } catch (e) {
      console.warn('QuoteFlow store fallback to seed state:', e);
      return buildSeedState();
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      console.error('Failed to persist state in localStorage (possibly storage quota exceeded):', e);
      if (window.AppUI && window.AppUI.toast) {
        window.AppUI.toast('Browser storage limit reached. Try uploading a smaller image.', 'warning');
      }
      return false;
    }
  }

  let _state = loadState();

  function emitUpdate(detail) {
    try {
      window.dispatchEvent(new CustomEvent('quotation:updated', { detail: detail || {} }));
    } catch (_) {}
  }

  const Store = {
    CURRENCIES: CURRENCIES,
    TEMPLATES: TEMPLATES,
    escapeHtml: escapeHtml,
    todayISO: todayISO,
    addDaysISO: addDaysISO,
    formatDate: formatDate,
    formatMoney: formatMoney,
    getInitials: getInitials,
    uid: uid,
    calcLine: calcLine,
    calcTotals: calcTotals,

    getState: function () { return _state; },

    reload: function () {
      _state = loadState();
      return _state;
    },

    resetDemoData: function () {
      _state = buildSeedState();
      saveState(_state);
      emitUpdate({ type: 'reset' });
      return _state;
    },

    getCompanyProfile: function () { return _state.companyProfile; },
    saveCompanyProfile: function (profile) {
      _state.companyProfile = Object.assign({}, _state.companyProfile, profile);
      saveState(_state);
      emitUpdate({ type: 'company' });
    },

    getSettings: function () { return _state.settings; },
    saveSettings: function (settings) {
      _state.settings = Object.assign({}, _state.settings, settings);
      saveState(_state);
      emitUpdate({ type: 'settings' });
    },

    getTemplates: function () { return TEMPLATES; },
    getTemplateById: function (id) {
      return TEMPLATES.find(function (t) { return t.id === id; }) || TEMPLATES[1];
    },

    getClients: function () { return _state.clients; },
    saveClient: function (client) {
      if (!client.id) {
        client.id = uid('cli');
        _state.clients.unshift(client);
      } else {
        const idx = _state.clients.findIndex(function (c) { return c.id === client.id; });
        if (idx >= 0) _state.clients[idx] = Object.assign({}, _state.clients[idx], client);
        else _state.clients.unshift(client);
      }
      saveState(_state);
      emitUpdate({ type: 'clients' });
      return client;
    },
    deleteClient: function (id) {
      _state.clients = _state.clients.filter(function (c) { return c.id !== id; });
      saveState(_state);
      emitUpdate({ type: 'clients' });
    },

    getQuotations: function () { return _state.quotations; },

    getQuotation: function (id) {
      if (!id) return null;
      return _state.quotations.find(function (q) { return q.id === id || q.number === id; }) || null;
    },

    getActiveQuotationId: function () {
      const params = new URLSearchParams(window.location.search);
      const qParam = params.get('id');
      if (qParam && this.getQuotation(qParam)) {
        _state.activeQuotationId = qParam;
        saveState(_state);
        return qParam;
      }
      if (_state.activeQuotationId && this.getQuotation(_state.activeQuotationId)) {
        return _state.activeQuotationId;
      }
      if (_state.quotations.length > 0) {
        _state.activeQuotationId = _state.quotations[0].id;
        saveState(_state);
        return _state.activeQuotationId;
      }
      return null;
    },

    setActiveQuotationId: function (id) {
      _state.activeQuotationId = id;
      saveState(_state);
      emitUpdate({ type: 'active', id: id });
    },

    getActiveQuotation: function () {
      const id = this.getActiveQuotationId();
      return this.getQuotation(id);
    },

    generateNextNumber: function () {
      const prefix = (_state.settings && _state.settings.numberPrefix) || 'QT-2026-';
      let seq = Number(_state.nextNumberSeq) || 1049;
      while (_state.quotations.some(function (q) { return q.number === prefix + seq || q.id === prefix + seq; })) {
        seq++;
      }
      return prefix + seq;
    },

    createBlankQuotation: function (prefillClient) {
      const cp = _state.companyProfile;
      const number = this.generateNextNumber();
      const today = todayISO();
      const validityDays = Number(cp.defaultValidityDays) || 30;
      return {
        id: number,
        number: number,
        reference: '',
        issueDate: today,
        validUntil: addDaysISO(today, validityDays),
        currency: cp.defaultCurrency || 'USD',
        status: 'DRAFT',
        templateId: 'modern',
        company: {
          name: cp.name || '',
          address: cp.address || '',
          email: cp.email || '',
          phone: cp.phone || '',
          taxId: cp.taxId || ''
        },
        client: prefillClient ? {
          id: prefillClient.id || '',
          name: prefillClient.name || '',
          contactPerson: prefillClient.contactPerson || '',
          address: prefillClient.address || '',
          email: prefillClient.email || '',
          phone: prefillClient.phone || ''
        } : {
          id: '',
          name: '',
          contactPerson: '',
          address: '',
          email: '',
          phone: ''
        },
        items: [
          {
            id: uid('li'),
            description: 'Discovery & Requirements Specification',
            quantity: 1,
            unitPrice: 1500,
            discountPct: 0,
            taxPct: Number(cp.defaultTaxPct) || 0
          }
        ],
        paymentTerms: cp.defaultPaymentTerms || '',
        deliveryTimeline: cp.defaultDeliveryTimeline || '',
        notes: cp.defaultNotes || '',
        terms: cp.defaultTerms || '',
        logoDataUrl: cp.logoDataUrl || '',
        logoMeta: cp.logoMeta || null,
        signatureDataUrl: cp.signatureDataUrl || '',
        signatureMeta: cp.signatureMeta || null,
        updatedAt: new Date().toISOString()
      };
    },

    upsertQuotation: function (quotation, options) {
      const opts = options || {};
      const copy = JSON.parse(JSON.stringify(quotation));
      copy.updatedAt = new Date().toISOString();
      if (!copy.id) copy.id = copy.number || this.generateNextNumber();
      if (!copy.number) copy.number = copy.id;

      const idx = _state.quotations.findIndex(function (q) { return q.id === copy.id; });
      if (idx >= 0) {
        _state.quotations[idx] = copy;
      } else {
        _state.quotations.unshift(copy);
        // bump seq if matches default pattern
        const m = copy.number.match(/(\d+)$/);
        if (m) {
          const n = parseInt(m[1], 10);
          if (n >= (_state.nextNumberSeq || 1049)) _state.nextNumberSeq = n + 1;
        }
      }
      _state.activeQuotationId = copy.id;
      const ok = saveState(_state);
      if (!opts.silent) {
        emitUpdate({ type: 'save', id: copy.id, source: opts.source || 'ui' });
      }
      return ok ? copy : null;
    },

    duplicateQuotation: function (id) {
      const orig = this.getQuotation(id);
      if (!orig) return null;
      const copy = JSON.parse(JSON.stringify(orig));
      const newNum = this.generateNextNumber();
      copy.id = newNum;
      copy.number = newNum;
      copy.status = 'DRAFT';
      copy.issueDate = todayISO();
      copy.validUntil = addDaysISO(copy.issueDate, Number(_state.companyProfile.defaultValidityDays) || 30);
      copy.items = (copy.items || []).map(function (it) {
        return Object.assign({}, it, { id: uid('li') });
      });
      return this.upsertQuotation(copy);
    },

    deleteQuotation: function (id) {
      _state.quotations = _state.quotations.filter(function (q) { return q.id !== id; });
      if (_state.activeQuotationId === id) {
        _state.activeQuotationId = _state.quotations.length ? _state.quotations[0].id : null;
      }
      saveState(_state);
      emitUpdate({ type: 'delete', id: id });
    },

    setQuotationStatus: function (id, status) {
      const q = this.getQuotation(id);
      if (!q) return null;
      q.status = status;
      q.updatedAt = new Date().toISOString();
      saveState(_state);
      emitUpdate({ type: 'status', id: id, status: status });
      return q;
    },

    getNotifications: function () { return _state.notifications || []; },
    addNotification: function (notif) {
      if (!Array.isArray(_state.notifications)) _state.notifications = [];
      _state.notifications.unshift(Object.assign({
        id: uid('nt'),
        time: 'Just now',
        unread: true,
        icon: 'bi-info-circle-fill',
        color: '#4f46e5'
      }, notif));
      if (_state.notifications.length > 15) _state.notifications.length = 15;
      saveState(_state);
      emitUpdate({ type: 'notifications' });
    },
    markAllNotificationsRead: function () {
      (_state.notifications || []).forEach(function (n) { n.unread = false; });
      saveState(_state);
      emitUpdate({ type: 'notifications' });
    },

    getChatHistory: function (quotationId) {
      if (!_state.chatHistory) _state.chatHistory = {};
      const key = quotationId || '_global';
      if (!Array.isArray(_state.chatHistory[key])) {
        _state.chatHistory[key] = [];
      }
      return _state.chatHistory[key];
    },
    appendChatMessage: function (quotationId, message) {
      const list = this.getChatHistory(quotationId);
      list.push(Object.assign({ id: uid('msg'), timestamp: new Date().toISOString() }, message));
      saveState(_state);
      return list;
    },
    clearChatHistory: function (quotationId) {
      if (!_state.chatHistory) _state.chatHistory = {};
      _state.chatHistory[quotationId || '_global'] = [];
      saveState(_state);
    },

    getStats: function () {
      const qs = _state.quotations || [];
      return {
        total: qs.length,
        draft: qs.filter(function (q) { return q.status === 'DRAFT'; }).length,
        sent: qs.filter(function (q) { return q.status === 'SENT'; }).length,
        accepted: qs.filter(function (q) { return q.status === 'ACCEPTED'; }).length,
        rejected: qs.filter(function (q) { return q.status === 'REJECTED'; }).length
      };
    }
  };

  window.QuoteStore = Store;
})(window);
