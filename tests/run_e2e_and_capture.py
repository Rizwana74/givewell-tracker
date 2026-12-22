"""
GiveWell Tracker - Automated E2E Test & Screenshot Capture Script
Runs real Chromium (installed Google Chrome) via Playwright against
http://localhost/givewell/ as both Visitor and Administrator.
"""
import json
import os
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = "http://localhost/givewell"
PMA_URL = "http://127.0.0.1/phpmyadmin/index.php?route=/sql&db=givewell_db&table=wp_gw_donations"
ROOT = Path(__file__).resolve().parent.parent
SHOT_DIR = ROOT / "docs" / "screenshots"
RESULTS_FILE = ROOT / "tests" / "test_results.json"
CREDS_FILE = ROOT / "tmp_dl" / "admin_creds.txt"

SHOT_DIR.mkdir(parents=True, exist_ok=True)


def load_creds():
    creds = {}
    for line in CREDS_FILE.read_text(encoding="utf-8").splitlines():
        if "=" in line:
            k, v = line.split("=", 1)
            creds[k.strip()] = v.strip()
    return creds


def shot(page, name, full_page=False):
    path = SHOT_DIR / name
    page.screenshot(path=str(path), full_page=full_page)
    print(f"  [shot] {name} ({path.stat().st_size // 1024} KB)")


def wait_ready(page):
    page.wait_for_selector("#pre.off", state="attached", timeout=15000)
    page.wait_for_timeout(450)


