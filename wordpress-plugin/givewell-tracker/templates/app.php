<?php
/**
 * GiveWell Tracker - Main Application Template
 * Served on any WordPress page containing the [givewell_app] shortcode.
 */
if (!defined('ABSPATH')) {
    exit;
}

// [JSON] Prepare runtime configuration passed safely to front-end JavaScript
$gw = [
    'ajax'    => admin_url('admin-ajax.php'),
    'nonce'   => wp_create_nonce('gw'),
    'admin'   => current_user_can('manage_options'),
    'home'    => home_url('/'),
    'adminUrl'=> admin_url('admin.php?page=givewell'),
    'loginUrl'=> wp_login_url(get_permalink()),
    'logoutUrl'=> wp_logout_url(get_permalink()),
    'site'    => get_bloginfo('name'),
];
$jquery_url = includes_url('js/jquery/jquery.min.js');
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title><?php echo esc_html(get_bloginfo('name')); ?> — Online Donation Calculator &amp; Contribution Tracker</title>
  <meta name="description" content="Calculate donation fees, illustrative 80G tax benefit, and real-world impact before you donate, then track every contribution dynamically with WordPress, MySQL, jQuery and AJAX.">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Nunito:wght@400;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="<?php echo esc_url(GW_URL . 'assets/css/styles.css?v=' . GW_VER); ?>">
</head>
<body>
<a class="skip-link" href="#main-content">Skip to main content</a>
<canvas id="galaxy" aria-hidden="true"></canvas>

<div id="pre" role="status" aria-label="Loading GiveWell Tracker">
  <div class="orbit"></div>
  <span class="pre-text">Loading GiveWell Tracker…</span>
</div>

<!-- Shared Header -->
<header class="site-header">
  <a class="logo" href="#home" aria-label="GiveWell Tracker Home">
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="13" fill="#CDB4DB"/>
      <circle cx="16" cy="16" r="10" fill="#FFF8F5" opacity="0.45"/>
      <path d="M16 23.5s-7.2-4.6-7.2-9.2a4.1 4.1 0 0 1 7.2-2.7 4.1 4.1 0 0 1 7.2 2.7c0 4.6-7.2 9.2-7.2 9.2z" fill="#FFAFCC" stroke="#3B2F4A" stroke-width="1"/>
    </svg>
    <span>GiveWell Tracker</span>
  </a>

  <button type="button" class="nav-toggle" id="navToggle" aria-expanded="false" aria-controls="mainNav" aria-label="Toggle navigation menu">
    <span></span><span></span><span></span>
  </button>

  <nav id="mainNav" aria-label="Primary navigation">
    <a href="#home" data-route="home">Home</a>
    <a href="#campaigns" data-route="campaigns">Campaigns</a>
    <a href="#calculator" data-route="calculator">Calculator</a>
    <a href="#tracker" data-route="tracker">Tracker</a>
    <a href="#about" data-route="about">About</a>
    <a href="#tests" data-route="tests">Tests</a>
  </nav>

  <div class="hdr-tools">
    <label for="curSel" class="sr-only">Display currency</label>
    <select id="curSel" class="cur-sel" aria-label="Select currency">
      <option value="INR">INR (₹)</option>
      <option value="USD">USD ($)</option>
      <option value="EUR">EUR (€)</option>
      <option value="GBP">GBP (£)</option>
    </select>
    <?php if ($gw['admin']) : ?>
      <a class="role-pill admin" href="<?php echo esc_url($gw['adminUrl']); ?>" title="Open WordPress Admin GiveWell page">Admin</a>
    <?php else : ?>
      <a class="role-pill visitor" href="<?php echo esc_url($gw['loginUrl']); ?>" title="Sign in as Administrator">Visitor</a>
    <?php endif; ?>
  </div>
</header>

