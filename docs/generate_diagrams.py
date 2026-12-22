"""
Generate crisp vector-quality PNG diagrams for GiveWell_Tracker_Record.docx
in the exact GiveWell light-pastel design palette.
"""
from pathlib import Path
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch, Circle

OUT = Path(__file__).resolve().parent / "figures"
OUT.mkdir(parents=True, exist_ok=True)


def make_workflow_diagram():
    fig, ax = plt.subplots(figsize=(11, 5.2), dpi=220)
    fig.patch.set_facecolor("#FFF8F5")
    ax.set_facecolor("#FFF8F5")
    ax.set_xlim(0, 11)
    ax.set_ylim(0, 5.2)
    ax.axis("off")

    ax.text(5.5, 4.82, "GiveWell Tracker — End-to-End Request & Data Workflow",
            ha="center", va="center", fontsize=14, fontweight="bold", color="#3B2F4A")
    ax.text(5.5, 4.48, "Browser  →  jQuery AJAX  →  WordPress admin-ajax.php  →  PHP Validation  →  MySQL  →  JSON  →  DOM Update",
            ha="center", va="center", fontsize=8.8, color="#5D4E6D")

    boxes = [
        (0.35, 2.35, 1.8, 1.5, "#FFC8DD", "1. Browser UI",
         "Home / Campaigns\nCalculator / Tracker\nAbout / Tests / 404\n(HTML5 + CSS3 + DOM)"),
        (2.45, 2.35, 1.75, 1.5, "#CDB4DB", "2. jQuery AJAX",
         "Event Handlers\nValidation & Math\n$.ajax() GET/POST\nNonce Included"),
        (4.5, 2.35, 1.9, 1.5, "#BDE0FE", "3. admin-ajax.php",
         "wp_ajax_gw_*\nwp_ajax_nopriv_*\ncheck_ajax_referer()\nRole Cap Checks"),
        (6.7, 2.35, 1.85, 1.5, "#FFD6A5", "4. PHP Controller",
         "GiveWell_Tracker\nSanitize & Validate\n$wpdb->prepare()\nStrip Public Emails"),
        (8.85, 2.35, 1.8, 1.5, "#CDEAC0", "5. MySQL DB",
         "wp_gw_donations\n12 Columns + Keys\nCRUD + Undo Token\ncampaigns.json"),
    ]

    for x, y, w, h, col, title, body in boxes:
        card = FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.06,rounding_size=0.18",
                              facecolor=col, edgecolor="#3B2F4A", linewidth=1.3)
        ax.add_patch(card)
        ax.text(x + w / 2, y + h - 0.30, title, ha="center", va="center",
                fontsize=9.8, fontweight="bold", color="#3B2F4A")
        ax.text(x + w / 2, y + 0.54, body, ha="center", va="center",
                fontsize=7.6, color="#3B2F4A", linespacing=1.45)

    # Forward arrows
    for x1, x2 in [(2.21, 2.40), (4.26, 4.45), (6.46, 6.65), (8.61, 8.80)]:
        arr = FancyArrowPatch((x1, 3.12), (x2, 3.12), arrowstyle="-|>,head_length=6,head_width=4",
                              color="#3B2F4A", linewidth=1.6)
        ax.add_patch(arr)

    # Return JSON bus at bottom
    ret_box = FancyBboxPatch((1.05, 0.72), 8.9, 0.92, boxstyle="round,pad=0.05,rounding_size=0.18",
                             facecolor="#E8F5E1", edgecolor="#3B2F4A", linewidth=1.2, linestyle="--")
    ax.add_patch(ret_box)
    ax.text(5.5, 1.32, "6. JSON Response  →  DOM & SVG Live Update",
            ha="center", va="center", fontsize=10, fontweight="bold", color="#3B2F4A")
    ax.text(5.5, 0.97, "wp_send_json_success() returns structured JSON (no donor email to visitors)  •  Updates KPIs, Receipt Modal (GW-xxxx), Donut & Monthly Bar Charts, Table & Toast",
            ha="center", va="center", fontsize=7.6, color="#3B2F4A")

    # Down arrow from MySQL to Return bus, Up arrow from Return bus to Browser
    ax.add_patch(FancyArrowPatch((9.75, 2.28), (9.75, 1.68),
                                 arrowstyle="-|>,head_length=6,head_width=4", color="#3B2F4A", linewidth=1.5))
    ax.add_patch(FancyArrowPatch((1.25, 1.68), (1.25, 2.28),
                                 arrowstyle="-|>,head_length=6,head_width=4", color="#3B2F4A", linewidth=1.5))

    # Endpoint tags line
    ax.text(5.5, 0.28, "Endpoints:  gw_data (GET)  |  gw_add (POST)  |  gw_get_admin (Admin)  |  gw_update (Admin)  |  gw_delete + gw_restore (Admin)  |  gw_import (Admin)  |  gw_reset (Admin)",
            ha="center", va="center", fontsize=7.1, color="#5D4E6D", style="italic")

    plt.tight_layout(pad=0.2)
    path = OUT / "workflow_diagram.png"
    fig.savefig(path, dpi=220, facecolor="#FFF8F5")
    plt.close(fig)
    print(f"Generated {path}")


