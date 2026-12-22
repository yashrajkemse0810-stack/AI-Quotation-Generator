# QuoteFlow AI — Quotation Generator Frontend

A Django 5 template-compatible quotation workspace with a warm ivory, evergreen, and clay color palette, built with HTML5, CSS3, Bootstrap 5, Bootstrap Icons, and modular vanilla JavaScript.

> **Demo Mode Notice:** The current build runs completely in the browser using realistic sample data persisted in `localStorage`. No backend calls or live Groq API keys are present in frontend JavaScript.

## Quick Start (Local Preview)

Run the zero-dependency frontend preview server:

```bash
cd AI-Quotation-Generator
python preview_server.py
```

Then open **http://127.0.0.1:8000/** in your browser. (Optional custom port: `python3 preview_server.py 8080`.)

## Public Pages

- `/home/` — public landing page and product overview.
- `/about/` — product approach and principles.
- `/contact/` — getting-started links and a note that a contact channel must be configured before publishing.

The public pages share a visitor navigation and footer. `/` remains the protected workspace dashboard.

## Authentication Screens

- `/login/` — responsive sign-in page with email/password validation and show/hide password.
- `/register/` — account creation with name, optional company, email, password strength, confirmation and duplicate-email checks.
- Protected workspace routes redirect to sign-in when no local demo session exists. Sign out is available from the profile menu.

**Frontend-only authentication notice:** accounts and password hashes are stored in this browser for demonstration. This is not production authentication and does not protect data across devices. Connect a secure backend authentication system before real use.

## Screens Included

| Route | Screen | Highlights |
| --- | --- | --- |
| `/home/` | **Public Home** | Product introduction and workspace highlights |
| `/about/` | **About** | Product approach and principles |
| `/contact/` | **Contact** | Getting-started links and contact setup note |
| `/login/` | **Login** | Responsive sign-in form and local demo session |
| `/register/` | **Register** | Account creation, validation and password strength feedback |
| `/` | **Dashboard** | KPI cards (Total, Draft, Sent, Accepted), win rate, pipeline bars, recent quotations table with search/filter/actions |
| `/quotations/` | **Quotations Library** | All quotations, table/grid view toggle, sort, currency/status filters, duplicate/status/delete actions |
| `/quotations/create/` | **Create Quotation Form** | Sections A–E, Company Profile prefill, client quick-select, dynamic line items (add/duplicate/remove/drag-reorder), live tax & discount formula |
| `/quotations/templates/` | **Template Selection** | Live previews of six quotation layouts using active quotation data + full A4 zoom modal |
| `/quotations/branding/` | **Logo & Signature Upload** | Drag-and-drop & file browse, MIME/size validation, preview/replace/remove, amber missing-slot warnings |
| `/quotations/preview/` | **Preview & Submission** | Print-ready A4 sheet, template quick-switch, client-side demo PDF (`html2pdf.js` + print fallback), Submit → `SENT` |
| `/quotations/edit/` | **Post-Submission Editing** | Split live-preview editor for reopening and revising any quotation, `Save Changes`, `Export Updated PDF` |
| `/clients/` | **Clients Directory** | Add/edit/delete saved clients and launch prefilled quotations |
| `/company-profile/` | **Company Profile** | Reusable business details, owner profile, currency/tax/validity & default terms |
| `/settings/` | **Settings** | Number prefix, JSON backup export, and demo reset |

## Frontend requirement coverage

The browser UI covers the user-facing items in the supplied project brief:

- Quotation header: editable auto-number, issue and due dates, currency and optional reference.
- Company profile: reusable company details and defaults; company name, address and email are required.
- Client details: client name and address are required; contact person, email and phone are optional.
- Line items: add, remove, duplicate and reorder; description, positive quantity, unit price, discount and tax inputs; live totals.
- Totals: subtotal, discounts, taxable amount, tax and grand total are shown as calculated values.
- Notes and terms: payment terms, delivery timeline, notes, default terms and a reusable local terms library.
- Templates: Classic, Modern, Minimal, Bold, Corporate, and Creative previews.
- Branding: logo/signature upload, preview and missing-file warnings.
- Preview, submit, post-submit edit and PDF/print output.
- Clients directory, company profile, settings, dashboard, search and notifications.
- Login/register and sign-out for the local browser demo.