<main id="main-content" tabindex="-1">

  <!-- ===================== VIEW: HOME ===================== -->
  <section id="home" class="view" aria-labelledby="home-heading">
    <div class="hero card">
      <span class="eyebrow">Transparent Charitable Giving · WordPress + MySQL</span>
      <h1 id="home-heading">Know exactly what your giving does.</h1>
      <p>Calculate processing fees, illustrative tax benefit, and real-world impact before you donate — then record and track every contribution live from the database.</p>
      <div class="hero-actions">
        <a class="btn" href="#calculator">Start a donation</a>
        <a class="btn alt" href="#tracker">View tracker</a>
        <a class="btn ghost" href="#campaigns">Explore campaigns</a>
      </div>
    </div>

    <div class="grid kpi-grid" id="stats" style="margin-top:1.5rem" aria-live="polite"></div>

    <div class="sec-head">
      <h2>How it works</h2>
      <p>Three simple steps from intent to verified impact.</p>
    </div>
    <div class="grid steps-grid">
      <article class="card step-card">
        <div class="step-num">01</div>
        <h3>Pick a campaign</h3>
        <p>Choose from 8 vetted causes across education, food, healthcare, water, environment, elders, women, and animal rescue.</p>
      </article>
      <article class="card step-card">
        <div class="step-num">02</div>
        <h3>Calculate transparently</h3>
        <p>See exact processing fee coverage, yearly commitment, illustrative 80G tax benefit, and units of impact in real time.</p>
      </article>
      <article class="card step-card">
        <div class="step-num">03</div>
        <h3>Record &amp; track live</h3>
        <p>Every donation saves to MySQL via jQuery AJAX, generates a receipt with reference ID, and updates charts instantaneously.</p>
      </article>
    </div>

    <div class="sec-head row-head">
      <div>
        <h2>Featured campaigns</h2>
        <p>Deep-link straight into the calculator for any cause.</p>
      </div>
      <a class="btn sm alt" href="#campaigns">View all 8 campaigns</a>
    </div>
    <div class="grid" id="campsHome"><div class="card empty">Loading campaigns…</div></div>
  </section>

  <!-- ===================== VIEW: CAMPAIGNS ===================== -->
  <section id="campaigns" class="view" aria-labelledby="campaigns-heading">
    <div class="page-head">
      <h2 id="campaigns-heading">All campaigns</h2>
      <p>Browse every active cause, live goal progress from MySQL, and share direct campaign links (<code>?campaign=id</code>).</p>
    </div>
    <div class="grid camps-grid" id="campsAll"><div class="card empty">Loading campaigns…</div></div>
  </section>

  <!-- ===================== VIEW: CALCULATOR ===================== -->
  <section id="calculator" class="view" aria-labelledby="calc-heading">
    <div class="page-head">
      <h2 id="calc-heading">Donation calculator</h2>
      <p>Estimate fees, tax benefit, and real-world impact before submitting to the database.</p>
    </div>
    <div class="two calc-layout">
      <div class="card">
        <form id="f" novalidate autocomplete="on">
          <div class="field-group">
            <label for="name">Your name <span class="req" aria-hidden="true">*</span></label>
            <input id="name" name="name" type="text" maxlength="120" autocomplete="name" placeholder="e.g. Priya Sharma" aria-describedby="e-name">
            <div class="err" id="e-name" role="alert" aria-live="polite"></div>
          </div>

          <label class="check-row" for="anon">
            <input type="checkbox" id="anon">
            <span>Give anonymously <small>(name shown as &ldquo;Anonymous&rdquo; publicly)</small></span>
          </label>

          <div class="field-group">
            <label for="email">Email <span class="req" aria-hidden="true">*</span> <small class="muted-note">(kept private; never shown to visitors)</small></label>
            <input id="email" name="email" type="email" maxlength="190" autocomplete="email" placeholder="name@example.com" aria-describedby="e-email">
            <div class="err" id="e-email" role="alert" aria-live="polite"></div>
          </div>

          <div class="field-group">
            <label for="camp">Campaign</label>
            <select id="camp" name="camp"></select>
          </div>

          <div class="field-group">
            <label for="loc">Where should this gift go?</label>
            <select id="loc" name="loc"></select>
            <div id="locWrap" style="display:none;margin-top:.55rem">
              <label for="locOther" class="sr-only">Specify other city or village</label>
              <input id="locOther" type="text" maxlength="120" placeholder="Type your city or village" aria-describedby="e-locOther">
            </div>
            <div class="err" id="e-locOther" role="alert" aria-live="polite"></div>
          </div>

          <div class="field-group">
            <label for="amt" id="amtLabel">Amount per gift (₹) <span class="req" aria-hidden="true">*</span></label>
            <input id="amt" name="amt" type="number" min="1" max="1000000" step="any" value="1000" aria-describedby="e-amt">
            <div class="err" id="e-amt" role="alert" aria-live="polite"></div>
            <div class="chips" id="chips" role="group" aria-label="Quick amount buttons"></div>
          </div>

          <div class="row">
            <div class="field-group">
              <label for="freq">Frequency</label>
              <select id="freq" name="freq">
                <option value="once">One-time</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
            <div class="field-group">
              <label for="n">Number of gifts</label>
              <input id="n" name="n" type="number" min="1" max="60" step="1" value="1" disabled aria-describedby="e-n">
              <div class="err" id="e-n" role="alert" aria-live="polite"></div>
            </div>
          </div>

          <div class="field-group">
            <label for="pay">Payment method</label>
            <select id="pay" name="pay">
              <option>UPI</option>
              <option>Debit / credit card</option>
              <option>Net banking</option>
              <option>Bank transfer</option>
            </select>
          </div>

          <label class="check-row" for="cover">
            <input type="checkbox" id="cover">
            <span>I will cover the processing fee <small id="feePctHint">(2.5%)</small></span>
          </label>

          <div class="form-actions">
            <button type="submit" class="btn" id="go">
              <span class="sp" aria-hidden="true"></span>
              <span class="t">Donate and record</span>
            </button>
            <button type="button" class="btn alt" id="resetCalc">Clear form</button>
          </div>
        </form>
      </div>

      <aside class="card res sticky-card" aria-live="polite" aria-label="Live donation summary">
        <div class="res-head">
          <h3>Your summary</h3>
          <span class="badge-soft" id="resCurBadge">INR</span>
        </div>
        <div id="out" class="out-list"></div>
        <div class="impact" id="imp"></div>
        <div class="camp-mini" id="campMini"></div>
        <p class="fine-print">Tax benefit is illustrative (e.g. India 80G at 15%) and not tax advice. Currency rates are illustrative values stored in <code>data/campaigns.json</code>.</p>
      </aside>
    </div>
  </section>

  <!-- ===================== VIEW: TRACKER ===================== -->
  <section id="tracker" class="view" aria-labelledby="tracker-heading">
    <div class="page-head">
      <h2 id="tracker-heading">Contribution tracker</h2>
      <p>Live contributions stored in <code>wp_gw_donations</code> (MySQL), loaded via jQuery AJAX JSON.</p>
    </div>

    <div class="grid kpi-grid" id="kpi" aria-live="polite"></div>

    <div class="two charts-top" style="margin:1.3rem 0">
      <div class="card">
        <h3>Goal progress</h3>
        <div id="prog"></div>
      </div>
      <div class="card">
        <h3>Share by campaign</h3>
        <div id="donut" class="chart-center"></div>
        <div id="donutLegend" class="legend"></div>
      </div>
    </div>

    <div class="card" style="margin-bottom:1.3rem">
      <div class="row-head">
        <h3>Donations by month</h3>
        <span class="badge-soft" id="monthBadge">Base INR</span>
      </div>
      <div id="barChart" class="chart-center"></div>
    </div>

    <div class="card">
      <div class="tool" role="region" aria-label="Filter and export controls">
        <input id="q" type="search" placeholder="Search donor or location…" aria-label="Search donations">
        <select id="fc" aria-label="Filter by campaign"><option value="">All campaigns</option></select>
        <select id="fl" aria-label="Filter by location"><option value="">All locations</option></select>
        <div class="date-pair">
          <label for="df" class="sr-only">From date</label>
          <input id="df" type="date" aria-label="From date" title="From date">
          <span aria-hidden="true">to</span>
          <label for="dt" class="sr-only">To date</label>
          <input id="dt" type="date" aria-label="To date" title="To date">
        </div>
        <button type="button" class="btn sm ghost" id="clearFilters">Clear filters</button>
      </div>

      <div class="tool-actions">
        <div class="left-acts">
          <button type="button" class="btn sm alt" id="xj">Export JSON</button>
          <button type="button" class="btn sm alt" id="xc">Export CSV</button>
          <button type="button" class="btn sm alt admin-only-btn" id="ij" title="Import JSON array (Admin only)">Import JSON</button>
        </div>
        <div class="right-acts">
          <button type="button" class="btn sm" id="rs">Reset sample data</button>
        </div>
      </div>

      <div class="tw">
        <table id="txTable">
          <thead>
            <tr>
              <th scope="col"><button type="button" class="sort-btn" data-sort="id" aria-sort="none">Ref <span class="arrow">↕</span></button></th>
              <th scope="col"><button type="button" class="sort-btn" data-sort="date" aria-sort="descending">Date <span class="arrow">↓</span></button></th>
              <th scope="col"><button type="button" class="sort-btn" data-sort="name" aria-sort="none">Donor <span class="arrow">↕</span></button></th>
              <th scope="col"><button type="button" class="sort-btn" data-sort="camp" aria-sort="none">Campaign <span class="arrow">↕</span></button></th>
              <th scope="col"><button type="button" class="sort-btn" data-sort="loc" aria-sort="none">Location <span class="arrow">↕</span></button></th>
              <th scope="col"><button type="button" class="sort-btn" data-sort="freq" aria-sort="none">Plan <span class="arrow">↕</span></button></th>
              <th scope="col"><button type="button" class="sort-btn" data-sort="total" aria-sort="none">Total <span class="arrow">↕</span></button></th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody id="rows"></tbody>
        </table>
      </div>

      <!-- Empty State Pastel SVG Illustration -->
      <div id="none" class="empty empty-box" style="display:none">
        <svg width="160" height="120" viewBox="0 0 160 120" aria-hidden="true">
          <ellipse cx="80" cy="100" rx="56" ry="12" fill="#E6DCF5"/>
          <rect x="44" y="34" width="72" height="58" rx="14" fill="#FFF8F5" stroke="#CDB4DB" stroke-width="3"/>
          <path d="M44 50h72" stroke="#CDB4DB" stroke-width="3"/>
          <circle cx="58" cy="42" r="3" fill="#FFAFCC"/>
          <circle cx="70" cy="42" r="3" fill="#FFD6A5"/>
          <circle cx="82" cy="42" r="3" fill="#CDEAC0"/>
          <path d="M80 82s-12-7.5-12-15a6.5 6.5 0 0 1 12-3.5 6.5 6.5 0 0 1 12 3.5c0 7.5-12 15-12 15z" fill="#FFC8DD" stroke="#3B2F4A" stroke-width="1.5"/>
          <circle cx="28" cy="36" r="5" fill="#BDE0FE"/>
          <circle cx="132" cy="28" r="6" fill="#FFD6A5"/>
          <circle cx="136" cy="70" r="4" fill="#CDEAC0"/>
        </svg>
        <p><strong>No matching contributions found.</strong></p>
        <p>Try adjusting your search or filters, or make a new donation in the calculator.</p>
        <a class="btn sm" href="#calculator">Make a donation</a>
      </div>

      <!-- Pagination -->
      <div class="pager" id="pager" aria-label="Table pagination">
        <div class="pager-info" id="pagerInfo">Showing 0–0 of 0</div>
        <div class="pager-controls">
          <label for="pageSize" class="sr-only">Rows per page</label>
          <select id="pageSize" aria-label="Rows per page">
            <option value="5" selected>5 / page</option>
            <option value="10">10 / page</option>
            <option value="25">25 / page</option>
          </select>
          <button type="button" class="btn sm alt" id="prevPage">Prev</button>
          <span class="pager-num" id="pageNum">1 / 1</span>
          <button type="button" class="btn sm alt" id="nextPage">Next</button>
        </div>
      </div>
    </div>
  </section>

  <!-- ===================== VIEW: ABOUT ===================== -->
  <section id="about" class="view" aria-labelledby="about-heading">
    <div class="page-head">
      <h2 id="about-heading">About GiveWell Tracker</h2>
      <p>Problem statement, system architecture, syllabus technology mapping, and security design.</p>
    </div>

    <div class="card" style="margin-bottom:1.2rem">
      <h3>Problem statement</h3>
      <p>Individual donors rarely see how payment processing fees, tax deduction rules, and recurring gift schedules affect the true amount reaching a charitable cause. At the same time, small NGOs and community groups often record pledges in scattered spreadsheets or notebooks, making transparency, filtering, and reporting slow and error-prone.</p>
      <p><strong>GiveWell Tracker</strong> solves both problems in one dynamic WordPress application: donors receive a live, transparent breakdown (fees, tax benefit, and real-world impact units) before giving, and every confirmed contribution is stored securely in MySQL with a receipt reference number and live analytics.</p>
      <div class="grid mini-grid">
        <div class="mini-box">
          <h4>Proposed solution</h4>
          <p>Dynamic WordPress plugin backed by <code>wp_gw_donations</code> and <code>admin-ajax.php</code> JSON endpoints, paired with an accessible pastel single-page UI.</p>
        </div>
        <div class="mini-box">
          <h4>Target users</h4>
          <p>Public donors estimating &amp; recording gifts, and NGO administrators managing, editing, importing, and exporting verified records.</p>
        </div>
        <div class="mini-box">
          <h4>Scope</h4>
          <p>Local WordPress deployment with real MySQL persistence, multi-currency conversion, charts, filtering, audit-friendly receipts, and 30 automated browser tests.</p>
        </div>
      </div>
    </div>

    <div class="card" style="margin-bottom:1.2rem">
      <h3>Syllabus technology mapping</h3>
      <div class="tw">
        <table>
          <thead>
            <tr>
              <th>Technology</th>
              <th>Role in GiveWell Tracker</th>
              <th>Key Files</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><span class="tag" style="background:#FFD6A5">JavaScript</span></td>
              <td>Pure calculation engine, currency conversion, validation rules, sorting, pagination, CSV/JSON generation, routing, and galaxy canvas animation.</td>
              <td><code>assets/js/app.js</code>, <code>assets/js/galaxy.js</code>, <code>assets/js/tests.js</code></td>
            </tr>
            <tr>
              <td><span class="tag" style="background:#CDB4DB">jQuery</span></td>
              <td>Event delegation, animated progress bars, modal/toast transitions, AJAX requests, form state management, and DOM manipulation helpers.</td>
              <td><code>assets/js/app.js</code>, <code>assets/js/tests.js</code></td>
            </tr>
            <tr>
              <td><span class="tag" style="background:#A2D2FF">DOM</span></td>
              <td>Dynamic rendering of KPI cards, campaign grids, sortable table rows, custom SVG donut &amp; monthly bar charts, ARIA live error regions, and receipt modals.</td>
              <td><code>templates/app.php</code>, <code>assets/js/app.js</code></td>
            </tr>
            <tr>
              <td><span class="tag" style="background:#CDEAC0">JSON</span></td>
              <td>Campaign metadata, fee/tax rates, currency exchange rates, sample seed data, Import/Export payloads, and AJAX API request/response schemas.</td>
              <td><code>data/campaigns.json</code>, <code>data/sample-donations.json</code></td>
            </tr>
            <tr>
              <td><span class="tag" style="background:#FFAFCC">AJAX</span></td>
              <td>Asynchronous communication with WordPress <code>admin-ajax.php</code> (<code>gw_data</code>, <code>gw_add</code>, <code>gw_get_admin</code>, <code>gw_update</code>, <code>gw_delete</code>, <code>gw_restore</code>, <code>gw_import</code>, <code>gw_reset</code>).</td>
              <td><code>givewell-tracker.php</code>, <code>assets/js/app.js</code></td>
            </tr>
            <tr>
              <td><span class="tag" style="background:#BDE0FE">GitHub</span></td>
              <td>Version control repository containing <code>/wordpress-plugin</code>, <code>/static-prototype</code>, <code>/docs</code>, and <code>/tests</code> with structured conventional commits.</td>
              <td><code>README.md</code>, <code>.gitignore</code>, <code>LICENSE</code></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="card">
      <h3>Security &amp; privacy guarantees</h3>
      <ul class="clean-list">
        <li><strong>Nonce verification:</strong> All mutating AJAX endpoints verify a WordPress nonce via <code>check_ajax_referer('gw', 'nonce')</code>.</li>
        <li><strong>Role-based access control:</strong> Edit, Delete, Restore, Import, and Reset require <code>current_user_can('manage_options')</code> and are never exposed to <code>nopriv</code>.</li>
        <li><strong>Email privacy:</strong> Donor emails are stored safely in MySQL but stripped from every public <code>gw_data</code> JSON response.</li>
        <li><strong>SQL &amp; XSS protection:</strong> Uses <code>$wpdb-&gt;prepare()</code>, typed format specifiers, input sanitization, and strict HTML escaping on output.</li>
        <li><strong>Current limits:</strong> Payment processing is simulated for record-keeping; tax benefits and currency exchange rates are illustrative values.</li>
      </ul>
    </div>
  </section>

  <!-- ===================== VIEW: TESTS ===================== -->
  <section id="tests" class="view" aria-labelledby="tests-heading">
    <div class="page-head">
      <h2 id="tests-heading">Automated in-browser test suite</h2>
      <p>30 executable test cases covering calculator math, validation, currency conversion, filtering, sorting, pagination, AJAX CRUD, and role permissions.</p>
    </div>

    <div class="grid kpi-grid" id="testStats" style="margin-bottom:1.2rem" aria-live="polite">
      <div class="card stat" style="background:#e3f0ff"><b id="tTotal">30</b><span>Total tests</span></div>
      <div class="card stat" style="background:#e8f5e1"><b id="tPass">0</b><span>Passed</span></div>
      <div class="card stat" style="background:#ffe3ee"><b id="tFail">0</b><span>Failed</span></div>
      <div class="card stat" style="background:#f3e8ff"><b id="tMode">Ready</b><span>Status</span></div>
    </div>

    <div class="card">
      <div class="tool">
        <button type="button" class="btn sm" id="runTestsBtn"><span class="sp"></span><span class="t">Run all tests</span></button>
        <select id="testCat" aria-label="Filter tests by category">
          <option value="">All categories</option>
          <option value="Calculator">Calculator</option>
          <option value="Validation">Validation</option>
          <option value="Currency">Currency</option>
          <option value="Tracker">Tracker (Filter/Sort/Page)</option>
          <option value="AJAX">AJAX &amp; Permissions</option>
        </select>
        <span class="muted-note" id="testRoleNote">Running as: <?php echo $gw['admin'] ? 'Administrator' : 'Visitor'; ?></span>
      </div>
      <div class="tw">
        <table id="testsTable">
          <thead>
            <tr>
              <th>ID</th>
              <th>Category</th>
              <th>Description</th>
              <th>Sample Input</th>
              <th>Expected Output</th>
              <th>Actual Output</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody id="testRows"></tbody>
        </table>
      </div>
    </div>
  </section>

  <!-- ===================== VIEW: 404 NOT FOUND ===================== -->
  <section id="notfound" class="view" aria-labelledby="nf-heading">
    <div class="card empty-box nf-card">
      <svg width="180" height="120" viewBox="0 0 180 120" aria-hidden="true">
        <ellipse cx="90" cy="100" rx="64" ry="12" fill="#E6DCF5"/>
        <circle cx="90" cy="54" r="36" fill="#BDE0FE" opacity="0.7"/>
        <text x="90" y="64" text-anchor="middle" style="font-family:Fraunces,serif;font-size:34px;font-weight:700;fill:#3B2F4A">404</text>
        <circle cx="42" cy="34" r="6" fill="#FFAFCC"/>
        <circle cx="140" cy="40" r="8" fill="#FFD6A5"/>
        <circle cx="132" cy="82" r="5" fill="#CDEAC0"/>
      </svg>
      <h2 id="nf-heading">Oops — page not found</h2>
      <p>The view you tried to open does not exist in GiveWell Tracker. Choose a destination below.</p>
      <div class="hero-actions" style="justify-content:center">
        <a class="btn" href="#home">Back to Home</a>
        <a class="btn alt" href="#calculator">Open Calculator</a>
        <a class="btn ghost" href="#tracker">View Tracker</a>
      </div>
    </div>
  </section>

