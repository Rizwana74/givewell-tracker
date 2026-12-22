/* GiveWell Tracker - 30-Case Executable In-Browser Test Suite
 * Tests calculator math, fee coverage, validation, multi-currency conversion,
 * filtering, sorting, pagination, AJAX CRUD, and visitor-vs-admin permissions.
 */
jQuery(function ($) {
  "use strict";

  var RESULTS = [];

  function esc(s) {
    return $("<div>").text(s == null ? "" : String(s)).html();
  }

  function approx(a, b, tol) {
    return Math.abs(Number(a) - Number(b)) <= (tol || 0.01);
  }

  // [JavaScript] Define 30 realistic, deterministic test cases
  function buildCases(App) {
    var cfg = App.getConfig();
    var baseValid = {
      anon: false, name: "Anitha R", email: "anitha@example.com",
      loc: "Madurai", locOther: "", amt: 1000, freq: "once", n: 1, currency: "INR"
    };
    var sampleList = [
      { id: 101, name: "Priya", camp: "edu", loc: "Madurai", amt: 1000, freq: "monthly", n: 12, date: "2026-08-04" },
      { id: 102, name: "Karthik", camp: "health", loc: "Chennai", amt: 2500, freq: "once", n: 1, date: "2026-09-12" },
      { id: 103, name: "Meena", camp: "edu", loc: "Coimbatore", amt: 5000, freq: "yearly", n: 2, date: "2026-10-08" },
      { id: 104, name: "Arun", camp: "food", loc: "Madurai", amt: 500, freq: "once", n: 1, date: "2026-11-02" },
      { id: 105, name: "Divya", camp: "water", loc: "Salem", amt: 2000, freq: "monthly", n: 3, date: "2026-11-15" },
      { id: 106, name: "Vikram", camp: "green", loc: "Chennai", amt: 1500, freq: "once", n: 1, date: "2026-12-01" },
      { id: 107, name: "Suresh", camp: "elder", loc: "Madurai", amt: 3000, freq: "once", n: 1, date: "2026-12-10" }
    ];

    return [
      // ---- Calculator Math (8 tests) ----
      {
        id: "T01", cat: "Calculator",
        desc: "One-time INR ₹1,000 fee NOT covered",
        input: "amt=1000, once, cover=false",
        expected: "paid=1000, fee=25, net=975",
        run: function () {
          var r = App.computeCalc({ amt: 1000, freq: "once", n: 1, cover: false, camp: "edu", currency: "INR" }, cfg);
          return { ok: r.paid === 1000 && r.fee === 25 && r.net === 975, actual: "paid=" + r.paid + ", fee=" + r.fee + ", net=" + r.net };
        }
      },
      {
        id: "T02", cat: "Calculator",
        desc: "One-time INR ₹1,000 fee COVERED by donor",
        input: "amt=1000, once, cover=true",
        expected: "paid=1025, fee=25, net=1000",
        run: function () {
          var r = App.computeCalc({ amt: 1000, freq: "once", n: 1, cover: true, camp: "edu", currency: "INR" }, cfg);
          return { ok: r.paid === 1025 && r.fee === 25 && r.net === 1000, actual: "paid=" + r.paid + ", fee=" + r.fee + ", net=" + r.net };
        }
      },
      {
        id: "T03", cat: "Calculator",
        desc: "Monthly ₹5,000 × 12 to Books (fee NOT covered)",
        input: "amt=5000, monthly, n=12, cover=false, edu",
        expected: "paid=60000, fee=1500, net=58500, tax=8775, units=195",
        run: function () {
          var r = App.computeCalc({ amt: 5000, freq: "monthly", n: 12, cover: false, camp: "edu", currency: "INR" }, cfg);
          return {
            ok: r.paid === 60000 && r.fee === 1500 && r.net === 58500 && r.tax === 8775 && r.units === 195,
            actual: "paid=" + r.paid + ", fee=" + r.fee + ", net=" + r.net + ", tax=" + r.tax + ", units=" + r.units
          };
        }
      },
      {
        id: "T04", cat: "Calculator",
        desc: "Monthly ₹5,000 × 12 to Books (fee COVERED)",
        input: "amt=5000, monthly, n=12, cover=true, edu",
        expected: "paid=61500, fee=1500, net=60000, tax=9000, units=200",
        run: function () {
          var r = App.computeCalc({ amt: 5000, freq: "monthly", n: 12, cover: true, camp: "edu", currency: "INR" }, cfg);
          return {
            ok: r.paid === 61500 && r.fee === 1500 && r.net === 60000 && r.tax === 9000 && r.units === 200,
            actual: "paid=" + r.paid + ", fee=" + r.fee + ", net=" + r.net + ", tax=" + r.tax + ", units=" + r.units
          };
        }
      },
      {
        id: "T05", cat: "Calculator",
        desc: "One-time ignores gift count > 1",
        input: "amt=2000, once, n=10",
        expected: "n=1, paid=2000",
        run: function () {
          var r = App.computeCalc({ amt: 2000, freq: "once", n: 10, cover: false, camp: "food", currency: "INR" }, cfg);
          return { ok: r.n === 1 && r.paid === 2000, actual: "n=" + r.n + ", paid=" + r.paid };
        }
      },
      {
        id: "T06", cat: "Calculator",
        desc: "Yearly equivalent equals 12× single monthly payment",
        input: "amt=2500, monthly, n=6, cover=true",
        expected: "annual=30750",
        run: function () {
          var r = App.computeCalc({ amt: 2500, freq: "monthly", n: 6, cover: true, camp: "health", currency: "INR" }, cfg);
          return { ok: r.annual === 30750, actual: "annual=" + r.annual };
        }
      },
      {
        id: "T07", cat: "Calculator",
        desc: "Decimal amount calculation (₹1,234.50)",
        input: "amt=1234.50, once, cover=false",
        expected: "fee=30.86, net=1203.64",
        run: function () {
          var r = App.computeCalc({ amt: 1234.5, freq: "once", n: 1, cover: false, camp: "green", currency: "INR" }, cfg);
          return { ok: approx(r.fee, 30.86) && approx(r.net, 1203.64), actual: "fee=" + r.fee + ", net=" + r.net };
        }
      },
      {
        id: "T08", cat: "Calculator",
        desc: "Impact units floor rounding for Meals (₹50/meal)",
        input: "amt=100, once, cover=false, food",
        expected: "net=97.5, units=1",
        run: function () {
          var r = App.computeCalc({ amt: 100, freq: "once", n: 1, cover: false, camp: "food", currency: "INR" }, cfg);
          return { ok: r.net === 97.5 && r.units === 1, actual: "net=" + r.net + ", units=" + r.units };
        }
      },

      // ---- Validation (8 tests) ----
      {
        id: "T09", cat: "Validation",
        desc: "Reject empty amount",
        input: "amt=''",
        expected: "invalid (errors.amt)",
        run: function () {
          var v = App.validateInput($.extend({}, baseValid, { amt: "" }));
          return { ok: !v.valid && !!v.errors.amt, actual: v.valid ? "valid" : "error: " + v.errors.amt };
        }
      },
      {
        id: "T10", cat: "Validation",
        desc: "Reject negative amount",
        input: "amt=-500",
        expected: "invalid (errors.amt)",
        run: function () {
          var v = App.validateInput($.extend({}, baseValid, { amt: -500 }));
          return { ok: !v.valid && !!v.errors.amt, actual: v.valid ? "valid" : "error: " + v.errors.amt };
        }
      },
      {
        id: "T11", cat: "Validation",
        desc: "Reject zero amount",
        input: "amt=0",
        expected: "invalid (errors.amt)",
        run: function () {
          var v = App.validateInput($.extend({}, baseValid, { amt: 0 }));
          return { ok: !v.valid && !!v.errors.amt, actual: v.valid ? "valid" : "error: " + v.errors.amt };
        }
      },
      {
        id: "T12", cat: "Validation",
        desc: "Reject huge amount (> ₹10,00,000)",
        input: "amt=1000001",
        expected: "invalid (errors.amt)",
        run: function () {
          var v = App.validateInput($.extend({}, baseValid, { amt: 1000001 }));
          return { ok: !v.valid && !!v.errors.amt, actual: v.valid ? "valid" : "error: " + v.errors.amt };
        }
      },
      {
        id: "T13", cat: "Validation",
        desc: "Accept valid decimal amount (₹250.75)",
        input: "amt=250.75",
        expected: "valid",
        run: function () {
          var v = App.validateInput($.extend({}, baseValid, { amt: 250.75 }));
          return { ok: v.valid, actual: v.valid ? "valid" : JSON.stringify(v.errors) };
        }
      },
      {
        id: "T14", cat: "Validation",
        desc: "Reject invalid email address",
        input: "email='not-an-email'",
        expected: "invalid (errors.email)",
        run: function () {
          var v = App.validateInput($.extend({}, baseValid, { email: "not-an-email" }));
          return { ok: !v.valid && !!v.errors.email, actual: v.valid ? "valid" : "error: " + v.errors.email };
        }
      },
      {
        id: "T15", cat: "Validation",
        desc: "Reject 'Other' location when custom field is empty",
        input: "loc='Other', locOther=''",
        expected: "invalid (errors.locOther)",
        run: function () {
          var v = App.validateInput($.extend({}, baseValid, { loc: "Other", locOther: "" }));
          return { ok: !v.valid && !!v.errors.locOther, actual: v.valid ? "valid" : "error: " + v.errors.locOther };
        }
      },
      {
        id: "T16", cat: "Validation",
        desc: "Anonymous donor bypasses name check, still validates email",
        input: "anon=true, name='', email='ok@example.com'",
        expected: "valid",
        run: function () {
          var v = App.validateInput($.extend({}, baseValid, { anon: true, name: "", email: "ok@example.com" }));
          return { ok: v.valid, actual: v.valid ? "valid" : JSON.stringify(v.errors) };
        }
      },

      // ---- Currency Conversion (3 tests) ----
      {
        id: "T17", cat: "Currency",
        desc: "Convert INR 10,000 to USD (rate 0.012)",
        input: "INR 10000 -> USD",
        expected: "120.00",
        run: function () {
          var val = App.convertFromINR(10000, "USD");
          return { ok: approx(val, 120), actual: val.toFixed(2) };
        }
      },
      {
        id: "T18", cat: "Currency",
        desc: "Convert INR 10,000 to EUR (rate 0.011)",
        input: "INR 10000 -> EUR",
        expected: "110.00",
        run: function () {
          var val = App.convertFromINR(10000, "EUR");
          return { ok: approx(val, 110), actual: val.toFixed(2) };
        }
      },
      {
        id: "T19", cat: "Currency",
        desc: "Convert GBP 95 back to INR (rate 0.0095)",
        input: "GBP 95 -> INR",
        expected: "10000.00",
        run: function () {
          var val = App.convertToINR(95, "GBP");
          return { ok: approx(val, 10000), actual: val.toFixed(2) };
        }
      },

      // ---- Tracker: Filtering, Sorting & Pagination (6 tests) ----
      {
        id: "T20", cat: "Tracker",
        desc: "Filter by campaign = 'edu'",
        input: "camp='edu' on 7 sample rows",
        expected: "2 rows",
        run: function () {
          var out = App.filterRecords(sampleList, { camp: "edu" });
          return { ok: out.length === 2, actual: out.length + " rows" };
        }
      },
      {
        id: "T21", cat: "Tracker",
        desc: "Filter by location = 'Madurai'",
        input: "loc='Madurai' on 7 sample rows",
        expected: "3 rows",
        run: function () {
          var out = App.filterRecords(sampleList, { loc: "Madurai" });
          return { ok: out.length === 3, actual: out.length + " rows" };
        }
      },
      {
        id: "T22", cat: "Tracker",
        desc: "Filter by date range (2026-10-01 to 2026-11-30)",
        input: "from='2026-10-01', to='2026-11-30'",
        expected: "3 rows",
        run: function () {
          var out = App.filterRecords(sampleList, { from: "2026-10-01", to: "2026-11-30" });
          return { ok: out.length === 3, actual: out.length + " rows" };
        }
      },
      {
        id: "T23", cat: "Tracker",
        desc: "Search filter by donor name ('karthik')",
        input: "q='karthik'",
        expected: "1 row (Karthik)",
        run: function () {
          var out = App.filterRecords(sampleList, { q: "karthik" });
          return { ok: out.length === 1 && out[0].name === "Karthik", actual: out.length + " row (" + (out[0] ? out[0].name : "none") + ")" };
        }
      },
      {
        id: "T24", cat: "Tracker",
        desc: "Sort descending by total committed amount",
        input: "sort('total', 'desc')",
        expected: "first=Priya (12000), last=Arun (500)",
        run: function () {
          var out = App.sortRecords(sampleList, "total", "desc");
          return {
            ok: out[0].name === "Priya" && out[out.length - 1].name === "Arun",
            actual: "first=" + out[0].name + " (" + App.rowTotal(out[0]) + "), last=" + out[out.length - 1].name + " (" + App.rowTotal(out[out.length - 1]) + ")"
          };
        }
      },
      {
        id: "T25", cat: "Tracker",
        desc: "Pagination page 2 with page size 5",
        input: "7 rows, page=2, size=5",
        expected: "2 items, totalPages=2, range=6–7",
        run: function () {
          var p = App.paginateRecords(sampleList, 2, 5);
          return {
            ok: p.items.length === 2 && p.totalPages === 2 && p.start === 6 && p.end === 7,
            actual: p.items.length + " items, totalPages=" + p.totalPages + ", range=" + p.start + "–" + p.end
          };
        }
      },

      // ---- AJAX & Permissions (5 live async tests) ----
      {
        id: "T26", cat: "AJAX",
        desc: "AJAX gw_data loads JSON & strips donor emails",
        input: "GET admin-ajax.php?action=gw_data",
        expected: "cfg + donations[] with 0 email fields",
        runAsync: function () {
          var dfd = $.Deferred();
          $.getJSON(GW.ajax, { action: "gw_data" }).done(function (res) {
            var leaked = (res.donations || []).filter(function (d) { return Object.prototype.hasOwnProperty.call(d, "email"); }).length;
            var ok = !!res.cfg && Array.isArray(res.donations) && leaked === 0;
            dfd.resolve({ ok: ok, actual: res.donations.length + " rows, leaked emails=" + leaked });
          }).fail(function () {
            dfd.resolve({ ok: false, actual: "AJAX request failed" });
          });
          return dfd.promise();
        }
      },
      {
        id: "T27", cat: "AJAX",
        desc: "AJAX gw_add rejects invalid nonce (CSRF guard)",
        input: "POST gw_add with nonce='bad_nonce'",
        expected: "HTTP 403 / rejected",
        runAsync: function () {
          var dfd = $.Deferred();
          $.ajax({
            url: GW.ajax, type: "POST", dataType: "text",
            data: { action: "gw_add", nonce: "bad_nonce", name: "Test", email: "t@e.com", camp: "edu", loc: "Madurai", amt: 100, freq: "once", n: 1 }
          }).done(function (txt) {
            var blocked = txt === "-1" || txt === "0";
            dfd.resolve({ ok: blocked, actual: "response=" + txt.slice(0, 20) });
          }).fail(function (xhr) {
            dfd.resolve({ ok: xhr.status === 403 || xhr.status === 400, actual: "HTTP " + xhr.status + " rejected" });
          });
          return dfd.promise();
        }
      },
      {
        id: "T28", cat: "AJAX",
        desc: "AJAX gw_add validates server-side (rejects amt=-5)",
        input: "POST gw_add with amt=-5, valid nonce",
        expected: "success=false (HTTP 400)",
        runAsync: function () {
          var dfd = $.Deferred();
          $.ajax({
            url: GW.ajax, type: "POST", dataType: "json",
            data: { action: "gw_add", nonce: GW.nonce, name: "Bad Amt", email: "bad@example.com", camp: "edu", loc: "Madurai", amt: -5, freq: "once", n: 1 }
          }).done(function (res) {
            dfd.resolve({ ok: !res.success, actual: "success=" + res.success });
          }).fail(function (xhr) {
            var msg = (xhr.responseJSON && xhr.responseJSON.data) || ("HTTP " + xhr.status);
            dfd.resolve({ ok: xhr.status === 400, actual: "HTTP " + xhr.status + " (" + msg + ")" });
          });
          return dfd.promise();
        }
      },
      {
        id: "T29", cat: "AJAX",
        desc: GW.admin ? "Admin AJAX CRUD round-trip (add -> update -> delete)" : "Visitor permission check: gw_delete blocked",
        input: GW.admin ? "gw_add + gw_update + gw_delete" : "POST gw_delete id=1 as visitor",
        expected: GW.admin ? "saved, updated & cleaned up" : "rejected (HTTP 400/403)",
        runAsync: function () {
          var dfd = $.Deferred();
          if (!GW.admin) {
            $.ajax({
              url: GW.ajax, type: "POST", dataType: "text",
              data: { action: "gw_delete", nonce: GW.nonce, id: 1 }
            }).done(function (txt) {
              var blocked = txt === "0" || txt === "-1" || txt.indexOf('"success":false') !== -1;
              dfd.resolve({ ok: blocked, actual: "blocked (" + txt.slice(0, 24) + ")" });
            }).fail(function (xhr) {
              dfd.resolve({ ok: xhr.status === 400 || xhr.status === 403, actual: "HTTP " + xhr.status + " blocked" });
            });
            return dfd.promise();
          }

          // Admin live round-trip
          $.post(GW.ajax, {
            action: "gw_add", nonce: GW.nonce, name: "AutoTest Donor", email: "autotest@example.com",
            camp: "edu", loc: "Madurai", pay: "UPI", amt: 123, freq: "once", n: 1, cover_fee: 0, currency: "INR"
          }, null, "json").done(function (addRes) {
            if (!addRes || !addRes.success) {
              dfd.resolve({ ok: false, actual: "add failed" });
              return;
            }
            var newId = addRes.data.id;
            $.post(GW.ajax, {
              action: "gw_update", nonce: GW.nonce, id: newId, name: "AutoTest Edited", email: "autotest@example.com",
              camp: "food", loc: "Chennai", pay: "UPI", amt: 456, freq: "once", n: 1, cover_fee: 1, currency: "INR"
            }, null, "json").done(function (updRes) {
              var updOk = !!(updRes && updRes.success && updRes.data.record.amt === 456 && updRes.data.record.name === "AutoTest Edited");
              $.post(GW.ajax, { action: "gw_delete", nonce: GW.nonce, id: newId }, null, "json").always(function (delRes) {
                var delOk = !!(delRes && delRes.success);
                App.refresh();
                dfd.resolve({
                  ok: updOk && delOk,
                  actual: "add=#" + newId + ", upd=" + (updOk ? "ok" : "fail") + ", del=" + (delOk ? "ok" : "fail")
                });
              });
            }).fail(function () {
              $.post(GW.ajax, { action: "gw_delete", nonce: GW.nonce, id: newId });
              dfd.resolve({ ok: false, actual: "update failed" });
            });
          }).fail(function () {
            dfd.resolve({ ok: false, actual: "add request failed" });
          });
          return dfd.promise();
        }
      },
      {
        id: "T30", cat: "AJAX",
        desc: GW.admin ? "Admin check: gw_get_admin returns email (admin-only)" : "Visitor permission check: gw_update blocked",
        input: GW.admin ? "POST gw_get_admin id=first" : "POST gw_update id=1 as visitor",
        expected: GW.admin ? "email returned to admin" : "rejected (HTTP 400/403)",
        runAsync: function () {
          var dfd = $.Deferred();
          if (!GW.admin) {
            $.ajax({
              url: GW.ajax, type: "POST", dataType: "text",
              data: { action: "gw_update", nonce: GW.nonce, id: 1, name: "Hack", camp: "edu", loc: "X", amt: 10, freq: "once", n: 1 }
            }).done(function (txt) {
              var blocked = txt === "0" || txt === "-1" || txt.indexOf('"success":false') !== -1;
              dfd.resolve({ ok: blocked, actual: "blocked (" + txt.slice(0, 24) + ")" });
            }).fail(function (xhr) {
              dfd.resolve({ ok: xhr.status === 400 || xhr.status === 403, actual: "HTTP " + xhr.status + " blocked" });
            });
            return dfd.promise();
          }

          var first = App.getDonations()[0];
          if (!first) {
            dfd.resolve({ ok: true, actual: "no records to inspect" });
            return dfd.promise();
          }
          $.post(GW.ajax, { action: "gw_get_admin", nonce: GW.nonce, id: first.id }, null, "json").done(function (res) {
            var ok = !!(res && res.success && Object.prototype.hasOwnProperty.call(res.data, "email"));
            dfd.resolve({ ok: ok, actual: ok ? "admin received email field for " + res.data.ref : "missing email" });
          }).fail(function () {
            dfd.resolve({ ok: false, actual: "gw_get_admin failed" });
          });
          return dfd.promise();
        }
      }
    ];
  }

  // [DOM] Render test results table
  function renderTests() {
    var cat = $("#testCat").val();
    var rows = RESULTS.filter(function (r) { return !cat || r.cat === cat; });
    $("#testRows").html(rows.map(function (r) {
      var badge = r.status === "pass"
        ? '<span class="badge-pass">PASS</span>'
        : r.status === "fail"
          ? '<span class="badge-fail">FAIL</span>'
          : '<span class="badge-pend">PENDING</span>';
      return (
        "<tr>" +
        "<td><strong>" + esc(r.id) + "</strong></td>" +
        "<td>" + esc(r.cat) + "</td>" +
        "<td>" + esc(r.desc) + "</td>" +
        "<td><code>" + esc(r.input) + "</code></td>" +
        "<td>" + esc(r.expected) + "</td>" +
        "<td>" + esc(r.actual) + "</td>" +
        "<td>" + badge + "</td>" +
        "</tr>"
      );
    }).join(""));

    var passed = RESULTS.filter(function (r) { return r.status === "pass"; }).length;
    var failed = RESULTS.filter(function (r) { return r.status === "fail"; }).length;
    $("#tTotal").text(RESULTS.length);
    $("#tPass").text(passed);
    $("#tFail").text(failed);
    if (passed + failed === 0) {
      $("#tMode").text("Ready");
    } else if (failed === 0 && passed === RESULTS.length) {
      $("#tMode").text("All Pass");
    } else {
      $("#tMode").text(failed + " Fail");
    }
  }

  function initSuite() {
    if (!window.GiveWellApp || !window.GiveWellApp.getConfig()) { return; }
    var cases = buildCases(window.GiveWellApp);
    RESULTS = cases.map(function (c) {
      return { id: c.id, cat: c.cat, desc: c.desc, input: c.input, expected: c.expected, actual: "—", status: "pending", _c: c };
    });
    renderTests();
  }

  // Run all tests sequentially so async AJAX tests stay deterministic
  function runAll() {
    if (!window.GiveWellApp || !window.GiveWellApp.getConfig()) { return; }
    if (!RESULTS.length) { initSuite(); }
    var $btn = $("#runTestsBtn");
    $btn.addClass("load").prop("disabled", true).find(".t").text("Running…");
    $("#tMode").text("Running");

    var chain = $.Deferred().resolve().promise();
    RESULTS.forEach(function (row) {
      chain = chain.then(function () {
        var c = row._c;
        if (typeof c.runAsync === "function") {
          return c.runAsync().then(function (out) {
            row.status = out.ok ? "pass" : "fail";
            row.actual = out.actual;
            renderTests();
          });
        }
        try {
          var out = c.run();
          row.status = out.ok ? "pass" : "fail";
          row.actual = out.actual;
        } catch (err) {
          row.status = "fail";
          row.actual = "Error: " + err.message;
        }
        renderTests();
        return $.Deferred().resolve().promise();
      });
    });

    chain.always(function () {
      $btn.removeClass("load").prop("disabled", false).find(".t").text("Run all tests");
      renderTests();
      var passed = RESULTS.filter(function (r) { return r.status === "pass"; }).length;
      window.gwTestResults = RESULTS.map(function (r) {
        return { id: r.id, cat: r.cat, desc: r.desc, input: r.input, expected: r.expected, actual: r.actual, status: r.status };
      });
      $(document).trigger("gw:testsDone", [passed, RESULTS.length]);
    });
  }

  $("#runTestsBtn").on("click", runAll);
  $("#testCat").on("change", renderTests);
  $(document).on("gw:ready", initSuite);
});
