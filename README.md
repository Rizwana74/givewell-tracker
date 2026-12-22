# GiveWell Tracker

**Online Donation Calculator and Contribution Tracker** — a dynamic WordPress plugin backed by PHP, MySQL/MariaDB, JavaScript, jQuery, DOM manipulation, JSON schemas, and AJAX (`admin-ajax.php`).

## Overview
Donors rarely see how payment processing fees, tax rules, and recurring gift plans affect the true amount reaching a charitable cause. Small NGOs also struggle with scattered spreadsheets and missing records. **GiveWell Tracker** provides a transparent live calculator before giving and a secure, searchable, chart-rich contribution tracker afterward.

## Key Features
- **Multi-Page Interface (shared header, footer & styled 404)**: Home, Campaigns, Calculator, Tracker, About, Tests, and 404 view.
- **Donation Calculator**:
  - Processing fee breakdown (2.5%) — toggle **fee covered** vs. **not covered**.
  - Illustrative tax benefit (15% e.g. India 80G) and real-world impact units.
  - Multi-currency display (**INR** default, **USD**, **EUR**, **GBP**) driven by `data/campaigns.json`.
  - Campaign deep links (`?campaign=edu`, `?campaign=food`, etc.).
  - Accessible ARIA live validation (empty, negative, 0, huge, decimals, invalid email, empty "Other" location, recurring count range).
  - **Donation Receipt Confirmation Modal** with database reference ID (`GW-xxxx`) and Print support.
- **Contribution Tracker**:
  - Live KPI cards, animated campaign goal progress bars, custom SVG **donut chart**, and custom SVG **monthly bar chart**.
  - Search (donor/location/ref), **Campaign**, **Location**, and **Date-Range** filters.
  - Sortable columns, pagination (5 / 10 / 25 rows per page), and pastel empty-state SVG illustration.
  - **Export JSON**, **Export CSV**, and admin-only **Import JSON**.
  - **Admin-only Edit modal** (`gw_update` + `gw_get_admin`), **Delete with Undo toast** (`gw_delete` + `gw_restore`), and **Reset Sample Data** (`gw_reset`).
- **Automated Testing**: Built-in **30-case** in-browser Tests page covering calculator math, validation, currency conversion, filtering, sorting, pagination, AJAX CRUD, and role permissions.
- **Security & Privacy**: Nonce verification (`check_ajax_referer`), capability checks (`manage_options`), `$wpdb->prepare()` and format specifiers, strict sanitization/escaping, and **zero donor email exposure** to public visitors.
- **Design System**: Light-pastel glassmorphic UI (`#FFF8F5`, `#CDB4DB`, `#FFC8DD`, `#FFAFCC`, `#BDE0FE`, `#A2D2FF`, `#CDEAC0`, `#FFD6A5`, `#3B2F4A` text), `Fraunces` & `Nunito` fonts, subtle galaxy cursor (pauses when tab is hidden, honors `prefers-reduced-motion`), responsive at `360px`, `768px`, `1024px`, and `1440px`.

## Syllabus Technology Map

| Technology | Application in GiveWell Tracker | Key Files |
|---|---|---|
| **JavaScript** | Calculation engine, validation, currency conversion, sorting, pagination, routing, CSV/JSON export, galaxy canvas | `assets/js/app.js`, `assets/js/galaxy.js`, `assets/js/tests.js` |
| **jQuery** | Event delegation, animations, modals/toasts, AJAX calls, test runner chaining | `assets/js/app.js`, `assets/js/tests.js` |
| **DOM** | Dynamic KPIs, campaign grids, sortable table rows, custom SVG charts, ARIA live validation | `templates/app.php`, `assets/js/app.js` |
| **JSON** | Campaigns, fee/tax/currency rates, sample dataset, Import/Export & AJAX API payloads | `data/campaigns.json`, `data/sample-donations.json` |
| **AJAX** | `admin-ajax.php` JSON endpoints (`gw_data`, `gw_add`, `gw_get_admin`, `gw_update`, `gw_delete`, `gw_restore`, `gw_import`, `gw_reset`) | `givewell-tracker.php`, `assets/js/app.js` |
| **GitHub** | Version control repository with conventional commits (`feat`/`fix`/`docs`/`test`) | `README.md`, `.gitignore`, `LICENSE` |

