# DataKip — analytics foundation

A Next.js / Supabase application with a dashboard inspired by [Minilytics](https://github.com/surendrapandar/minilytics). This is an independent implementation, not a complete port. It deliberately collects aggregate event counts without persistent visitor identifiers.

## HCode deployment

Import this repository, select Node.js 20+ (prefer a supported LTS), install with npm install, build with npm run build, start with npm start. Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY (publishable/anon key), SUPABASE_SERVICE_ROLE_KEY (server-only). Never expose service role credentials or commit .env. Connect datakip.co.ke and configure Supabase Auth site URL and email redirect URLs. The SQL migration in supabase/migrations must be applied once.

## Install
Create an account, add a site, add its DNS TXT ownership record, verify, then add the generated script. The script uses no cookies or persistent IDs; respects DNT and GPC. Configure consent if applicable. The API validates site hostname and limits ingestion to 600 events/site/minute. Origin checks are not authentication; public analytics can still be spoofed.

## Reporting
Pageviews, phone/WhatsApp/email/directions/download/outbound click counts, generic goals, referrers, campaigns, pages, devices, countries, regions/counties, towns. No unique visitors, session duration, confirmed calls or revenue are claimed. Only enable TRUST_CLOUDFLARE_GEO when a trusted proxy overwrites geographic headers and direct origin access is prevented. City/region are approximate; unsupported proxy or missing values show Unknown. County mapping covers all 47 names and a starter set of town aliases. No raw IP, caller numbers, names, or GPS are stored. Paths may still contain identifiers; customize redaction or exclude sensitive pages before production.

## Before production
Run npm install (commit generated lockfile), npm run build, verify signup, RLS isolation, DNS, ingestion and cross-origin install. Establish data retention/cleanup and external rate limiting, review privacy disclosures, and test hosting and geo proxy. No telephony, Paystack, WhatsApp Business, revenue, subscriptions, uptime or external API integrations yet. The original upstream license is included for attribution; dashboard code here is independently implemented.

## Kenya geography reference
Place the processed `kenya-geography.json` file in `public/` before deployment. The source reference comprises 47 counties and 1,620 named town/centre records; unmatched boundary records have null counties. The server resolves names against the reference, using an independently reported county to disambiguate duplicate names. It never uses town coordinates to identify a visitor. If the file is missing, the original starter mapping remains active. The optional `kenya-county-boundaries.geojson` is a simplified geographic display reference, not an implemented interactive map. Geo metadata still requires a trusted proxy with configured country/region/city headers; do not enable trust for client-supplied headers.

## Expanded analytics
Call clicks exclusively count actual user interactions with tel: links. No telephony, number collection, recordings or call forwarding. Pinterest and SEO integrations excluded. Reference data installed under public/. New modules: county map, filterable reports, previous-period comparison, CSV and printable PDF reports, campaign link builder, manual lead pipeline, generic conversion events. The WordPress plugin source is under public/wordpress; place it in a datakip-analytics folder and zip it for plugin upload. For explicit consent, add data-consent="manual" and call window.datakip('consent',true) when approved. To report confirmed application events, call window.datakip('track','form_submit') only after successful form submission (or quote_request, signup, checkout_start, add_to_cart, booking, not_found). No personal fields. Paid revenue, automatic monitoring, subscriptions, admin and external services still require further implementation. Apply expansion migration before deployment.
