/* GiveWell Tracker - Core Front-End Application
 * Uses: WordPress bundled jQuery (noConflict-safe wrapper), admin-ajax.php JSON endpoints,
 *       pure calculation & validation helpers exposed via window.GiveWellApp for the Tests page.
 */
jQuery(function ($) {
  "use strict";

  // [JavaScript] Application state
  var CFG = null;
  var DB = [];
  var ACTIVE_CUR = "INR";
  var SORT = { key: "date", dir: "desc" };
  var PAGE = { index: 1, size: 5 };
  var LAST_FOCUS = null;

  // [jQuery] HTML escaper to prevent XSS when inserting dynamic text into DOM
  function esc(s) {
    return $("<div>").text(s == null ? "" : String(s)).html();
  }

  // [JSON] Currency helpers driven by exchange rates inside data/campaigns.json
  function getCur(code) {
    var key = code || ACTIVE_CUR;
    if (CFG && CFG.currencies && CFG.currencies[key]) {
      return CFG.currencies[key];
    }
    return { code: "INR", symbol: "₹", label: "INR (₹)", rate: 1, locale: "en-IN", decimals: 0 };
  }

  function convertFromINR(inrAmt, curCode) {
    var c = getCur(curCode);
    return Number(inrAmt || 0) * Number(c.rate || 1);
  }

  function convertToINR(displayAmt, curCode) {
    var c = getCur(curCode);
    var r = Number(c.rate || 1);
    return r > 0 ? Number(displayAmt || 0) / r : Number(displayAmt || 0);
  }

  function fmtMoney(inrAmt, curCode) {
    var c = getCur(curCode);
    var val = convertFromINR(inrAmt, c.code);
    try {
      return new Intl.NumberFormat(c.locale, {
        style: "currency",
        currency: c.code,
        maximumFractionDigits: c.decimals,
        minimumFractionDigits: c.code === "INR" ? 0 : c.decimals
      }).format(val);
    } catch (e) {
      return c.symbol + val.toFixed(c.decimals);
    }
  }

  function fmtRawCurrency(amountInCur, curCode) {
    var c = getCur(curCode);
    try {
      return new Intl.NumberFormat(c.locale, {
        style: "currency",
        currency: c.code,
        maximumFractionDigits: c.decimals,
        minimumFractionDigits: c.code === "INR" ? 0 : c.decimals
      }).format(Number(amountInCur || 0));
    } catch (e) {
      return c.symbol + Number(amountInCur || 0).toFixed(c.decimals);
    }
  }

  // [JavaScript] Find campaign object by ID
  function cmap(id) {
    if (!CFG || !CFG.campaigns) { return null; }
    for (var i = 0; i < CFG.campaigns.length; i++) {
      if (CFG.campaigns[i].id === id) { return CFG.campaigns[i]; }
    }
    return CFG.campaigns[0] || null;
  }

  // [JavaScript] Total committed amount of a donation row (in base INR)
  function rowTotal(d) {
    return Number(d.amt || 0) * (d.freq === "once" ? 1 : Math.max(1, Number(d.n || 1)));
  }

  function refCode(id) {
    var s = String(id || 0);
    while (s.length < 4) { s = "0" + s; }
    return "GW-" + s;
  }

  // [JavaScript] Pure donation calculator engine (supports fee covered / not covered & multi-currency)
  function computeCalc(params, cfg) {
    var cCfg = cfg || CFG;
    var cur = (params.currency && cCfg.currencies && cCfg.currencies[params.currency])
      ? cCfg.currencies[params.currency]
      : { code: "INR", symbol: "₹", rate: 1, decimals: 0 };
    var aDisplay = Number(params.amt) || 0;
    var freq = params.freq || "once";
    var n = freq === "once" ? 1 : Math.max(1, Math.floor(Number(params.n) || 1));
    var feeRate = Number(cCfg.fee || 0.025);
    var taxRate = Number(cCfg.taxRate || 0.15);
    var cover = !!params.cover;

    var feeSingle = aDisplay * feeRate;
    var paidSingle = cover ? aDisplay + feeSingle : aDisplay;
    var netSingle = cover ? aDisplay : aDisplay - feeSingle;

    var totalFee = feeSingle * n;
    var totalPaid = paidSingle * n;
    var totalNet = netSingle * n;
    var taxBenefit = totalNet * taxRate;
    var annual = freq === "monthly" ? paidSingle * 12 : totalPaid;

    var rate = Number(cur.rate || 1);
    var netInr = rate > 0 ? totalNet / rate : totalNet;
    var amtInr = rate > 0 ? aDisplay / rate : aDisplay;

    var camp = null;
    for (var i = 0; i < (cCfg.campaigns || []).length; i++) {
      if (cCfg.campaigns[i].id === params.camp) { camp = cCfg.campaigns[i]; break; }
    }
    if (!camp && cCfg.campaigns && cCfg.campaigns.length) { camp = cCfg.campaigns[0]; }

    var units = camp && camp.rate > 0 ? Math.floor(netInr / camp.rate) : 0;

    return {
      a: aDisplay,
      amtInr: Math.round(amtInr * 100) / 100,
      n: n,
      freq: freq,
      cover: cover,
      currency: cur.code,
      feeSingle: Math.round(feeSingle * 100) / 100,
      fee: Math.round(totalFee * 100) / 100,
      paid: Math.round(totalPaid * 100) / 100,
      net: Math.round(totalNet * 100) / 100,
      netInr: Math.round(netInr * 100) / 100,
      tax: Math.round(taxBenefit * 100) / 100,
      annual: Math.round(annual * 100) / 100,
      units: units,
      unit: camp ? camp.unit : "units",
      campName: camp ? camp.name : ""
    };
  }

  // [JavaScript] Pure validation helper (used by form and automated Tests page)
  function validateInput(input) {
    var errors = {};
    var anon = !!input.anon;
    var name = $.trim(String(input.name || ""));
    var email = $.trim(String(input.email || ""));
    var loc = String(input.loc || "");
    var locOther = $.trim(String(input.locOther || ""));
    var rawAmt = String(input.amt == null ? "" : input.amt).trim();
    var amt = Number(rawAmt);
    var freq = String(input.freq || "once");
    var rawN = String(input.n == null ? "1" : input.n).trim();
    var n = Number(rawN);

    if (!anon && name.length < 2) {
      errors.name = "Enter your name (at least 2 letters).";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = "Enter a valid email address, like name@example.com.";
    }
    if (loc === "Other" && locOther.length < 2) {
      errors.locOther = "Enter the city or village for this gift.";
    }
    if (rawAmt === "" || isNaN(amt) || !isFinite(amt)) {
      errors.amt = "Please enter a valid donation amount.";
    } else if (amt < 1 || amt > 1000000) {
      errors.amt = "Amount must be between 1 and 10,00,000.";
    } else {
      var amtInr = convertToINR(amt, input.currency || ACTIVE_CUR);
      if (amtInr > 1000000) {
        errors.amt = "Equivalent INR amount must not exceed ₹10,00,000.";
      }
    }
    if (freq !== "once") {
      if (rawN === "" || isNaN(n) || Math.floor(n) !== n || n < 1 || n > 60) {
        errors.n = "Number of gifts must be a whole number from 1 to 60.";
      }
    }
    return {
      valid: Object.keys(errors).length === 0,
      errors: errors
    };
  }

  // [JavaScript] Pure filter, sort & pagination helpers (used by Tracker and Tests page)
  function filterRecords(list, opts) {
    var q = $.trim(String((opts && opts.q) || "")).toLowerCase();
    var fc = String((opts && opts.camp) || "");
    var fl = String((opts && opts.loc) || "");
    var df = String((opts && opts.from) || "");
    var dt = String((opts && opts.to) || "");

    return list.filter(function (d) {
      if (fc && d.camp !== fc) { return false; }
      if (fl && d.loc !== fl) { return false; }
      if (df && d.date < df) { return false; }
      if (dt && d.date > dt) { return false; }
      if (q) {
        var hay = (d.name + " " + (d.loc || "") + " " + refCode(d.id)).toLowerCase();
        if (hay.indexOf(q) === -1) { return false; }
      }
      return true;
    });
  }

  function sortRecords(list, key, dir) {
    var mult = dir === "asc" ? 1 : -1;
    return list.slice().sort(function (a, b) {
      var va, vb;
      if (key === "total") {
        va = rowTotal(a);
        vb = rowTotal(b);
      } else if (key === "id") {
        va = Number(a.id || 0);
        vb = Number(b.id || 0);
      } else {
        va = String(a[key] || "").toLowerCase();
        vb = String(b[key] || "").toLowerCase();
      }
      if (va < vb) { return -1 * mult; }
      if (va > vb) { return 1 * mult; }
      return (Number(a.id || 0) - Number(b.id || 0)) * mult;
    });
  }

  function paginateRecords(list, page, size) {
    var pSize = Math.max(1, Number(size) || 5);
    var totalPages = Math.max(1, Math.ceil(list.length / pSize));
    var curPage = Math.min(Math.max(1, Number(page) || 1), totalPages);
    var start = (curPage - 1) * pSize;
    return {
      items: list.slice(start, start + pSize),
      page: curPage,
      size: pSize,
      total: list.length,
      totalPages: totalPages,
      start: list.length ? start + 1 : 0,
      end: Math.min(start + pSize, list.length)
    };
  }

  // [jQuery] Toast notification with optional Undo action button
  function toast(msg, opts) {
    var $t = $("#toast");
    var $u = $("#toastUndo");
    $("#toastText").text(msg);
    clearTimeout(toast.timer);
    if (opts && typeof opts.onUndo === "function") {
      $u.show().off("click").on("click", function () {
        $t.removeClass("on");
        $u.hide();
        opts.onUndo();
      });
    } else {
      $u.hide().off("click");
    }
    $t.addClass("on");
    toast.timer = setTimeout(function () {
      $t.removeClass("on");
      $u.hide();
    }, (opts && opts.duration) || (opts && opts.onUndo ? 6500 : 3000));
  }

  // [DOM] Accessible modal open/close helpers with Escape key & focus restore
  function openModal($m) {
    // Dismiss transient toast so it never overlaps modal action buttons
    $("#toast").removeClass("on");
    clearTimeout(toast.timer);
    LAST_FOCUS = document.activeElement;
    $m.addClass("on").attr("aria-hidden", "false");
    var $first = $m.find("button, input, select, textarea, a").filter(":visible").first();
    if ($first.length) { $first.trigger("focus"); }
  }

  function closeModal($m) {
    $m.removeClass("on").attr("aria-hidden", "true");
    if (LAST_FOCUS && typeof LAST_FOCUS.focus === "function") {
      LAST_FOCUS.focus();
      LAST_FOCUS = null;
    }
  }

  function confirmBox(title, body, onConfirm) {
    $("#mt").text(title);
    $("#mp").text(body);
    $("#my").off("click").on("click", function () {
      closeModal($("#modal"));
      onConfirm();
    });
    $("#mn").off("click").on("click", function () {
      closeModal($("#modal"));
    });
    openModal($("#modal"));
  }

  $(document).on("keydown", function (e) {
    if (e.key === "Escape") {
      $(".modal-backdrop.on").each(function () { closeModal($(this)); });
    }
  });
  $(".modal-backdrop").on("click", function (e) {
    if (e.target === this) { closeModal($(this)); }
  });

  // [AJAX] Load configuration & donation list from WordPress admin-ajax.php (JSON)
  function load() {
    return $.ajax({
      url: GW.ajax,
      type: "GET",
      dataType: "json",
      data: { action: "gw_data" }
    }).done(function (res) {
      CFG = res.cfg;
      DB = res.donations || [];
      GW.admin = !!res.is_admin;
    });
  }

  // [AJAX] Refresh donation records from MySQL without reloading the page
  function refresh() {
    return $.ajax({
      url: GW.ajax,
      type: "GET",
      dataType: "json",
      data: { action: "gw_data" }
    }).done(function (res) {
      DB = res.donations || [];
      GW.admin = !!res.is_admin;
      drawAll();
    });
  }

  // [DOM] Update quick amount chips and label when currency changes
  function renderCurrencyUI() {
    if (!CFG) { return; }
    var c = getCur(ACTIVE_CUR);
    $("#amtLabel").html("Amount per gift (" + esc(c.symbol) + ') <span class="req" aria-hidden="true">*</span>');
    $("#resCurBadge").text(c.code);
    $("#monthBadge").text("Currency: " + c.code);
    $("#feePctHint").text("(" + (CFG.fee * 100).toFixed(1).replace(/\.0$/, "") + "%)");

    var chipMap = {
      INR: [500, 1000, 5000, 10000],
      USD: [10, 25, 60, 120],
      EUR: [10, 25, 50, 100],
      GBP: [10, 20, 50, 100]
    };
    var vals = chipMap[c.code] || chipMap.INR;
    $("#chips").html(vals.map(function (v) {
      return '<button type="button" class="chip" data-v="' + v + '">' + esc(c.symbol + v.toLocaleString(c.locale)) + "</button>";
    }).join(""));
  }

  // [DOM] Render live calculator summary panel
  function calcFromForm() {
    return computeCalc({
      amt: $("#amt").val(),
      n: $("#n").val(),
      freq: $("#freq").val(),
      cover: $("#cover").is(":checked"),
      camp: $("#camp").val(),
      currency: ACTIVE_CUR
    }, CFG);
  }

  function paint() {
    if (!CFG) { return; }
    var r = calcFromForm();
    var rows = [
      ["Amount (" + r.n + (r.n === 1 ? " gift)" : " gifts)"), r.a * r.n],
      ["Processing fee (" + (CFG.fee * 100) + "%)", r.fee],
      ["Total you pay", r.paid],
      ["Net reaching campaign", r.net],
      ["Yearly equivalent", r.annual],
      ["Illustrative tax benefit (" + (CFG.taxRate * 100) + "%)", r.tax]
    ];
    $("#out").html(rows.map(function (x) {
      return "<div><span>" + esc(x[0]) + "</span><b>" + esc(fmtRawCurrency(x[1], ACTIVE_CUR)) + "</b></div>";
    }).join(""));

    $("#imp").text("Your estimated impact: about " + r.units.toLocaleString("en-IN") + " " + r.unit + ".");

    var c = cmap($("#camp").val());
    if (c) {
      $("#campMini").html("<strong>" + esc(c.name) + ":</strong> " + esc(c.desc) + " (Goal: " + esc(fmtMoney(c.goal)) + ")");
    }
  }

  function locVal() {
    return $("#loc").val() === "Other" ? $.trim($("#locOther").val()) : $("#loc").val();
  }

  function showValidationErrors(errors) {
    $("#f input, #f select").removeClass("bad");
    $("#f .err").text("");
    var first = null;
    Object.keys(errors).forEach(function (k) {
      var $el = $("#" + k);
      $el.addClass("bad");
      $("#e-" + k).text(errors[k]);
      if (!first) { first = $el; }
    });
    if (first) { first.trigger("focus"); }
  }

  // [DOM] Show donation receipt confirmation modal after successful MySQL save
  function showReceipt(rec, calcResult) {
    $("#rcRef").text(rec.ref || refCode(rec.id));
    var c = cmap(rec.camp);
    var campName = c ? c.name : rec.camp;
    var amtInCur = calcResult ? calcResult.a : convertFromINR(rec.amt, ACTIVE_CUR);
    var paidInCur = calcResult ? calcResult.paid : convertFromINR(rowTotal(rec), ACTIVE_CUR);
    var feeInCur = calcResult ? calcResult.fee : (paidInCur * CFG.fee);
    var netInCur = calcResult ? calcResult.net : (rec.cover_fee ? paidInCur : paidInCur - feeInCur);
    var taxInCur = calcResult ? calcResult.tax : (netInCur * CFG.taxRate);
    var curCode = calcResult ? calcResult.currency : ACTIVE_CUR;
    var units = calcResult ? calcResult.units : (c ? Math.floor((rec.cover_fee ? rowTotal(rec) : rowTotal(rec) * (1 - CFG.fee)) / c.rate) : 0);

    var lines = [
      ["Donor", rec.name],
      ["Date", rec.date],
      ["Campaign", campName],
      ["Location", rec.loc],
      ["Payment method", rec.pay],
      ["Plan", rec.freq + (rec.freq === "once" ? "" : " × " + rec.n)],
      ["Fee covered", rec.cover_fee ? "Yes" : "No"],
      ["Gift amount", fmtRawCurrency(amtInCur, curCode)],
      ["Processing fee", fmtRawCurrency(feeInCur, curCode)],
      ["Total paid", fmtRawCurrency(paidInCur, curCode)],
      ["Net to campaign", fmtRawCurrency(netInCur, curCode)],
      ["Illustrative tax benefit", fmtRawCurrency(taxInCur, curCode)]
    ];

    $("#rcBody").html(lines.map(function (item) {
      return "<div><span>" + esc(item[0]) + "</span><b>" + esc(item[1]) + "</b></div>";
    }).join(""));
    $("#rcImp").text("Estimated impact: about " + units.toLocaleString("en-IN") + " " + (c ? c.unit : "units") + ".");
    openModal($("#receiptModal"));
  }

  // [DOM] Build Campaigns cards (featured on Home + full grid on Campaigns page)
  function renderCampaigns(byCamp) {
    if (!CFG) { return; }
    var makeCard = function (c) {
      var raised = byCamp[c.id] || 0;
      var pct = Math.min(100, c.goal > 0 ? (raised / c.goal) * 100 : 0);
      var deepLink = "?campaign=" + encodeURIComponent(c.id) + "#calculator";
      return (
        '<article class="card camp-card" style="border-top:8px solid ' + esc(c.color) + '">' +
        "<div>" +
        "<h3>" + esc(c.name) + "</h3>" +
        "<p>" + esc(c.desc) + "</p>" +
        '<p class="camp-meta">Raised: <b>' + esc(fmtMoney(raised)) + "</b> of <b>" + esc(fmtMoney(c.goal)) + "</b> (" + pct.toFixed(0) + "%)</p>" +
        '<div class="bar"><i data-w="' + pct.toFixed(1) + '" style="background:' + esc(c.color) + '"></i></div>' +
        '<p class="camp-meta">Impact: 1 ' + esc(c.unit.replace(/s$/, "")) + " ≈ " + esc(fmtMoney(c.rate)) + "</p>" +
        "</div>" +
        '<div class="camp-actions">' +
        '<button type="button" class="btn sm camp-donate" data-c="' + esc(c.id) + '">Donate to this</button>' +
        '<a class="btn sm ghost" href="' + esc(deepLink) + '" title="Direct link to this campaign">Link</a>' +
        "</div>" +
        "</article>"
      );
    };
    $("#campsHome").html(CFG.campaigns.slice(0, 4).map(makeCard).join(""));
    $("#campsAll").html(CFG.campaigns.map(makeCard).join(""));
  }

  // [DOM] Custom SVG Donut Chart (Share by campaign)
  function renderDonut(byCamp, sum) {
    var R = 60, C = 2 * Math.PI * R, off = 0, seg = "", legend = "";
    CFG.campaigns.forEach(function (c) {
      var v = byCamp[c.id] || 0;
      if (!v || !sum) { return; }
      var len = (v / sum) * C;
      seg += '<circle cx="80" cy="80" r="' + R + '" fill="none" stroke="' + esc(c.color) +
        '" stroke-width="26" stroke-dasharray="' + len.toFixed(2) + " " + (C - len).toFixed(2) +
        '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 80 80)">' +
        "<title>" + esc(c.name) + ": " + esc(fmtMoney(v)) + " (" + ((v / sum) * 100).toFixed(1) + "%)</title></circle>";
      off += len;
      legend += '<span class="legend-item"><i class="legend-dot" style="background:' + esc(c.color) + '"></i>' +
        esc(c.name) + " (" + ((v / sum) * 100).toFixed(0) + "%)</span>";
    });
    $("#donut").html(
      '<svg viewBox="0 0 160 160" width="200" height="200" role="img" aria-label="Donations share by campaign">' +
      (seg || '<circle cx="80" cy="80" r="60" fill="none" stroke="#e9e1f0" stroke-width="26"/>') +
      '<text x="80" y="77" text-anchor="middle" style="font-family:Fraunces,serif;font-size:18px;font-weight:700">' + DB.length + "</text>" +
      '<text x="80" y="95" text-anchor="middle" style="font-size:11px;fill:#5D4E6D">gifts</text>' +
      "</svg>"
    );
    $("#donutLegend").html(legend || '<span class="muted-note">No data yet</span>');
  }

  // [DOM] Custom SVG Bar Chart (Donations by month)
  function renderMonthlyBarChart() {
    var byMonth = {};
    DB.forEach(function (d) {
      var m = (d.date || "").slice(0, 7);
      if (!m) { return; }
      byMonth[m] = (byMonth[m] || 0) + rowTotal(d);
    });
    var keys = Object.keys(byMonth).sort();
    if (!keys.length) {
      $("#barChart").html('<p class="muted-note" style="padding:1.5rem 0">No monthly donations to display yet.</p>');
      return;
    }

    var palette = ["#CDB4DB", "#FFAFCC", "#A2D2FF", "#CDEAC0", "#FFD6A5", "#FFC8DD", "#BDE0FE"];
    var maxVal = 0;
    keys.forEach(function (k) { if (byMonth[k] > maxVal) { maxVal = byMonth[k]; } });
    if (maxVal <= 0) { maxVal = 1; }

    var W = Math.max(460, keys.length * 88 + 90);
    var H = 220;
    var padL = 62, padR = 24, padT = 26, padB = 42;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;
    var slot = plotW / keys.length;
    var barW = Math.min(48, slot * 0.58);

    var monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var labelFor = function (ym) {
      var parts = ym.split("-");
      var mi = parseInt(parts[1], 10) - 1;
      return (monthNames[mi] || parts[1]) + " " + parts[0].slice(2);
    };

    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" style="max-width:' + W + 'px;height:auto" role="img" aria-label="Bar chart of donations by month">';
    // Horizontal grid lines
    for (var g = 0; g <= 3; g++) {
      var gy = padT + plotH - (g / 3) * plotH;
      var gVal = (maxVal * g) / 3;
      svg += '<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="rgba(205,180,219,0.5)" stroke-dasharray="4 4"/>';
      svg += '<text x="' + (padL - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" style="font-size:10px;fill:#5D4E6D">' + esc(shortMoney(gVal)) + "</text>";
    }

    keys.forEach(function (k, idx) {
      var val = byMonth[k];
      var bh = Math.max(4, (val / maxVal) * plotH);
      var bx = padL + idx * slot + (slot - barW) / 2;
      var by = padT + plotH - bh;
      var col = palette[idx % palette.length];
      svg += '<g><title>' + esc(labelFor(k)) + ": " + esc(fmtMoney(val)) + "</title>";
      svg += '<rect x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="8" fill="' + col + '" stroke="#3B2F4A" stroke-opacity="0.18"/>';
      svg += '<text x="' + (bx + barW / 2).toFixed(1) + '" y="' + (by - 6).toFixed(1) + '" text-anchor="middle" style="font-size:10px;font-weight:700">' + esc(shortMoney(val)) + "</text>";
      svg += '<text x="' + (bx + barW / 2).toFixed(1) + '" y="' + (padT + plotH + 18) + '" text-anchor="middle" style="font-size:11px;font-weight:700">' + esc(labelFor(k)) + "</text>";
      svg += "</g>";
    });

    svg += "</svg>";
    $("#barChart").html(svg);
  }

  function shortMoney(inrVal) {
    var c = getCur(ACTIVE_CUR);
    var v = convertFromINR(inrVal, c.code);
    if (v >= 1000) {
      return c.symbol + (v / 1000).toFixed(v >= 10000 ? 0 : 1) + "k";
    }
    return c.symbol + v.toFixed(0);
  }

  // [DOM] Populate location filter options dynamically from DB + config
  function refreshLocationFilter() {
    var cur = $("#fl").val();
    var seen = {};
    var locs = [];
    (CFG.locations || []).concat(DB.map(function (d) { return d.loc; })).forEach(function (l) {
      if (l && !seen[l]) { seen[l] = true; locs.push(l); }
    });
    locs.sort();
    $("#fl").html('<option value="">All locations</option>' + locs.map(function (l) {
      return '<option value="' + esc(l) + '">' + esc(l) + "</option>";
    }).join(""));
    $("#fl").val(cur);
  }

  // [DOM] Main render routine for KPIs, campaigns, charts, table, and pagination
  function drawAll() {
    if (!CFG) { return; }
    var sum = 0;
    var byCamp = {};
    DB.forEach(function (d) {
      var t = rowTotal(d);
      sum += t;
      byCamp[d.camp] = (byCamp[d.camp] || 0) + t;
    });

    var avg = DB.length ? sum / DB.length : 0;
    var kpiHtml = [
      ["Total raised", fmtMoney(sum), "#ffe3ee"],
      ["Contributions", DB.length.toLocaleString("en-IN"), "#e3f0ff"],
      ["Average gift", fmtMoney(avg), "#e8f5e1"],
      ["Active campaigns", CFG.campaigns.length, "#fff0dc"]
    ].map(function (k) {
      return '<div class="card stat" style="background:' + k[2] + '"><b>' + esc(k[1]) + "</b><span>" + esc(k[0]) + "</span></div>";
    }).join("");
    $("#kpi").html(kpiHtml);
    $("#stats").html(kpiHtml);

    renderCampaigns(byCamp);

    $("#prog").html(CFG.campaigns.map(function (c) {
      var raised = byCamp[c.id] || 0;
      var pct = Math.min(100, c.goal > 0 ? (raised / c.goal) * 100 : 0);
      return (
        '<div class="prog-row">' +
        '<div class="prog-top"><b>' + esc(c.name) + "</b><span>" + esc(fmtMoney(raised)) + " · " + pct.toFixed(0) + "%</span></div>" +
        '<div class="bar"><i data-w="' + pct.toFixed(1) + '" style="background:' + esc(c.color) + '"></i></div>' +
        "</div>"
      );
    }).join(""));

    setTimeout(function () {
      $(".bar i").each(function () {
        this.style.width = $(this).data("w") + "%";
      });
    }, 45);

    renderDonut(byCamp, sum);
    renderMonthlyBarChart();
    refreshLocationFilter();
    drawTableOnly();
    paint();
    renderCurrencyUI();
  }

  function drawTableOnly() {
    var filtered = filterRecords(DB, {
      q: $("#q").val(),
      camp: $("#fc").val(),
      loc: $("#fl").val(),
      from: $("#df").val(),
      to: $("#dt").val()
    });
    var sorted = sortRecords(filtered, SORT.key, SORT.dir);
    var paged = paginateRecords(sorted, PAGE.index, PAGE.size);
    PAGE.index = paged.page;

    // Update sort button ARIA states and arrows
    $("#txTable .sort-btn").each(function () {
      var k = $(this).data("sort");
      if (k === SORT.key) {
        $(this).attr("aria-sort", SORT.dir === "asc" ? "ascending" : "descending");
        $(this).find(".arrow").text(SORT.dir === "asc" ? "↑" : "↓");
      } else {
        $(this).attr("aria-sort", "none");
        $(this).find(".arrow").text("↕");
      }
    });

    $("#rows").html(paged.items.map(function (d) {
      var c = cmap(d.camp);
      var col = c ? c.color : "#e6dcf5";
      var cName = c ? c.name : d.camp;
      var ref = d.ref || refCode(d.id);
      var acts = "";
      if (GW.admin) {
        acts =
          '<button type="button" class="btn xs alt edit" data-id="' + d.id + '" aria-label="Edit ' + esc(ref) + '">Edit</button>' +
          '<button type="button" class="btn xs danger del" data-id="' + d.id + '" aria-label="Delete ' + esc(ref) + '">Delete</button>';
      } else {
        acts = '<span class="muted-note" title="Administrator login required to edit or delete">Read-only</span>';
      }
      return (
        "<tr>" +
        "<td><strong>" + esc(ref) + "</strong></td>" +
        "<td>" + esc(d.date) + "</td>" +
        "<td>" + esc(d.name) + "</td>" +
        '<td><span class="tag" style="background:' + esc(col) + '">' + esc(cName) + "</span></td>" +
        "<td>" + esc(d.loc || "—") + "</td>" +
        "<td>" + esc(d.freq) + (d.freq === "once" ? "" : " × " + d.n) + "</td>" +
        "<td><b>" + esc(fmtMoney(rowTotal(d))) + "</b></td>" +
        '<td><div class="row-acts">' + acts + "</div></td>" +
        "</tr>"
      );
    }).join(""));

    var empty = paged.total === 0;
    $("#none").toggle(empty);
    $(".tw").first().toggle(!empty);
    $("#pager").toggle(!empty);
    $("#pagerInfo").text("Showing " + paged.start + "–" + paged.end + " of " + paged.total + " contribution" + (paged.total === 1 ? "" : "s"));
    $("#pageNum").text(paged.page + " / " + paged.totalPages);
    $("#prevPage").prop("disabled", paged.page <= 1);
    $("#nextPage").prop("disabled", paged.page >= paged.totalPages);
  }

  // [jQuery] Events: Calculator form
  $("#f").on("input change", "input, select", function () {
    $(this).removeClass("bad");
    var id = this.id;
    if (id && $("#e-" + id).length) { $("#e-" + id).text(""); }
    paint();
  });

  $("#anon").on("change", function () {
    var on = this.checked;
    $("#name").prop("disabled", on);
    if (on) { $("#name").removeClass("bad"); $("#e-name").text(""); }
  });

  $("#freq").on("change", function () {
    var once = this.value === "once";
    $("#n").prop("disabled", once).val(once ? 1 : Math.max(Number($("#n").val()) || 12, 12));
    $("#e-n").text("");
    paint();
  });

  $("#loc").on("change", function () {
    $("#locWrap").toggle(this.value === "Other");
    if (this.value !== "Other") { $("#locOther").removeClass("bad"); $("#e-locOther").text(""); }
  });

  $("#chips").on("click", ".chip", function () {
    $("#amt").val($(this).data("v"));
    $("#amt").removeClass("bad");
    $("#e-amt").text("");
    paint();
  });

  $("#resetCalc").on("click", function () {
    $("#f")[0].reset();
    $("#name").prop("disabled", false);
    $("#n").prop("disabled", true).val(1);
    $("#locWrap").hide();
    $("#f input, #f select").removeClass("bad");
    $("#f .err").text("");
    paint();
    toast("Calculator form cleared.");
  });

  // [AJAX] Submit donation to WordPress MySQL database
  $("#f").on("submit", function (e) {
    e.preventDefault();
    var check = validateInput({
      anon: $("#anon").is(":checked"),
      name: $("#name").val(),
      email: $("#email").val(),
      loc: $("#loc").val(),
      locOther: $("#locOther").val(),
      amt: $("#amt").val(),
      freq: $("#freq").val(),
      n: $("#n").val(),
      currency: ACTIVE_CUR
    });
    if (!check.valid) {
      showValidationErrors(check.errors);
      return;
    }

    var r = calcFromForm();
    var c = cmap($("#camp").val());
    var chosenLoc = locVal();
    var payMethod = $("#pay").val();
    var donorName = $("#anon").is(":checked") ? "Anonymous" : $.trim($("#name").val());

    confirmBox(
      "Confirm your donation",
      fmtRawCurrency(r.paid, ACTIVE_CUR) + " to " + (c ? c.name : "") + " (" + chosenLoc + ") via " + payMethod + ".",
      function () {
        var $b = $("#go");
        $b.addClass("load").prop("disabled", true).find(".t").text("Saving…");

        $.ajax({
          url: GW.ajax,
          type: "POST",
          dataType: "json",
          data: {
            action: "gw_add",
            nonce: GW.nonce,
            name: donorName,
            email: $.trim($("#email").val()),
            camp: $("#camp").val(),
            loc: chosenLoc,
            pay: payMethod,
            amt: r.amtInr,
            freq: r.freq,
            n: r.n,
            cover_fee: r.cover ? 1 : 0,
            currency: ACTIVE_CUR
          }
        }).done(function (res) {
          if (!res || !res.success) {
            toast((res && res.data) || "Could not save donation.");
            return;
          }
          var saved = res.data.record;
          refresh().done(function () {
            showReceipt(saved, r);
          });
        }).fail(function (xhr) {
          var msg = "Server error. Please try again.";
          if (xhr.responseJSON && xhr.responseJSON.data) { msg = xhr.responseJSON.data; }
          toast(msg);
        }).always(function () {
          $b.removeClass("load").prop("disabled", false).find(".t").text("Donate and record");
        });
      }
    );
  });

  // Receipt modal actions
  $("#rcClose").on("click", function () { closeModal($("#receiptModal")); });
  $("#rcPrint").on("click", function () { window.print(); });
  $("#rcTracker").on("click", function () {
    closeModal($("#receiptModal"));
    location.hash = "tracker";
  });

  // Currency selector
  $("#curSel").on("change", function () {
    ACTIVE_CUR = $(this).val();
    drawAll();
    toast("Currency switched to " + ACTIVE_CUR + ".");
  });

  // Deep-link buttons from Home & Campaigns views
  $(document).on("click", ".camp-donate", function () {
    var id = $(this).data("c");
    $("#camp").val(id);
    paint();
    location.hash = "calculator";
    toast("Selected campaign: " + (cmap(id) ? cmap(id).name : id));
  });

  // Tracker Filters, Sorting & Pagination
  $("#q, #fc, #fl, #df, #dt").on("input change", function () {
    PAGE.index = 1;
    drawTableOnly();
  });
  $("#clearFilters").on("click", function () {
    $("#q").val("");
    $("#fc").val("");
    $("#fl").val("");
    $("#df").val("");
    $("#dt").val("");
    PAGE.index = 1;
    drawTableOnly();
    toast("Filters cleared.");
  });

  $("#txTable").on("click", ".sort-btn", function () {
    var k = $(this).data("sort");
    if (SORT.key === k) {
      SORT.dir = SORT.dir === "asc" ? "desc" : "asc";
    } else {
      SORT.key = k;
      SORT.dir = (k === "date" || k === "total" || k === "id") ? "desc" : "asc";
    }
    PAGE.index = 1;
    drawTableOnly();
  });

  $("#pageSize").on("change", function () {
    PAGE.size = parseInt($(this).val(), 10) || 5;
    PAGE.index = 1;
    drawTableOnly();
  });
  $("#prevPage").on("click", function () {
    if (PAGE.index > 1) { PAGE.index--; drawTableOnly(); }
  });
  $("#nextPage").on("click", function () {
    PAGE.index++;
    drawTableOnly();
  });

  // [AJAX] Admin Edit Modal (loads real email via gw_get_admin, saves via gw_update)
  $("#rows").on("click", ".edit", function () {
    var id = Number($(this).data("id"));
    if (!GW.admin) { toast("Only the administrator can edit records."); return; }

    $.ajax({
      url: GW.ajax,
      type: "POST",
      dataType: "json",
      data: { action: "gw_get_admin", nonce: GW.nonce, id: id }
    }).done(function (res) {
      if (!res || !res.success) {
        toast((res && res.data) || "Unable to load record.");
        return;
      }
      var r = res.data;
      $("#edTitle").text("Edit Donation " + r.ref);
      $("#edId").val(r.id);
      $("#edName").val(r.name);
      $("#edDate").val(r.date);
      $("#edEmail").val(r.email);
      $("#edCamp").val(r.camp);
      $("#edLoc").val(r.loc);
      $("#edAmt").val(r.amt);
      $("#edFreq").val(r.freq);
      $("#edN").val(r.n).prop("disabled", r.freq === "once");
      $("#edPay").val(r.pay);
      $("#edCur").val(r.currency || "INR");
      $("#edCover").prop("checked", !!r.cover_fee);
      $("#edErr").text("");
      openModal($("#editModal"));
    }).fail(function () {
      toast("Could not load record for editing.");
    });
  });

  $("#edFreq").on("change", function () {
    var once = this.value === "once";
    $("#edN").prop("disabled", once);
    if (once) { $("#edN").val(1); }
  });
  $("#edCancel").on("click", function () { closeModal($("#editModal")); });

  $("#editForm").on("submit", function (e) {
    e.preventDefault();
    var $b = $("#edSave");
    $b.addClass("load").prop("disabled", true);
    $("#edErr").text("");

    $.ajax({
      url: GW.ajax,
      type: "POST",
      dataType: "json",
      data: {
        action: "gw_update",
        nonce: GW.nonce,
        id: $("#edId").val(),
        name: $("#edName").val(),
        date: $("#edDate").val(),
        email: $("#edEmail").val(),
        camp: $("#edCamp").val(),
        loc: $("#edLoc").val(),
        amt: $("#edAmt").val(),
        freq: $("#edFreq").val(),
        n: $("#edN").val(),
        pay: $("#edPay").val(),
        currency: $("#edCur").val(),
        cover_fee: $("#edCover").is(":checked") ? 1 : 0
      }
    }).done(function (res) {
      if (!res || !res.success) {
        $("#edErr").text((res && res.data) || "Could not update record.");
        return;
      }
      closeModal($("#editModal"));
      refresh().done(function () {
        toast("Updated " + res.data.ref + " successfully.");
      });
    }).fail(function (xhr) {
      $("#edErr").text((xhr.responseJSON && xhr.responseJSON.data) || "Server error while updating.");
    }).always(function () {
      $b.removeClass("load").prop("disabled", false);
    });
  });

  // [AJAX] Admin Delete with Undo Toast (gw_delete + gw_restore)
  $("#rows").on("click", ".del", function () {
    var id = Number($(this).data("id"));
    if (!GW.admin) { toast("Only the administrator can delete records."); return; }

    confirmBox(
      "Delete " + refCode(id) + "?",
      "This removes the record from MySQL. You will have an Undo option right after deleting.",
      function () {
        $.ajax({
          url: GW.ajax,
          type: "POST",
          dataType: "json",
          data: { action: "gw_delete", nonce: GW.nonce, id: id }
        }).done(function (res) {
          if (!res || !res.success) {
            toast((res && res.data) || "Delete failed.");
            return;
          }
          var token = res.data.undo_token;
          refresh().done(function () {
            toast("Deleted " + refCode(id) + ".", {
              duration: 7000,
              onUndo: function () {
                $.ajax({
                  url: GW.ajax,
                  type: "POST",
                  dataType: "json",
                  data: { action: "gw_restore", nonce: GW.nonce, undo_token: token }
                }).done(function (r2) {
                  if (r2 && r2.success) {
                    refresh().done(function () { toast("Restored " + refCode(r2.data.id) + "!"); });
                  } else {
                    toast((r2 && r2.data) || "Could not restore record.");
                  }
                }).fail(function () { toast("Undo failed."); });
              }
            });
          });
        }).fail(function (xhr) {
          toast((xhr.responseJSON && xhr.responseJSON.data) || "Delete rejected.");
        });
      }
    );
  });

  // [JSON] Export JSON & Export CSV
  function downloadFile(name, text, type) {
    var blob = new Blob([text], { type: type });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function csvCell(v) {
    return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
  }

  $("#xj").on("click", function () {
    downloadFile("givewell-donations.json", JSON.stringify(DB, null, 2), "application/json");
    toast("Exported " + DB.length + " records as JSON.");
  });

  $("#xc").on("click", function () {
    var header = "ref,date,donor,campaign,location,payment,frequency,gifts,cover_fee,currency,amount_inr,total_inr";
    var body = DB.map(function (d) {
      return [
        csvCell(d.ref || refCode(d.id)),
        csvCell(d.date),
        csvCell(d.name),
        csvCell(d.camp),
        csvCell(d.loc),
        csvCell(d.pay),
        csvCell(d.freq),
        d.n,
        d.cover_fee ? 1 : 0,
        csvCell(d.currency || "INR"),
        d.amt,
        rowTotal(d)
      ].join(",");
    }).join("\n");
    downloadFile("givewell-donations.csv", header + "\n" + body, "text/csv;charset=utf-8");
    toast("Exported " + DB.length + " records as CSV.");
  });

  // [JSON] + [AJAX] Import JSON modal (admin-only)
  $("#ij").on("click", function () {
    if (!GW.admin) { toast("Only the administrator can import records."); return; }
    $("#imErr").text("");
    $("#imFile").val("");
    $("#imText").val("");
    openModal($("#importModal"));
  });
  $("#imCancel").on("click", function () { closeModal($("#importModal")); });

  $("#imFile").on("change", function () {
    var file = this.files && this.files[0];
    if (!file) { return; }
    var reader = new FileReader();
    reader.onload = function () { $("#imText").val(reader.result); };
    reader.readAsText(file);
  });

  $("#imSubmit").on("click", function () {
    var raw = $.trim($("#imText").val());
    var parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      $("#imErr").text("Invalid JSON syntax: " + e.message);
      return;
    }
    if (!Array.isArray(parsed) || !parsed.length) {
      $("#imErr").text("JSON must be a non-empty array of donation records.");
      return;
    }
    var $b = $("#imSubmit");
    $b.addClass("load").prop("disabled", true);
    $.ajax({
      url: GW.ajax,
      type: "POST",
      dataType: "json",
      data: { action: "gw_import", nonce: GW.nonce, records: JSON.stringify(parsed) }
    }).done(function (res) {
      if (!res || !res.success) {
        $("#imErr").text((res && res.data) || "Import failed.");
        return;
      }
      closeModal($("#importModal"));
      refresh().done(function () {
        toast("Imported " + res.data.imported + " record(s)" + (res.data.skipped ? ", skipped " + res.data.skipped : "") + ".");
      });
    }).fail(function (xhr) {
      $("#imErr").text((xhr.responseJSON && xhr.responseJSON.data) || "Server error during import.");
    }).always(function () {
      $b.removeClass("load").prop("disabled", false);
    });
  });

  // [AJAX] Reset sample data (admin-only)
  $("#rs").on("click", function () {
    if (!GW.admin) { toast("Only the administrator can reset data."); return; }
    confirmBox(
      "Reset to sample data?",
      "All current database records will be replaced with the original sample dataset.",
      function () {
        $.ajax({
          url: GW.ajax,
          type: "POST",
          dataType: "json",
          data: { action: "gw_reset", nonce: GW.nonce }
        }).done(function (res) {
          if (!res || !res.success) {
            toast((res && res.data) || "Reset failed.");
            return;
          }
          refresh().done(function () {
            PAGE.index = 1;
            drawTableOnly();
            toast("Sample data restored (" + res.data.restored + " records).");
          });
        }).fail(function (xhr) {
          toast((xhr.responseJSON && xhr.responseJSON.data) || "Reset rejected.");
        });
      }
    );
  });

  // Mobile nav toggle
  $("#navToggle").on("click", function () {
    var open = $("#mainNav").toggleClass("open").hasClass("open");
    $(this).attr("aria-expanded", open ? "true" : "false");
  });
  $("#mainNav").on("click", "a", function () {
    $("#mainNav").removeClass("open");
    $("#navToggle").attr("aria-expanded", "false");
  });

  // [JavaScript] Client-side hash router with styled 404 fallback
  var VALID_ROUTES = ["home", "campaigns", "calculator", "tracker", "about", "tests"];
  function route() {
    var raw = (location.hash || "#home").slice(1).split("?")[0];
    var h = raw || "home";
    var exists = VALID_ROUTES.indexOf(h) !== -1;
    $(".view").removeClass("on");
    $("#" + (exists ? h : "notfound")).addClass("on");
    $("header nav a").removeClass("on").filter('[data-route="' + h + '"]').addClass("on");
    window.scrollTo(0, 0);
    if (CFG && (h === "tracker" || h === "home" || h === "campaigns")) {
      drawAll();
    }
  }
  $(window).on("hashchange", route);

  // [JavaScript] Handle campaign deep links (?campaign=id)
  function applyDeepLink() {
    var params = new URLSearchParams(window.location.search);
    var campId = params.get("campaign");
    if (campId && CFG && CFG.campaigns.some(function (c) { return c.id === campId; })) {
      $("#camp").val(campId);
      if (!location.hash || location.hash === "#home") {
        location.hash = "calculator";
      }
    }
  }

  // Expose pure helpers & state safely for automated Tests page
  window.GiveWellApp = {
    getConfig: function () { return CFG; },
    getDonations: function () { return DB.slice(); },
    computeCalc: computeCalc,
    validateInput: validateInput,
    filterRecords: filterRecords,
    sortRecords: sortRecords,
    paginateRecords: paginateRecords,
    convertFromINR: convertFromINR,
    convertToINR: convertToINR,
    rowTotal: rowTotal,
    refCode: refCode,
    refresh: refresh
  };

  // Boot sequence
  load().done(function () {
    var campOpts = CFG.campaigns.map(function (c) {
      return '<option value="' + esc(c.id) + '">' + esc(c.name) + "</option>";
    }).join("");
    $("#camp").html(campOpts);
    $("#edCamp").html(campOpts);
    $("#fc").html('<option value="">All campaigns</option>' + campOpts);
    $("#loc").html(CFG.locations.map(function (l) {
      return "<option>" + esc(l) + "</option>";
    }).join("") + '<option value="Other">Other place…</option>');

    // Populate currency selector from campaigns.json
    if (CFG.currencies) {
      var curOpts = Object.keys(CFG.currencies).map(function (k) {
        return '<option value="' + esc(k) + '">' + esc(CFG.currencies[k].label) + "</option>";
      }).join("");
      $("#curSel").html(curOpts).val(CFG.defaultCurrency || "INR");
      ACTIVE_CUR = $("#curSel").val();
    }

    // Hide admin-only toolbar buttons gently for visitors
    if (!GW.admin) {
      $(".admin-only-btn").hide();
      $("#rs").hide();
    }

    applyDeepLink();
    drawAll();
    route();
    $("#pre").addClass("off");
    $(document).trigger("gw:ready");
  }).fail(function () {
    $("#pre").addClass("off");
    $("#campsHome, #campsAll").html(
      '<div class="card empty">Could not load data from WordPress AJAX. <button type="button" class="btn sm" onclick="location.reload()">Retry</button></div>'
    );
    route();
  });
});