</main>

<!-- Shared Footer -->
<footer class="site-footer">
  <div class="foot-inner">
    <div>
      <strong>GiveWell Tracker</strong>
      <p>Online Donation Calculator &amp; Contribution Tracker &middot; Built with WordPress, PHP, MySQL, JavaScript, jQuery, DOM, JSON &amp; AJAX.</p>
    </div>
    <div class="foot-links">
      <a href="#home">Home</a>
      <a href="#campaigns">Campaigns</a>
      <a href="#calculator">Calculator</a>
      <a href="#tracker">Tracker</a>
      <a href="#about">About</a>
      <a href="#tests">Tests</a>
      <?php if ($gw['admin']) : ?>
        <a href="<?php echo esc_url($gw['adminUrl']); ?>">wp-admin</a>
        <a href="<?php echo esc_url($gw['logoutUrl']); ?>">Log out</a>
      <?php else : ?>
        <a href="<?php echo esc_url($gw['loginUrl']); ?>">Admin login</a>
      <?php endif; ?>
    </div>
  </div>
</footer>

<!-- Toast notification (supports Undo button) -->
<div id="toast" role="status" aria-live="polite">
  <span id="toastText"></span>
  <button type="button" id="toastUndo" class="btn sm" style="display:none">Undo</button>
</div>

