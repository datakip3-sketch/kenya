=== DataKip Analytics ===
Contributors: datakip
Tags: analytics, privacy, website analytics
Requires at least: 6.2
Requires PHP: 7.4
Stable tag: 1.1.0
License: GPL-2.0-or-later

== Description ==
Connect a website registered in DataKip. The plugin publishes the DataKip tracking script and can confirm the public website installation using a temporary owner-issued setup code.
An account at https://datakip.co.ke/ is required.

== Installation ==
1. Add your website in DataKip.
2. Download the ZIP, then upload and activate it via Plugins > Add New > Upload Plugin.
3. Open Settings > DataKip Analytics. Paste a setup code generated for your registered website.
4. Choose your consent mode and save. Clear page and CDN caches.
5. Click Confirm website. DataKip checks the registered public HTTPS homepage.
6. Return to DataKip to view your reports.

== Privacy ==
The plugin loads https://datakip.co.ke/js/script.js and communicates with https://datakip.co.ke/api/wordpress for an administrator-initiated confirmation. A temporary setup code and the site's domain are sent for confirmation. The tracker sends permitted aggregate events to DataKip. Consent mode is manual by default; integrate your consent manager before enabling visitor tracking. The optional audience mode uses browser storage after permission. No phone numbers or form values are recorded by the tracker. DataKip does not count completed phone calls. Deactivate or disconnect the plugin and clear cached pages to remove the injected script.

== Changelog ==
= 1.1.0 =
Installable plugin package, owner-issued setup codes, domain confirmation, admin-only configuration, privacy controls and connection status.