def make_er_schema_diagram():
    fig, ax = plt.subplots(figsize=(9.5, 4.0), dpi=220)
    fig.patch.set_facecolor("#FFF8F5")
    ax.set_facecolor("#FFF8F5")
    ax.set_xlim(0, 9.5)
    ax.set_ylim(0, 4.0)
    ax.axis("off")

    ax.text(4.75, 3.66, "GiveWell Tracker — Database & JSON Data Model",
            ha="center", va="center", fontsize=13, fontweight="bold", color="#3B2F4A")

    # wp_gw_donations table card
    tbl = FancyBboxPatch((0.35, 0.4), 4.0, 2.95, boxstyle="round,pad=0.05,rounding_size=0.14",
                         facecolor="#FFFFFF", edgecolor="#3B2F4A", linewidth=1.3)
    ax.add_patch(tbl)
    hdr = FancyBboxPatch((0.35, 2.92), 4.0, 0.43, boxstyle="round,pad=0.02,rounding_size=0.10",
                         facecolor="#CDB4DB", edgecolor="#3B2F4A", linewidth=1.1)
    ax.add_patch(hdr)
    ax.text(2.35, 3.13, "MySQL Table: wp_gw_donations", ha="center", va="center",
            fontsize=9.5, fontweight="bold", color="#3B2F4A")
    cols = [
        "PK  id : BIGINT UNSIGNED (AUTO_INCREMENT)",
        "      donor_name : VARCHAR(120)",
        "      email : VARCHAR(190)  [private]",
        "FK  campaign : VARCHAR(30)  [INDEX]",
        "      location : VARCHAR(120)",
        "      pay_method : VARCHAR(40)",
        "      amount : DECIMAL(12,2)  [base INR]",
        "      frequency : VARCHAR(10)",
        "      gifts : SMALLINT UNSIGNED",
        "      cover_fee : TINYINT(1) UNSIGNED",
        "      currency : VARCHAR(6)  [DEFAULT INR]",
        "      donated_on : DATE  [INDEX]",
    ]
    for i, c in enumerate(cols):
        ax.text(0.55, 2.71 - i * 0.195, c, ha="left", va="center", fontsize=7.6, color="#3B2F4A", family="monospace")

    # campaigns.json card
    js = FancyBboxPatch((5.2, 0.95), 3.95, 2.4, boxstyle="round,pad=0.05,rounding_size=0.14",
                        facecolor="#FFFFFF", edgecolor="#3B2F4A", linewidth=1.3)
    ax.add_patch(js)
    jhdr = FancyBboxPatch((5.2, 2.92), 3.95, 0.43, boxstyle="round,pad=0.02,rounding_size=0.10",
                          facecolor="#BDE0FE", edgecolor="#3B2F4A", linewidth=1.1)
    ax.add_patch(jhdr)
    ax.text(7.175, 3.13, "JSON Config: data/campaigns.json", ha="center", va="center",
            fontsize=9.5, fontweight="bold", color="#3B2F4A")
    jbody = [
        "fee : 0.025  (2.5% processing fee)",
        "taxRate : 0.15  (15% illustrative 80G)",
        "defaultCurrency : 'INR'",
        "currencies : { INR, USD, EUR, GBP }",
        "  └ rate, symbol, locale, decimals",
        "campaigns[] : 8 active causes",
        "  └ id (PK), name, goal, rate,",
        "     unit, color, desc",
        "locations[] : 12 preset cities",
    ]
    for i, line in enumerate(jbody):
        ax.text(5.4, 2.66 - i * 0.195, line, ha="left", va="center", fontsize=7.6, color="#3B2F4A", family="monospace")

    # Relationship line
    ax.add_patch(FancyArrowPatch((4.40, 2.13), (5.15, 2.13), arrowstyle="-|>,head_length=6,head_width=4",
                                 color="#3B2F4A", linewidth=1.5, linestyle="--"))
    ax.text(4.775, 2.34, "campaign\n= id", ha="center", va="center", fontsize=7.0, color="#5D4E6D", fontweight="bold")

    # Seed JSON note
    seed = FancyBboxPatch((5.2, 0.4), 3.95, 0.38, boxstyle="round,pad=0.03,rounding_size=0.09",
                          facecolor="#CDEAC0", edgecolor="#3B2F4A", linewidth=1.0)
    ax.add_patch(seed)
    ax.text(7.175, 0.59, "Seeded from data/sample-donations.json (12 rows)", ha="center", va="center",
            fontsize=7.6, fontweight="bold", color="#3B2F4A")

    plt.tight_layout(pad=0.2)
    path = OUT / "schema_diagram.png"
    fig.savefig(path, dpi=220, facecolor="#FFF8F5")
    plt.close(fig)
    print(f"Generated {path}")