<!-- Confirm Modal -->
<div id="modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="mt" aria-hidden="true">
  <div class="card modal-card">
    <h3 id="mt"></h3>
    <p id="mp"></p>
    <div class="modal-actions">
      <button type="button" class="btn sm" id="my">Confirm</button>
      <button type="button" class="btn sm alt" id="mn">Cancel</button>
    </div>
  </div>
</div>

<!-- Donation Receipt Modal -->
<div id="receiptModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="rcTitle" aria-hidden="true">
  <div class="card modal-card receipt-card">
    <div class="rc-badge">Donation Recorded</div>
    <h3 id="rcTitle">Thank you for your gift!</h3>
    <p class="rc-ref">Reference Number: <strong id="rcRef">GW-0000</strong></p>
    <div id="rcBody" class="out-list"></div>
    <div class="impact" id="rcImp"></div>
    <div class="modal-actions">
      <button type="button" class="btn sm" id="rcTracker">View in Tracker</button>
      <button type="button" class="btn sm alt" id="rcPrint">Print receipt</button>
      <button type="button" class="btn sm ghost" id="rcClose">Close</button>
    </div>
  </div>
</div>

<!-- Admin Edit Donation Modal -->
<div id="editModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="edTitle" aria-hidden="true">
  <div class="card modal-card edit-card">
    <h3 id="edTitle">Edit Donation</h3>
    <form id="editForm" novalidate>
      <input type="hidden" id="edId">
      <div class="row">
        <div class="field-group">
          <label for="edName">Donor name</label>
          <input id="edName" type="text" maxlength="120" required>
        </div>
        <div class="field-group">
          <label for="edDate">Date</label>
          <input id="edDate" type="date" required>
        </div>
      </div>
      <div class="field-group">
        <label for="edEmail">Email (admin only)</label>
        <input id="edEmail" type="email" maxlength="190">
      </div>
      <div class="row">
        <div class="field-group">
          <label for="edCamp">Campaign</label>
          <select id="edCamp"></select>
        </div>
        <div class="field-group">
          <label for="edLoc">Location</label>
          <input id="edLoc" type="text" maxlength="120" required>
        </div>
      </div>
      <div class="row">
        <div class="field-group">
          <label for="edAmt">Amount per gift (INR)</label>
          <input id="edAmt" type="number" min="1" max="1000000" step="any" required>
        </div>
        <div class="field-group">
          <label for="edFreq">Frequency</label>
          <select id="edFreq">
            <option value="once">One-time</option>
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </select>
        </div>
        <div class="field-group">
          <label for="edN">Gifts</label>
          <input id="edN" type="number" min="1" max="60" step="1" required>
        </div>
      </div>
      <div class="row">
        <div class="field-group">
          <label for="edPay">Payment method</label>
          <select id="edPay">
            <option>UPI</option>
            <option>Debit / credit card</option>
            <option>Net banking</option>
            <option>Bank transfer</option>
          </select>
        </div>
        <div class="field-group">
          <label for="edCur">Currency recorded</label>
          <select id="edCur">
            <option value="INR">INR</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
            <option value="GBP">GBP</option>
          </select>
        </div>
      </div>
      <label class="check-row" for="edCover">
        <input type="checkbox" id="edCover">
        <span>Donor covered processing fee</span>
      </label>
      <div class="err" id="edErr" role="alert" aria-live="polite"></div>
      <div class="modal-actions">
        <button type="submit" class="btn sm" id="edSave"><span class="sp"></span><span class="t">Save changes</span></button>
        <button type="button" class="btn sm alt" id="edCancel">Cancel</button>
      </div>
    </form>
  </div>
