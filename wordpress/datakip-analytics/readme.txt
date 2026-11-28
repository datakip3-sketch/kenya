=== DataKip Analytics ===
Contributors: datakip
Tags: analytics, privacy, website analytics
Requires at least: 6.2
Requires PHP: 7.4
Stable tag: 1.5.0
License: GPL-2.0-or-later

== Description ==
Connect a website registered in DataKip using only its website ID. The plugin injects the domain-aware tracking script. DataKip automatically checks the plugin's read-only connection endpoint or public homepage and displays incoming analytics. The connection endpoint exposes only the configured public website ID and hostname. An account at https://kenya.hcode.site/ is required.

== Installation ==
1. Register your website in DataKip.
2. Upload and activate the ZIP in WordPress.
3. In Settings > DataKip Analytics, paste the website ID, save the tracking mode suitable for your site.
4. Clear WordPress and CDN caches, visit the public website (not as an administrator), and return to DataKip to check the connection.

== Privacy ==
New installations default to automatic cookieless aggregate measurement where permitted. Existing saved settings are preserved; manual mode remains available wherever prior consent is required. Audience IDs remain disabled in automatic mode. The tracker respects browser privacy signals. No phone numbers or form values are recorded. Optional audience measurement uses storage only after permission. Disconnect or deactivate and purge caches to remove the tracking script.

== Changelog ==
= 1.5.0 =
Use the active HCode deployment. Existing settings are retained.

= 1.4.0 =
Simpler automatic aggregate tracking defaults for new installations, optional administrator front-end test visits, and cache-versioned script URL.

= 1.3.0 =
Automatic WordPress connection check independent of cached homepage HTML. Existing settings are retained.

= 1.2.0 =
Simpler website ID connection, data-domain support, and dashboard-based verification and activity status. Existing IDs and privacy choices are retained.