def make_emblem():
    fig, ax = plt.subplots(figsize=(2.4, 2.4), dpi=220)
    fig.patch.set_facecolor("white")
    ax.set_facecolor("white")
    ax.set_xlim(-1.2, 1.2)
    ax.set_ylim(-1.2, 1.2)
    ax.axis("off")

    ax.add_patch(Circle((0, 0), 1.02, facecolor="#F4EEFA", edgecolor="#3B2F4A", linewidth=2.2))
    ax.add_patch(Circle((0, 0), 0.88, facecolor="#FFFFFF", edgecolor="#CDB4DB", linewidth=2.0))
    ax.add_patch(Circle((0, 0), 0.62, facecolor="#FFF8F5", edgecolor="#FFAFCC", linewidth=1.5))
    ax.text(0, 0.08, "GW", ha="center", va="center", fontsize=24, fontweight="bold", color="#3B2F4A", family="serif")
    ax.text(0, -0.32, "PROJECT", ha="center", va="center", fontsize=7.5, fontweight="bold", color="#5D4E6D")
    ax.text(0, 0.75, "[COLLEGE EMBLEM]", ha="center", va="center", fontsize=5.8, color="#5D4E6D", fontweight="bold")
    ax.text(0, -0.75, "WEB TECHNOLOGIES", ha="center", va="center", fontsize=5.6, color="#5D4E6D", fontweight="bold")

    path = OUT / "project_emblem.png"
    fig.savefig(path, dpi=220, facecolor="white", bbox_inches="tight", pad_inches=0.04)
    plt.close(fig)
    print(f"Generated {path}")


if __name__ == "__main__":
    make_workflow_diagram()
    make_er_schema_diagram()
    make_emblem()
