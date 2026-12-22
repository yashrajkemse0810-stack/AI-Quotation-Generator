# QuoteFlow Tailwind CSS integration

Tailwind utility classes are now available in the public site, authentication screens, and authenticated workspace templates. Responsive utilities have been added to the primary page shells, public hero, feature grid, footer, and authentication layout. Existing component styles and Bootstrap JavaScript are retained to avoid breaking the existing quotation editor, modal, dropdown, and document-rendering interactions.

## Current preview setup

The templates load the Tailwind Play CDN with Preflight disabled. This is convenient for local preview and lets the existing design system continue to work while Tailwind utilities are introduced. The project still retains Bootstrap CSS for legacy components that have not yet been migrated.

## Production recommendation

Do not rely on the Tailwind Play CDN for production. Install Tailwind CLI in the deployment build, scan `templates/**/*.html` and `static/js/**/*.js`, compile a minified stylesheet, and replace the CDN script with the compiled stylesheet. Keep Preflight disabled until legacy form, modal, table, and quotation-document components have been migrated and regression-tested.

## Migration note

This is a safe Tailwind integration, not a claim that every legacy Bootstrap class has already been rewritten. Bootstrap CSS and JS remain intentionally available for the existing components and behaviors. A complete Bootstrap removal should be done component-by-component with visual and interaction tests.
