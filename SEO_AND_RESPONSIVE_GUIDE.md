# QuoteFlow responsive and SEO updates

## Implemented in this package

- Mobile navigation button with expanded state, Escape-key support, outside-click closing and link closing.
- Responsive public landing, about and contact layouts for desktop, tablet and narrow mobile screens.
- Focus-visible keyboard states and reduced-motion support.
- Page-specific title and description metadata, Open Graph title/description, Twitter card metadata, theme color and canonical URL tags.
- SoftwareApplication JSON-LD structured data on public pages.
- `robots.txt` and `sitemap.xml` routes in the included preview server. The preview sitemap intentionally includes only public pages.
- Workspace pages use `noindex, nofollow` so private/demo workspace screens are not intended to appear in search results.

## Before publishing to a real domain

1. Replace the preview server's local sitemap host with your production HTTPS hostname, or implement `/sitemap.xml` as a Django view that builds absolute URLs from the configured canonical domain.
2. Serve `/robots.txt` and `/sitemap.xml` from your production Django URL configuration. Keep login, registration, dashboard, quotations, clients and settings out of the sitemap.
3. Configure HTTPS and ensure canonical URLs use the final production hostname. Do not deploy the preview server as a production web server.
4. Add a real 1200x630 social preview image and then add its absolute URL to `og:image` and `twitter:image` metadata. No image is referenced by default, avoiding a broken social preview URL.
5. Add Google Search Console / Bing Webmaster Tools verification and submit the production sitemap.
6. Keep public page titles and descriptions unique, descriptive and aligned with the visible page content. Add real business contact details before publishing the Contact page.
7. Add `Organization` structured data only after confirming the real organization name, URL and contact details. The current `SoftwareApplication` schema describes the product without inventing company details.

## Important SEO limitation

The app is currently documented as a browser-local demo. SEO improvements make the public information pages easier for crawlers to understand; they do not make localStorage workspace records, private quotation pages or demo-only functionality indexable.

## Tailwind CSS

Tailwind utility support is included in the public, authentication, and workspace base templates. Primary layouts now use responsive Tailwind utilities. Bootstrap remains loaded for legacy UI and JavaScript components that have not yet been migrated; see `TAILWIND_SETUP.md` for the production build recommendation.