</div>

<!-- Admin Import JSON Modal -->
<div id="importModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="imTitle" aria-hidden="true">
  <div class="card modal-card edit-card">
    <h3 id="imTitle">Import Donations JSON</h3>
    <p>Upload a <code>.json</code> file or paste an array of donation objects (<code>name, camp, loc, amt, freq, n, pay, date</code>).</p>
    <div class="field-group">
      <label for="imFile">Choose JSON file</label>
      <input type="file" id="imFile" accept=".json,application/json">
    </div>
    <div class="field-group">
      <label for="imText">Or paste JSON array</label>
      <textarea id="imText" rows="6" placeholder='[{"name":"Demo Donor","email":"demo@example.com","camp":"edu","loc":"Madurai","pay":"UPI","amt":1500,"freq":"once","n":1}]'></textarea>
    </div>
    <div class="err" id="imErr" role="alert" aria-live="polite"></div>
    <div class="modal-actions">
      <button type="button" class="btn sm" id="imSubmit"><span class="sp"></span><span class="t">Import records</span></button>
      <button type="button" class="btn sm alt" id="imCancel">Cancel</button>
    </div>
  </div>
</div>

<!-- Scripts: WordPress bundled jQuery (works offline and online) -->
<script src="<?php echo esc_url($jquery_url); ?>"></script>
<script>window.GW = <?php echo wp_json_encode($gw); ?>;</script>
<script src="<?php echo esc_url(GW_URL . 'assets/js/app.js?v=' . GW_VER); ?>"></script>
<script src="<?php echo esc_url(GW_URL . 'assets/js/tests.js?v=' . GW_VER); ?>"></script>
<script src="<?php echo esc_url(GW_URL . 'assets/js/galaxy.js?v=' . GW_VER); ?>"></script>
</body>
</html>
