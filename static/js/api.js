/**
 * QuoteFlow AI — Django 5 & DRF API Adapter Layer
 * ----------------------------------------------------------------------------
 * Future backend endpoints supported:
 *   POST   /api/quotations/
 *   GET    /api/quotations/{id}/
 *   PUT    /api/quotations/{id}/
 *   POST   /api/quotations/{id}/submit/
 *   POST   /api/quotations/{id}/chat/
 *   GET    /api/quotations/{id}/chat/
 *   GET    /api/quotations/{id}/export/
 *   POST   /api/quotations/{id}/files/
 *   GET    /api/templates/
 *
 * SECURITY NOTE: Never place Groq or LLM API keys in frontend JavaScript.
 * Set API_CONFIG.useMock = false when connecting the live Django REST backend.
 */
(function (window) {
  'use strict';

  const API_CONFIG = {
    useMock: true,
    baseUrl: '/api'
  };

  function getCsrfToken() {
    const match = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
  }

  async function request(path, options) {
    const opts = Object.assign({ headers: {} }, options || {});
    opts.headers = Object.assign({
      'Accept': 'application/json',
      'X-CSRFToken': getCsrfToken()
    }, opts.headers);
    if (opts.body && !(opts.body instanceof FormData)) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body);
    }
    const res = await fetch(API_CONFIG.baseUrl + path, opts);
    if (!res.ok) {
      throw new Error('API request failed (' + res.status + '): ' + path);
    }
    const ct = res.headers.get('content-type') || '';
    return ct.includes('application/json') ? res.json() : res;
  }

  const ENDPOINT_REGISTRY = [
    { method: 'POST', path: '/api/quotations/', purpose: 'Create a new draft quotation' },
    { method: 'GET', path: '/api/quotations/{id}/', purpose: 'Retrieve quotation details & line items' },
    { method: 'PUT', path: '/api/quotations/{id}/', purpose: 'Update quotation (draft or post-submission)' },
    { method: 'POST', path: '/api/quotations/{id}/submit/', purpose: 'Submit quotation and transition status to SENT' },
    { method: 'POST', path: '/api/quotations/{id}/chat/', purpose: 'Send prompt to server-side Groq AI editor' },
    { method: 'GET', path: '/api/quotations/{id}/chat/', purpose: 'Fetch persisted AI chat history for quotation' },
    { method: 'GET', path: '/api/quotations/{id}/export/', purpose: 'Generate authoritative server-side A4 PDF' },
    { method: 'POST', path: '/api/quotations/{id}/files/', purpose: 'Upload company logo or authorised signature' },
    { method: 'GET', path: '/api/templates/', purpose: 'List available quotation layout templates' }
  ];

  const QuotationAPI = {
    config: API_CONFIG,
    endpoints: ENDPOINT_REGISTRY,

    /** POST /api/quotations/ */
    async createQuotation(payload) {
      if (API_CONFIG.useMock) {
        return QuoteStore.upsertQuotation(payload);
      }
      return request('/quotations/', { method: 'POST', body: payload });
    },

    /** GET /api/quotations/{id}/ */
    async getQuotation(id) {
      if (API_CONFIG.useMock) {
        return QuoteStore.getQuotation(id);
      }
      return request('/quotations/' + encodeURIComponent(id) + '/', { method: 'GET' });
    },

    /** PUT /api/quotations/{id}/ */
    async updateQuotation(id, payload) {
      if (API_CONFIG.useMock) {
        payload.id = id;
        return QuoteStore.upsertQuotation(payload);
      }
      return request('/quotations/' + encodeURIComponent(id) + '/', { method: 'PUT', body: payload });
    },

    /** POST /api/quotations/{id}/submit/ */
    async submitQuotation(id) {
      if (API_CONFIG.useMock) {
        const updated = QuoteStore.setQuotationStatus(id, 'SENT');
        if (updated) {
          QuoteStore.addNotification({
            title: updated.number + ' submitted',
            message: 'Status changed to SENT (local demo).',
            icon: 'bi-send-check-fill',
            color: '#4f46e5'
          });
        }
        return updated;
      }
      return request('/quotations/' + encodeURIComponent(id) + '/submit/', { method: 'POST' });
    },

    /** POST /api/quotations/{id}/chat/ */
    async sendChatMessage(id, promptText) {
      if (API_CONFIG.useMock) {
        // Delegated to QuoteAIChat mock interpreter inside ai_chat.js
        return { mock: true, quotationId: id, prompt: promptText };
      }
      return request('/quotations/' + encodeURIComponent(id) + '/chat/', {
        method: 'POST',
        body: { message: promptText }
      });
    },

    /** GET /api/quotations/{id}/chat/ */
    async getChatHistory(id) {
      if (API_CONFIG.useMock) {
        return QuoteStore.getChatHistory(id);
      }
      return request('/quotations/' + encodeURIComponent(id) + '/chat/', { method: 'GET' });
    },

    /** GET /api/quotations/{id}/export/ */
    getExportPdfUrl(id) {
      return API_CONFIG.baseUrl + '/quotations/' + encodeURIComponent(id) + '/export/';
    },

    /** POST /api/quotations/{id}/files/ */
    async uploadFile(id, fileType, dataUrl, meta) {
      if (API_CONFIG.useMock) {
        const q = QuoteStore.getQuotation(id);
        if (!q) return null;
        if (fileType === 'logo') {
          q.logoDataUrl = dataUrl;
          q.logoMeta = meta;
        } else if (fileType === 'signature') {
          q.signatureDataUrl = dataUrl;
          q.signatureMeta = meta;
        }
        return QuoteStore.upsertQuotation(q);
      }
      const formData = new FormData();
      formData.append('type', fileType);
      formData.append('file', meta && meta.rawFile ? meta.rawFile : dataUrl);
      return request('/quotations/' + encodeURIComponent(id) + '/files/', {
        method: 'POST',
        body: formData
      });
    },

    /** GET /api/templates/ */
    async getTemplates() {
      if (API_CONFIG.useMock) {
        return QuoteStore.getTemplates();
      }
      return request('/templates/', { method: 'GET' });
    }
  };

  window.QuotationAPI = QuotationAPI;
})(window);