## Persistent AI Chat Assistant (Local Command Assistant)

Click the **AI Assistant** button in the top navbar or the floating bottom-right pill on any screen. Supported commands edit the active quotation locally and persist the changes in browser storage. Example prompts:
- `Add 10% discount to line 2`
- `Change currency to EUR`
- `Add a new line item`
- `Update the client name to Vertex Global`
- `Change payment terms to 50% upfront, 50% on delivery`
- `Remove line item 2`
- `Switch template to Bold`

**Important:** this downloadable frontend does not call a live AI model. It uses a local command assistant for supported edits. Connect a secured Django endpoint at `POST /api/quotations/{id}/chat/` to enable real model responses.

## File Structure

```
templates/
├── base.html
├── public_base.html
├── dashboard.html
├── clients.html
├── company_profile.html
├── settings.html
├── public/
│   ├── home.html
│   ├── about.html
│   └── contact.html
├── quotations/
│   ├── quotation_list.html
│   ├── quotation_form.html
│   ├── template_selection.html
│   ├── upload_branding.html
│   ├── quotation_preview.html
│   └── quotation_edit.html
└── components/
    ├── sidebar.html
    ├── navbar.html
    ├── stepper.html
    ├── ai_chat.html
    └── modals.html
static/
├── css/
│   ├── style.css
│   └── templates_doc.css
└── js/
    ├── store.js        # localStorage state, seed data & calculation engine
    ├── api.js          # Django 5 DRF adapter (API_CONFIG.useMock = true)
    ├── renderer.js     # Shared A4 HTML renderer for Classic, Modern, Minimal, Bold
    ├── main.js         # Shell, nav, notifications, search, toasts, confirm modal
    ├── ai_chat.js      # Persistent mock AI assistant
    ├── dashboard.js    # Dashboard & Quotations Library
    ├── quotation.js    # Screen 2 form & dynamic line items
    ├── templates.js    # Screen 3 template gallery
    ├── branding.js     # Screen 4 drag-and-drop uploads
    ├── preview.js      # Screen 5 preview, DemoPdfExporter & submit flow
    ├── edit.js         # Screen 6 post-submission live editor
    └── pages.js        # Clients, Company Profile & Settings
preview_server.py       # Zero-dependency local runner for Django templates
```

## Future Django 5 + DRF Integration

All endpoint stubs are centralized in [api.js](static/js/api.js):
- `POST /api/quotations/`
- `GET /api/quotations/{id}/`
- `PUT /api/quotations/{id}/`
- `POST /api/quotations/{id}/submit/`
- `POST /api/quotations/{id}/chat/`
- `GET /api/quotations/{id}/chat/`
- `GET /api/quotations/{id}/export/`
- `POST /api/quotations/{id}/files/`
- `GET /api/templates/`

Copy `templates/` and `static/` directly into your Django 5 project, wire URL names to match, and switch `API_CONFIG.useMock = false`. Replace `DemoPdfExporter` calls in `static/js/preview.js` with `GET /api/quotations/{id}/export/`.


## Important storage and AI notes

- Quotations, client records, company profile details, branding images, and chat history are stored in the current browser's `localStorage`. They are not synced between browsers or devices.
- Use **Settings → Export JSON Backup** regularly to back up local records. Clearing browser site data can remove locally saved quotations.
- The PDF action uses the browser-side `html2pdf.js` library when its CDN is reachable and falls back to the browser print dialog otherwise. Choose **Save as PDF** in the print dialog.
- The AI assistant currently supports local command-based edits. A real LLM requires a backend endpoint and API credentials; never place a Groq/OpenAI secret in frontend JavaScript. Login/register is also a frontend demo only: password hashes and sessions stay in the browser and are not a substitute for secure server-side authentication.
- GST is calculated using each line item's GST / tax percentage after that line's discount.