## Repository Structure
```
givewell-tracker/
├── wordpress-plugin/
│   └── givewell-tracker/       # Complete WordPress plugin (PHP, MySQL, CSS, JS, JSON, uninstall.php, readme.txt)
├── static-prototype/           # Original static HTML/CSS/JS prototype for design reference
├── docs/
│   ├── GiveWell_Tracker_Record.docx
│   ├── GiveWell_Tracker_Record.pdf
│   ├── PROGRESS.md
│   ├── figures/                # Workflow, schema & emblem diagrams
│   └── screenshots/            # 15 live screenshots from http://localhost/givewell/
├── tests/
│   ├── run_e2e_and_capture.py  # Playwright E2E + screenshot verification script
│   └── test_results.json       # Recorded 30/30 Visitor & Admin test results
├── .gitignore
├── LICENSE
└── README.md
```

## Local Setup (XAMPP + WordPress)
1. Install **XAMPP** and start **Apache** and **MySQL/MariaDB** (note: use port `3307` if another MySQL service occupies `3306`).
2. Extract WordPress into `C:\xampp\htdocs\givewell`.
3. Create database `givewell_db` (`utf8mb4_unicode_ci`) in phpMyAdmin and complete WordPress setup at `http://localhost/givewell/`.
4. Copy `wordpress-plugin/givewell-tracker/` into `C:\xampp\htdocs\givewell\wp-content\plugins\givewell-tracker\`.
5. Activate **GiveWell Tracker** in **wp-admin → Plugins**.
   - Activation automatically creates `wp_gw_donations`, seeds 12 sample records, creates the **GiveWell Tracker** page with `[givewell_app]`, and sets it as the front page.
6. Visit `http://localhost/givewell/` (front end), `http://localhost/givewell/#tests` (30-case test suite), or `http://localhost/givewell/wp-admin/admin.php?page=givewell` (admin table).

## Screenshots
All screenshots captured from the live local site are stored in [`docs/screenshots/`](docs/screenshots/):
- `01_home.png` — Home page with hero, KPI cards, How It Works, and Featured Campaigns
- `02_campaigns.png` — All 8 campaigns with live goal progress bars
- `04_calculator_results.png` — Calculator with ₹5,000 monthly × 12 (fee covered)
- `05_receipt_modal.png` — Printable Receipt Modal with reference ID (`GW-0013`)
- `06_tracker_charts.png` — Tracker KPIs, goal progress, SVG donut & monthly bar chart
- `07_tracker_table.png` — Searchable, filterable, sortable, paginated table
- `08_edit_modal.png` — Admin-only Edit Donation Modal
- `09_tests_passing.png` — Automated Test Suite (30/30 Passing)
- `10_wp_admin_givewell.png` — WordPress Admin GiveWell management screen
- `11_phpmyadmin_table.png` — phpMyAdmin displaying `wp_gw_donations`
- `12_mobile_360.png` — Mobile responsive view (`360×780`)

## Test Results
- **Visitor Suite**: `30 / 30` PASSED
- **Administrator Suite**: `30 / 30` PASSED
- **Responsive Overflow Check**: Pass at `360×780`, `768×1024`, `1024×768`, `1440×900`
- **PHP Debug Log**: Zero notices or warnings (`WP_DEBUG` enabled)

## Limitations
- Runs locally for academic demonstration; no public hosting or deployment is configured.
- Payment settlement is simulated (no real payment gateway).
- Tax benefit (15%) and foreign exchange rates in `data/campaigns.json` are illustrative values.

## License
MIT License — see [LICENSE](LICENSE).
