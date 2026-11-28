=== DataKip Analytics ===
Contributors: datakip
Tags: analytics, privacy, website analytics
Requires at least: 6.2
Requires PHP: 7.4
Stable tag: 1.3.0
License: GPL-2.0-or-later

== Description ==
Connect a website registered in DataKip using only its website ID. The plugin injects the domain-aware tracking script. DataKip automatically checks the plugin's read-only connection endpoint or public homepage and displays incoming analytics. The connection endpoint exposes only the configured public website ID and hostname. An account at https://datakip.co.ke/ is required.

== Installation ==
1. Register your website in DataKip.
2. Upload and activate the ZIP in WordPress.
3. In Settings > DataKip Analytics, paste the website ID, choose consent settings and save.
4. Clear WordPress and CDN caches, visit the public website (not as an administrator), and return to DataKip to check the connection.

== Privacy ==
Manual consent is the default; integrate your consent manager before enabling tracking. Automatic cookieless measurement is available only where permitted. The tracker respects browser privacy signals. No phone numbers or form values are recorded. Optional audience measurement uses storage only after permission. Disconnect or deactivate and purge caches to remove the tracking script.

== Changelog ==
= 1.3.0 =
Automatic WordPress connection check independent of cached homepage HTML. Existing settings are retained.

= 1.2.0 =
Simpler website ID connection, data-domain support, and dashboard-based verification and activity status. Existing IDs and privacy choices are retained.