def main():
    creds = load_creds()
    report = {
        "visitor_console_errors": [],
        "admin_console_errors": [],
        "page_errors": [],
        "failed_requests": [],
        "checks": {},
        "responsive": {},
        "visitor_tests": [],
        "admin_tests": [],
        "created_ref": None,
    }

    with sync_playwright() as p:
        browser = p.chromium.launch(
            channel="chrome",
            headless=True,
            args=["--disable-gpu", "--no-sandbox"],
        )

        # ================= 1. VISITOR CONTEXT =================
        print("\n=== VISITOR E2E TESTS (1440x900) ===")
        vctx = browser.new_context(viewport={"width": 1440, "height": 900})
        page = vctx.new_page()

        page.on("console", lambda m: report["visitor_console_errors"].append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: report["page_errors"].append(str(e)))
        page.on("requestfailed", lambda req: report["failed_requests"].append(f"{req.url}: {req.failure}"))

        page.goto(f"{BASE}/", wait_until="networkidle")
        wait_ready(page)

        # Home screenshot
        home_stats = page.locator("#stats .stat").count()
        home_camps = page.locator("#campsHome .camp-card").count()
        report["checks"]["home_loaded"] = (home_stats == 4 and home_camps == 4)
        print(f"  Home: {home_stats} KPI cards, {home_camps} featured campaigns")
        page.wait_for_timeout(1100)
        shot(page, "01_home.png", full_page=True)

        # Campaigns view
        page.click('header nav a[data-route="campaigns"]')
        page.wait_for_timeout(500)
        all_camps = page.locator("#campsAll .camp-card").count()
        report["checks"]["campaigns_8"] = (all_camps == 8)
        print(f"  Campaigns: {all_camps} cards")
        shot(page, "02_campaigns.png", full_page=True)

        # About view
        page.click('header nav a[data-route="about"]')
        page.wait_for_timeout(400)
        shot(page, "01b_about.png", full_page=True)

        # Deep link test (?campaign=health#calculator)
        page.goto(f"{BASE}/?campaign=health#calculator", wait_until="networkidle")
        wait_ready(page)
        deep_val = page.locator("#camp").input_value()
        report["checks"]["deep_link_health"] = (deep_val == "health")
        print(f"  Deep link ?campaign=health -> selected={deep_val}")

        # Calculator validation test (empty name, invalid email, Other location empty)
        page.fill("#name", "")
        page.fill("#email", "not-an-email")
        page.select_option("#loc", "Other")
        page.fill("#locOther", "")
        page.click("#go")
        page.wait_for_timeout(300)
        err_name = page.locator("#e-name").inner_text()
        err_email = page.locator("#e-email").inner_text()
        err_loc = page.locator("#e-locOther").inner_text()
        report["checks"]["validation_errors"] = bool(err_name and err_email and err_loc)
        print(f"  Validation errors shown: name={bool(err_name)}, email={bool(err_email)}, locOther={bool(err_loc)}")
        page.evaluate("window.scrollTo(0, 0)")
        page.wait_for_timeout(200)
        shot(page, "03_calculator_validation.png", full_page=True)

        # Sample input: Rs 5,000 monthly x 12 to Books for Every Child
        page.fill("#name", "Test Visitor")
        page.fill("#email", "visitor@example.com")
        page.select_option("#camp", "edu")
        page.select_option("#loc", "Madurai")
        page.fill("#amt", "5000")
        page.select_option("#freq", "monthly")
        page.fill("#n", "12")
        page.uncheck("#cover")
        page.wait_for_timeout(250)
        out_uncov = page.locator("#out").inner_text()
        imp_uncov = page.locator("#imp").inner_text()
        report["checks"]["calc_uncovered"] = ("60,000" in out_uncov and "1,500" in out_uncov and "58,500" in out_uncov and "8,775" in out_uncov and "195" in imp_uncov)
        print(f"  Fee NOT covered OK={report['checks']['calc_uncovered']} | {imp_uncov}")

        # Cover processing fee
        page.check("#cover")
        page.wait_for_timeout(250)
        out_cov = page.locator("#out").inner_text()
        imp_cov = page.locator("#imp").inner_text()
        report["checks"]["calc_covered"] = ("61,500" in out_cov and "1,500" in out_cov and "60,000" in out_cov and "9,000" in out_cov and "200" in imp_cov)
        print(f"  Fee COVERED OK={report['checks']['calc_covered']} | {imp_cov}")
        page.evaluate("window.scrollTo(0, 0)")
        page.wait_for_timeout(250)
        shot(page, "04_calculator_results.png", full_page=True)

        # Currency switch check
        page.select_option("#curSel", "USD")
        page.wait_for_timeout(250)
        usd_ok = "$" in page.locator("#amtLabel").inner_text()
        page.select_option("#curSel", "INR")
        page.wait_for_timeout(250)
        report["checks"]["currency_switch"] = usd_ok and "₹" in page.locator("#amtLabel").inner_text()
        print(f"  Currency switch USD->INR OK={report['checks']['currency_switch']}")

        # Submit donation & confirm receipt modal
        page.click("#go")
        page.wait_for_selector("#modal.on", timeout=5000)
        page.click("#my")
        page.wait_for_selector("#receiptModal.on", timeout=10000)
        ref = page.locator("#rcRef").inner_text().strip()
        report["created_ref"] = ref
        report["checks"]["receipt_modal"] = bool(re.match(r"^GW-\d{4}$", ref))
        print(f"  Receipt modal shown: ref={ref}")
        shot(page, "05_receipt_modal.png", full_page=False)

        # Go to Tracker from receipt modal
        page.click("#rcTracker")
        page.wait_for_timeout(1200)
        page.evaluate("window.scrollTo(0, 0)")
        page.wait_for_timeout(400)
        # Verify read-only actions for visitor
        has_edit = page.locator("#rows .edit").count()
        has_del = page.locator("#rows .del").count()
        report["checks"]["visitor_readonly"] = (has_edit == 0 and has_del == 0)
        print(f"  Tracker visitor buttons: edit={has_edit}, delete={has_del} (readonly OK={report['checks']['visitor_readonly']})")
        shot(page, "06_tracker_charts.png", full_page=True)

        # Scroll to tracker table & capture
        page.locator("#txTable").scroll_into_view_if_needed()
        page.wait_for_timeout(350)
        shot(page, "07_tracker_table.png", full_page=False)

        # Test sorting, pagination, filters, empty state
        page.click('#txTable .sort-btn[data-sort="total"]')
        page.wait_for_timeout(200)
        first_donor = page.locator("#rows tr").first.inner_text()
        page.click("#nextPage")
        page.wait_for_timeout(200)
        p2_info = page.locator("#pageNum").inner_text()
        page.click("#prevPage")
        page.wait_for_timeout(200)
        report["checks"]["sort_and_pagination"] = ("Test Visitor" in first_donor and p2_info.startswith("2 /"))
        print(f"  Sort total desc first='Test Visitor' OK={'Test Visitor' in first_donor}, Page 2='{p2_info}'")

        page.fill("#q", "zzzz-no-match-xyz")
        page.wait_for_timeout(250)
        empty_vis = page.locator("#none").is_visible()
        report["checks"]["empty_state"] = empty_vis
        shot(page, "06b_tracker_empty.png", full_page=False)
        page.click("#clearFilters")
        page.wait_for_timeout(200)

        # 404 route check
        page.goto(f"{BASE}/#does-not-exist", wait_until="networkidle")
        wait_ready(page)
        nf_vis = page.locator("#notfound.on").is_visible()
        report["checks"]["404_view"] = nf_vis
        print(f"  404 view visible={nf_vis}")
        shot(page, "13_404.png", full_page=False)

        # Tests page as Visitor
        page.goto(f"{BASE}/#tests", wait_until="networkidle")
        wait_ready(page)
        page.click("#runTestsBtn")
        page.wait_for_function("() => window.gwTestResults && window.gwTestResults.length === 30", timeout=20000)
        v_results = page.evaluate("() => window.gwTestResults")
        report["visitor_tests"] = v_results
        v_pass = sum(1 for r in v_results if r["status"] == "pass")
        print(f"  VISITOR Test Suite: {v_pass}/{len(v_results)} PASS")
        if v_pass != len(v_results):
            for r in v_results:
                if r["status"] != "pass":
                    print(f"    FAIL {r['id']}: {r['desc']} -> {r['actual']}")

        # Responsive overflow check at 360, 768, 1024, 1440
        for w, h in [(360, 780), (768, 1024), (1024, 768), (1440, 900)]:
            page.set_viewport_size({"width": w, "height": h})
            page.goto(f"{BASE}/#home", wait_until="networkidle")
            wait_ready(page)
            ov_home = page.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1")
            page.click('header nav a[data-route="calculator"]' if w > 820 else "#navToggle")
            if w <= 820:
                page.wait_for_timeout(150)
                page.click('header nav a[data-route="calculator"]')
            page.wait_for_timeout(300)
            ov_calc = page.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1")
            report["responsive"][f"{w}x{h}"] = {"home_no_overflow": ov_home, "calc_no_overflow": ov_calc}
            print(f"  Responsive {w}x{h}: home_ok={ov_home}, calc_ok={ov_calc}")
            if w == 360:
                page.goto(f"{BASE}/#home", wait_until="networkidle")
                wait_ready(page)
                shot(page, "12_mobile_360.png", full_page=False)

        vctx.close()

        # ================= 2. ADMIN CONTEXT =================
        print("\n=== ADMIN E2E TESTS (1440x900) ===")
        actx = browser.new_context(viewport={"width": 1440, "height": 900})
        ap = actx.new_page()
        ap.on("console", lambda m: report["admin_console_errors"].append(m.text) if m.type == "error" else None)
        ap.on("pageerror", lambda e: report["page_errors"].append(str(e)))

        # Login to WordPress
        ap.goto(f"{BASE}/wp-login.php", wait_until="networkidle")
        ap.fill("#user_login", creds["user"])
        ap.fill("#user_pass", creds["password"])
        ap.click("#wp-submit")
        ap.wait_for_url("**/wp-admin/**", timeout=15000)
        print("  Logged into wp-admin as admin")

        # Open GiveWell front-end as admin
        ap.goto(f"{BASE}/#tracker", wait_until="networkidle")
        wait_ready(ap)
        is_admin_flag = ap.evaluate("() => window.GW && window.GW.admin")
        report["checks"]["admin_logged_in"] = bool(is_admin_flag)
        print(f"  Front-end GW.admin={is_admin_flag}")

        # Edit the Test Visitor donation created earlier
        new_id = int(re.sub(r"\D", "", report["created_ref"] or "0"))
        if new_id:
            ap.fill("#q", "Test Visitor")
            ap.wait_for_timeout(500)
            edit_btn = ap.locator("#rows tr", has_text="Test Visitor").locator(".edit").first
            edit_btn.wait_for(state="visible", timeout=8000)
            edit_btn.click()
            ap.wait_for_function("() => document.getElementById('editModal').classList.contains('on')", timeout=10000)
            ap.wait_for_timeout(350)
            loaded_email = ap.locator("#edEmail").input_value()
            report["checks"]["edit_modal_email_loaded"] = (loaded_email == "visitor@example.com")
            print(f"  Edit modal loaded email='{loaded_email}'")
            shot(ap, "08_edit_modal.png", full_page=False)

            # Save an update
            ap.fill("#edLoc", "Coimbatore")
            ap.click("#edSave")
            ap.wait_for_selector("#editModal.on", state="hidden", timeout=8000)
            ap.wait_for_timeout(500)
            row_txt = ap.locator("#rows tr").first.inner_text()
            report["checks"]["edit_saved"] = ("Coimbatore" in row_txt)
            print(f"  Edit saved (Coimbatore visible={report['checks']['edit_saved']})")

            # Delete with Undo Toast test!
            ap.locator(f'#rows .del[data-id="{new_id}"]').click()
            ap.wait_for_selector("#modal.on", timeout=5000)
            ap.click("#my")
            ap.wait_for_selector("#toastUndo:visible", timeout=8000)
            print("  Delete triggered Undo toast!")
            ap.click("#toastUndo")
            ap.wait_for_timeout(900)
            restored_txt = ap.locator("#rows").inner_text()
            report["checks"]["undo_restore"] = ("Test Visitor" in restored_txt)
            print(f"  Undo restored record={report['checks']['undo_restore']}")

            # Clean up test record permanently so DB holds the 12 clean sample rows
            ap.locator(f'#rows .del[data-id="{new_id}"]').click()
            ap.wait_for_selector("#modal.on", timeout=5000)
            ap.click("#my")
            ap.wait_for_timeout(600)
            ap.click("#clearFilters")
            ap.wait_for_timeout(300)

        # Admin Tests page (30/30)
        ap.goto(f"{BASE}/#tests", wait_until="networkidle")
        wait_ready(ap)
        ap.click("#runTestsBtn")
        ap.wait_for_function("() => window.gwTestResults && window.gwTestResults.length === 30", timeout=20000)
        a_results = ap.evaluate("() => window.gwTestResults")
        report["admin_tests"] = a_results
        a_pass = sum(1 for r in a_results if r["status"] == "pass")
        print(f"  ADMIN Test Suite: {a_pass}/{len(a_results)} PASS")
        if a_pass != len(a_results):
            for r in a_results:
                if r["status"] != "pass":
                    print(f"    FAIL {r['id']}: {r['desc']} -> {r['actual']}")
        shot(ap, "09_tests_passing.png", full_page=True)

        # wp-admin GiveWell page
        ap.goto(f"{BASE}/wp-admin/admin.php?page=givewell", wait_until="networkidle")
        ap.wait_for_timeout(500)
        shot(ap, "10_wp_admin_givewell.png", full_page=True)

        # phpMyAdmin showing wp_gw_donations
        ap.goto(PMA_URL, wait_until="networkidle", timeout=30000)
        ap.wait_for_timeout(1200)
        shot(ap, "11_phpmyadmin_table.png", full_page=False)

        actx.close()
        browser.close()

    RESULTS_FILE.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"\nSaved full E2E report to {RESULTS_FILE}")
    print(f"Visitor console errors: {len(report['visitor_console_errors'])}")
    print(f"Admin console errors:   {len(report['admin_console_errors'])}")
    print(f"Page errors:            {len(report['page_errors'])}")
    # Filter expected HTTP 400/403 from negative security tests? Show all clearly
    if report["visitor_console_errors"]:
        print("  Visitor console:", report["visitor_console_errors"])
    if report["admin_console_errors"]:
        print("  Admin console:", report["admin_console_errors"])
    if report["page_errors"]:
        print("  Page errors:", report["page_errors"])


if __name__ == "__main__":
    main()
