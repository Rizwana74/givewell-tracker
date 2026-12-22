=== GiveWell Tracker ===
Contributors: studentproject
Tags: donations, calculator, tracker, ajax, json, ngo, transparency
Requires at least: 6.0
Tested up to: 6.7
Requires PHP: 7.4
Stable tag: 1.1.0
License: MIT
License URI: https://opensource.org/licenses/MIT

Online Donation Calculator and Contribution Tracker with MySQL storage, jQuery AJAX JSON endpoints, receipt modal, charts, filters, and automated tests.

== Description ==

GiveWell Tracker is a dynamic WordPress plugin built for transparent charitable giving. It stores every contribution in a dedicated MySQL table (`wp_gw_donations`) and serves data to a light-pastel single-page interface via WordPress `admin-ajax.php` JSON endpoints.

Key Features:
* Multi-page interface: Home, Campaigns, Calculator, Tracker, About, Tests, and styled 404 view.
* Live Donation Calculator with processing fee breakdown (covered vs. not covered), illustrative 80G tax benefit estimate, and real-world impact units.
* Multi-currency support (INR default, USD, EUR, GBP) powered by exchange rates in `data/campaigns.json`.
* Campaign deep links (`?campaign=edu`, `?campaign=food`, etc.).
* Donation Receipt confirmation modal with database reference ID (`GW-0001`).
* Contribution Tracker with KPI cards, campaign goal progress bars, custom SVG monthly bar chart, and campaign share donut chart.
* Search, Campaign, Location, and Date-Range filters, sortable columns, and pagination.
* Admin-only Edit modal (`gw_update`), Delete with Undo toast (`gw_delete` + `gw_restore`), Import JSON (`gw_import`), and Reset Sample Data (`gw_reset`).
* Export JSON and Export CSV for all displayed/stored contributions.
* Privacy-first: donor email addresses are never returned to public visitors.
* Built-in 30-case in-browser Test Suite covering math, validation, filters, sorting, pagination, currency conversion, AJAX CRUD, and role permissions.
* Subtle pastel galaxy cursor canvas that pauses when the tab is hidden and respects `prefers-reduced-motion`.

== Installation ==

1. Copy the `givewell-tracker` folder into `wp-content/plugins/`.
2. Activate "GiveWell Tracker - Donation Calculator and Contribution Tracker" from the WordPress Plugins screen.
3. Activation automatically creates the `wp_gw_donations` table, seeds sample data, and publishes the "GiveWell Tracker" front page containing `[givewell_app]`.
4. View stored records in `wp-admin > GiveWell`.

== Security ==

* Every mutating AJAX request verifies a WordPress nonce (`check_ajax_referer`).
* Admin-only actions (`gw_get_admin`, `gw_update`, `gw_delete`, `gw_restore`, `gw_import`, `gw_reset`) enforce `current_user_can('manage_options')`.
* All database queries use `$wpdb` format specifiers or `$wpdb->prepare()`.
* All inputs are sanitized and all outputs are escaped.
* Donor emails are never exposed in public AJAX responses.

== Frequently Asked Questions ==

= Does deleting the plugin remove my donations table? =
Yes. `uninstall.php` drops `wp_gw_donations` and removes plugin options when uninstalled from WordPress.

== Changelog ==

= 1.1.0 =
* Added `cover_fee` and `currency` columns with automatic schema upgrade.
* Added `gw_get_admin`, `gw_update`, `gw_restore`, and `gw_import` AJAX endpoints.
* Added multi-currency support, campaign deep links, receipt modal, monthly SVG bar chart, sorting, pagination, date/location filters, undo toast, empty-state illustration, Campaigns view, styled 404, and 30-case Tests page.
* Added `uninstall.php` and `readme.txt`.

= 1.0.0 =
* Initial WordPress plugin release with `wp_gw_donations`, `gw_data`, `gw_add`, `gw_delete`, `gw_reset`, and wp-admin donations page.
