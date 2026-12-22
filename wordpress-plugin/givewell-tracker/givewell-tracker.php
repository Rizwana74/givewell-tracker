<?php
/**
 * Plugin Name: GiveWell Tracker - Donation Calculator and Contribution Tracker
 * Description: Dynamic donation calculator and contribution tracker. Stores every donation in a custom MySQL table (wp_gw_donations) and serves JSON data to jQuery via admin-ajax.php.
 * Version: 1.1.0
 * Author: Student Project
 * License: MIT
 * Text Domain: givewell-tracker
 */

if (!defined('ABSPATH')) {
    exit;
}

define('GW_VER', '1.1.1');
define('GW_DB_VER', '1.1');
define('GW_DIR', plugin_dir_path(__FILE__));
define('GW_URL', plugin_dir_url(__FILE__));

class GiveWell_Tracker {

    /**
     * Return full prefixed database table name.
     */
    public static function table() {
        global $wpdb;
        return $wpdb->prefix . 'gw_donations';
    }

    /**
     * // [JSON] Safely load and decode a JSON configuration/data file.
     */
    private static function json($file) {
        $path = GW_DIR . 'data/' . $file;
        if (!file_exists($path)) {
            return [];
        }
        $raw = file_get_contents($path);
        $data = json_decode($raw, true);
        return is_array($data) ? $data : [];
    }

    /**
     * Format a donation database row for public JSON output (never includes email).
     */
    private static function format_public_row($r) {
        return [
            'id'        => (int) $r['id'],
            'ref'       => sprintf('GW-%04d', (int) $r['id']),
            'name'      => (string) $r['donor_name'],
            'camp'      => (string) $r['campaign'],
            'loc'       => (string) $r['location'],
            'pay'       => (string) $r['pay_method'],
            'amt'       => (float) $r['amount'],
            'freq'      => (string) $r['frequency'],
            'n'         => (int) $r['gifts'],
            'cover_fee' => isset($r['cover_fee']) ? (int) $r['cover_fee'] : 0,
            'currency'  => !empty($r['currency']) ? (string) $r['currency'] : 'INR',
            'date'      => (string) $r['donated_on'],
        ];
    }

    /**
     * Validate a Y-m-d date string strictly.
     */
    private static function valid_date($date) {
        if (!is_string($date) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
            return false;
        }
        $dt = DateTime::createFromFormat('Y-m-d', $date);
        return $dt && $dt->format('Y-m-d') === $date;
    }

    /**
     * Strict whitelist check for payment methods.
     */
    private static function allowed_pay_methods() {
        return ['UPI', 'Debit / credit card', 'Net banking', 'Bank transfer'];
    }

    /**
     * Validate and sanitize incoming donation payload. Returns array or WP_Error.
     */
    private static function validate_payload($src, $is_edit = false) {
        $cfg = self::json('campaigns.json');
        $ids = wp_list_pluck($cfg['campaigns'] ?? [], 'id');
        $currencies = array_keys($cfg['currencies'] ?? ['INR' => []]);

        $camp = sanitize_key($src['camp'] ?? '');
        $freq = sanitize_key($src['freq'] ?? '');
        $name = trim(sanitize_text_field(wp_unslash($src['name'] ?? '')));
        $email = trim(sanitize_email(wp_unslash($src['email'] ?? '')));
        $loc = trim(sanitize_text_field(wp_unslash($src['loc'] ?? '')));
        $pay = trim(sanitize_text_field(wp_unslash($src['pay'] ?? 'UPI')));
        $currency = strtoupper(sanitize_text_field(wp_unslash($src['currency'] ?? 'INR')));
        $cover_fee = !empty($src['cover_fee']) ? 1 : 0;
        $raw_amt = $src['amt'] ?? '';
        $amt = is_numeric($raw_amt) ? round((float) $raw_amt, 2) : -1;
        $raw_n = $src['n'] ?? 1;
        $n = is_numeric($raw_n) ? (int) $raw_n : 0;

        if (!in_array($camp, $ids, true)) {
            return new WP_Error('invalid_camp', 'Please choose a valid campaign.');
        }
        if (!in_array($freq, ['once', 'monthly', 'yearly'], true)) {
            return new WP_Error('invalid_freq', 'Please choose a valid frequency.');
        }
        if (!in_array($currency, $currencies, true)) {
            $currency = 'INR';
        }
        if (!in_array($pay, self::allowed_pay_methods(), true)) {
            $pay = 'UPI';
        }
        if ($amt < 1 || $amt > 1000000) {
            return new WP_Error('invalid_amt', 'Amount must be between ₹1 and ₹10,00,000.');
        }
        if ($freq === 'once') {
            $n = 1;
        } elseif ($n < 1 || $n > 60) {
            return new WP_Error('invalid_n', 'Number of gifts must be between 1 and 60.');
        }
        $name_len = function_exists('mb_strlen') ? mb_strlen($name) : strlen($name);
        if ($name_len < 2 || $name_len > 120) {
            return new WP_Error('invalid_name', 'Enter a donor name between 2 and 120 characters.');
        }
        if (!$is_edit && !is_email($email)) {
            return new WP_Error('invalid_email', 'Enter a valid email address.');
        }
        if ($is_edit && $email !== '' && !is_email($email)) {
            return new WP_Error('invalid_email', 'Enter a valid email address.');
        }
        $loc_len = function_exists('mb_strlen') ? mb_strlen($loc) : strlen($loc);
        if ($loc_len < 2 || $loc_len > 120) {
            return new WP_Error('invalid_loc', 'Please provide a valid location.');
        }

        $date = trim(sanitize_text_field(wp_unslash($src['date'] ?? '')));
        if ($date === '' || !self::valid_date($date)) {
            $date = current_time('Y-m-d');
        }

        return [
            'donor_name' => $name,
            'email'      => $email,
            'campaign'   => $camp,
            'location'   => $loc,
            'pay_method' => $pay,
            'amount'     => $amt,
            'frequency'  => $freq,
            'gifts'      => $n,
            'cover_fee'  => $cover_fee,
            'currency'   => $currency,
            'donated_on' => $date,
        ];
    }

    /**
     * Create or upgrade the wp_gw_donations table using dbDelta.
     */
    public static function create_table() {
        global $wpdb;
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        $t = self::table();
        $charset = $wpdb->get_charset_collate();
        $sql = "CREATE TABLE {$t} (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            donor_name VARCHAR(120) NOT NULL,
            email VARCHAR(190) NOT NULL DEFAULT '',
            campaign VARCHAR(30) NOT NULL,
            location VARCHAR(120) NOT NULL,
            pay_method VARCHAR(40) NOT NULL DEFAULT '',
            amount DECIMAL(12,2) NOT NULL,
            frequency VARCHAR(10) NOT NULL,
            gifts SMALLINT UNSIGNED NOT NULL DEFAULT 1,
            cover_fee TINYINT(1) UNSIGNED NOT NULL DEFAULT 0,
            currency VARCHAR(6) NOT NULL DEFAULT 'INR',
            donated_on DATE NOT NULL,
            PRIMARY KEY  (id),
            KEY campaign (campaign),
            KEY donated_on (donated_on)
        ) {$charset};";
        dbDelta($sql);
        update_option('gw_db_version', GW_DB_VER);
    }

    /* ---------- Activation: create table, seed data, create page ---------- */
    public static function activate() {
        global $wpdb;
        self::create_table();
        $t = self::table();
        if (!(int) $wpdb->get_var("SELECT COUNT(*) FROM {$t}")) {
            self::seed();
        }
        $existing_id = (int) get_option('gw_page_id');
        $page_exists = $existing_id && get_post_status($existing_id) && get_post_status($existing_id) !== 'trash';
        if (!$page_exists) {
            $id = wp_insert_post([
                'post_title'   => 'GiveWell Tracker',
                'post_name'    => 'givewell-tracker',
                'post_content' => '[givewell_app]',
                'post_status'  => 'publish',
                'post_type'    => 'page',
            ]);
            if ($id && !is_wp_error($id)) {
                update_option('gw_page_id', $id);
                update_option('show_on_front', 'page');
                update_option('page_on_front', $id);
            }
        }
    }

    /**
     * Ensure schema upgrades run seamlessly if plugin files are updated in place.
     */
    public static function maybe_upgrade() {
        if (get_option('gw_db_version') !== GW_DB_VER) {
            self::create_table();
        }
    }

    /**
     * Seed the table from data/sample-donations.json.
     */
    private static function seed() {
        global $wpdb;
        $t = self::table();
        foreach (self::json('sample-donations.json') as $r) {
            $wpdb->insert(
                $t,
                [
                    'donor_name' => sanitize_text_field($r['name'] ?? 'Anonymous'),
                    'email'      => sanitize_email($r['email'] ?? ''),
                    'campaign'   => sanitize_key($r['camp'] ?? 'edu'),
                    'location'   => sanitize_text_field($r['loc'] ?? 'Madurai'),
                    'pay_method' => sanitize_text_field($r['pay'] ?? 'UPI'),
                    'amount'     => (float) ($r['amt'] ?? 0),
                    'frequency'  => sanitize_key($r['freq'] ?? 'once'),
                    'gifts'      => max(1, (int) ($r['n'] ?? 1)),
                    'cover_fee'  => !empty($r['cover_fee']) ? 1 : 0,
                    'currency'   => strtoupper(sanitize_text_field($r['currency'] ?? 'INR')),
                    'donated_on' => self::valid_date($r['date'] ?? '') ? $r['date'] : current_time('Y-m-d'),
                ],
                ['%s', '%s', '%s', '%s', '%s', '%f', '%s', '%d', '%d', '%s', '%s']
            );
        }
    }

    /* ---------- // [AJAX] JSON endpoints via admin-ajax.php ---------- */

    /**
     * Public GET: return campaigns config and public donation records (no emails).
     */
    public static function ajax_data() {
        global $wpdb;
        $t = self::table();
        $rows = $wpdb->get_results(
            "SELECT id, donor_name, campaign, location, pay_method, amount, frequency, gifts, cover_fee, currency, donated_on
             FROM {$t}
             ORDER BY donated_on DESC, id DESC",
            ARRAY_A
        );
        $out = [];
        if (is_array($rows)) {
            foreach ($rows as $r) {
                $out[] = self::format_public_row($r);
            }
        }
        // [JSON] Return structured JSON response
        wp_send_json([
            'cfg'         => self::json('campaigns.json'),
            'donations'   => $out,
            'is_admin'    => current_user_can('manage_options'),
            'total_count' => count($out),
        ]);
    }

    /**
     * Public POST: validate and insert a new donation record; returns receipt details.
     */
    public static function ajax_add() {
        check_ajax_referer('gw', 'nonce');
        global $wpdb;

        $data = self::validate_payload($_POST, false);
        if (is_wp_error($data)) {
            wp_send_json_error($data->get_error_message(), 400);
        }

        $ok = $wpdb->insert(
            self::table(),
            $data,
            ['%s', '%s', '%s', '%s', '%s', '%f', '%s', '%d', '%d', '%s', '%s']
        );

        if (!$ok) {
            wp_send_json_error('Database error while saving donation.', 500);
        }

        $id = (int) $wpdb->insert_id;
        $data['id'] = $id;
        wp_send_json_success([
            'id'     => $id,
            'ref'    => sprintf('GW-%04d', $id),
            'record' => self::format_public_row($data),
        ]);
    }

    /**
     * Admin-only GET/POST: fetch full row including email for the Edit modal.
     */
    public static function ajax_get_admin() {
        check_ajax_referer('gw', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error('Administrators only.', 403);
        }
        global $wpdb;
        $id = isset($_REQUEST['id']) ? (int) $_REQUEST['id'] : 0;
        if ($id <= 0) {
            wp_send_json_error('Invalid donation ID.', 400);
        }
        $t = self::table();
        $row = $wpdb->get_row($wpdb->prepare("SELECT * FROM {$t} WHERE id = %d", $id), ARRAY_A);
        if (!$row) {
            wp_send_json_error('Record not found.', 404);
        }
        wp_send_json_success([
            'id'        => (int) $row['id'],
            'ref'       => sprintf('GW-%04d', (int) $row['id']),
            'name'      => (string) $row['donor_name'],
            'email'     => (string) $row['email'],
            'camp'      => (string) $row['campaign'],
            'loc'       => (string) $row['location'],
            'pay'       => (string) $row['pay_method'],
            'amt'       => (float) $row['amount'],
            'freq'      => (string) $row['frequency'],
            'n'         => (int) $row['gifts'],
            'cover_fee' => (int) $row['cover_fee'],
            'currency'  => (string) $row['currency'],
            'date'      => (string) $row['donated_on'],
        ]);
    }

    /**
     * Admin-only POST: update an existing donation record.
     */
    public static function ajax_update() {
        check_ajax_referer('gw', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error('Administrators only.', 403);
        }
        global $wpdb;
        $id = isset($_POST['id']) ? (int) $_POST['id'] : 0;
        if ($id <= 0) {
            wp_send_json_error('Invalid donation ID.', 400);
        }
        $t = self::table();
        $existing = $wpdb->get_row($wpdb->prepare("SELECT * FROM {$t} WHERE id = %d", $id), ARRAY_A);
        if (!$existing) {
            wp_send_json_error('Record not found.', 404);
        }

        $data = self::validate_payload($_POST, true);
        if (is_wp_error($data)) {
            wp_send_json_error($data->get_error_message(), 400);
        }
        // Keep existing email if admin left it unchanged/blank
        if ($data['email'] === '') {
            $data['email'] = (string) $existing['email'];
        }

        $updated = $wpdb->update(
            $t,
            $data,
            ['id' => $id],
            ['%s', '%s', '%s', '%s', '%s', '%f', '%s', '%d', '%d', '%s', '%s'],
            ['%d']
        );

        if ($updated === false) {
            wp_send_json_error('Database error while updating record.', 500);
        }

        $data['id'] = $id;
        wp_send_json_success([
            'id'     => $id,
            'ref'    => sprintf('GW-%04d', $id),
            'record' => self::format_public_row($data),
        ]);
    }

    /**
     * Admin-only POST: delete a record and store a 5-minute undo snapshot in a transient.
     */
    public static function ajax_delete() {
        check_ajax_referer('gw', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error('Administrators only.', 403);
        }
        global $wpdb;
        $id = isset($_POST['id']) ? (int) $_POST['id'] : 0;
        if ($id <= 0) {
            wp_send_json_error('Invalid donation ID.', 400);
        }
        $t = self::table();
        $row = $wpdb->get_row($wpdb->prepare("SELECT * FROM {$t} WHERE id = %d", $id), ARRAY_A);
        if (!$row) {
            wp_send_json_error('Record not found.', 404);
        }

        $deleted = $wpdb->delete($t, ['id' => $id], ['%d']);
        if (!$deleted) {
            wp_send_json_error('Could not delete record.', 500);
        }

        $token = wp_generate_password(20, false);
        set_transient('gw_undo_' . get_current_user_id() . '_' . $token, $row, 300);

        wp_send_json_success([
            'id'         => $id,
            'undo_token' => $token,
            'name'       => (string) $row['donor_name'],
        ]);
    }

    /**
     * Admin-only POST: restore a deleted record using its server-side undo token.
     */
    public static function ajax_restore() {
        check_ajax_referer('gw', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error('Administrators only.', 403);
        }
        global $wpdb;
        $token = sanitize_text_field(wp_unslash($_POST['undo_token'] ?? ''));
        if ($token === '') {
            wp_send_json_error('Missing undo token.', 400);
        }
        $key = 'gw_undo_' . get_current_user_id() . '_' . $token;
        $row = get_transient($key);
        if (!is_array($row)) {
            wp_send_json_error('Undo window has expired.', 410);
        }
        delete_transient($key);

        $t = self::table();
        $exists = (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM {$t} WHERE id = %d", (int) $row['id']));
        $insert_data = [
            'donor_name' => (string) $row['donor_name'],
            'email'      => (string) $row['email'],
            'campaign'   => (string) $row['campaign'],
            'location'   => (string) $row['location'],
            'pay_method' => (string) $row['pay_method'],
            'amount'     => (float) $row['amount'],
            'frequency'  => (string) $row['frequency'],
            'gifts'      => (int) $row['gifts'],
            'cover_fee'  => (int) ($row['cover_fee'] ?? 0),
            'currency'   => (string) ($row['currency'] ?? 'INR'),
            'donated_on' => (string) $row['donated_on'],
        ];
        $formats = ['%s', '%s', '%s', '%s', '%s', '%f', '%s', '%d', '%d', '%s', '%s'];

        if (!$exists) {
            $insert_data = array_merge(['id' => (int) $row['id']], $insert_data);
            $formats = array_merge(['%d'], $formats);
        }

        $ok = $wpdb->insert($t, $insert_data, $formats);
        if (!$ok) {
            wp_send_json_error('Could not restore record.', 500);
        }
        $restored_id = $exists ? (int) $wpdb->insert_id : (int) $row['id'];
        wp_send_json_success(['id' => $restored_id]);
    }

    /**
     * Admin-only POST: import an array of JSON donation objects.
     */
    public static function ajax_import() {
        check_ajax_referer('gw', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error('Administrators only.', 403);
        }
        global $wpdb;
        $raw = isset($_POST['records']) ? wp_unslash($_POST['records']) : '';
        $items = json_decode($raw, true);
        if (!is_array($items) || empty($items)) {
            wp_send_json_error('Please provide a non-empty JSON array of donations.', 400);
        }
        if (count($items) > 200) {
            wp_send_json_error('Maximum 200 records per import.', 400);
        }

        $t = self::table();
        $imported = 0;
        $skipped = 0;
        $errors = [];

        foreach ($items as $idx => $item) {
            if (!is_array($item)) {
                $skipped++;
                continue;
            }
            $data = self::validate_payload($item, true);
            if (is_wp_error($data)) {
                $skipped++;
                if (count($errors) < 5) {
                    $errors[] = 'Row ' . ($idx + 1) . ': ' . $data->get_error_message();
                }
                continue;
            }
            $ok = $wpdb->insert(
                $t,
                $data,
                ['%s', '%s', '%s', '%s', '%s', '%f', '%s', '%d', '%d', '%s', '%s']
            );
            if ($ok) {
                $imported++;
            } else {
                $skipped++;
            }
        }

        wp_send_json_success([
            'imported' => $imported,
            'skipped'  => $skipped,
            'errors'   => $errors,
        ]);
    }

    /**
     * Admin-only POST: truncate table and reload sample donations.
     */
    public static function ajax_reset() {
        check_ajax_referer('gw', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error('Administrators only.', 403);
        }
        global $wpdb;
        $t = self::table();
        $wpdb->query("TRUNCATE TABLE {$t}");
        self::seed();
        wp_send_json_success(['restored' => count(self::json('sample-donations.json'))]);
    }

    /* ---------- Front end: serve the app on pages with [givewell_app] ---------- */
    public static function template($tpl) {
        $p = get_post();
        if ($p && is_page() && has_shortcode($p->post_content, 'givewell_app')) {
            return GW_DIR . 'templates/app.php';
        }
        return $tpl;
    }

    /* ---------- wp-admin: view & manage stored donations ---------- */
    public static function admin_menu() {
        add_menu_page(
            'GiveWell Donations',
            'GiveWell',
            'manage_options',
            'givewell',
            [__CLASS__, 'admin_page'],
            'dashicons-heart',
            26
        );
    }

    public static function admin_page() {
        if (!current_user_can('manage_options')) {
            return;
        }
        global $wpdb;
        $t = self::table();

        // Handle admin delete action with nonce check
        $notice = '';
        if (isset($_POST['gw_admin_delete'], $_POST['gw_id'], $_POST['_wpnonce'])) {
            if (wp_verify_nonce(sanitize_text_field(wp_unslash($_POST['_wpnonce'])), 'gw_admin_del_' . (int) $_POST['gw_id'])) {
                $wpdb->delete($t, ['id' => (int) $_POST['gw_id']], ['%d']);
                $notice = 'Donation #' . (int) $_POST['gw_id'] . ' deleted.';
            }
        }

        $cfg = self::json('campaigns.json');
        $camp_names = [];
        foreach ($cfg['campaigns'] ?? [] as $c) {
            $camp_names[$c['id']] = $c['name'];
        }

        $rows = $wpdb->get_results("SELECT * FROM {$t} ORDER BY donated_on DESC, id DESC", ARRAY_A);
        $total_raised = 0.0;
        foreach ($rows as $r) {
            $mult = ($r['frequency'] === 'once') ? 1 : (int) $r['gifts'];
            $total_raised += (float) $r['amount'] * $mult;
        }

        $app_url = get_option('gw_page_id') ? get_permalink((int) get_option('gw_page_id')) : home_url('/');

        echo '<div class="wrap">';
        echo '<h1>GiveWell Donations (' . (int) count($rows) . ')</h1>';
        if ($notice !== '') {
            echo '<div class="notice notice-success is-dismissible"><p>' . esc_html($notice) . '</p></div>';
        }
        echo '<p style="font-size:14px;">Total committed volume (base INR): <strong>₹' . esc_html(number_format($total_raised, 2)) . '</strong>';
        echo ' &nbsp;|&nbsp; <a href="' . esc_url($app_url . '#tracker') . '">Open Front-End Tracker</a>';
        echo ' &nbsp;|&nbsp; <a href="' . esc_url($app_url . '#tests') . '">Run In-Browser Tests</a></p>';

        echo '<table class="widefat striped" style="margin-top:12px;">';
        echo '<thead><tr><th>Ref / ID</th><th>Date</th><th>Donor</th><th>Email (Admin Only)</th><th>Campaign</th><th>Location</th><th>Payment</th><th>Fee Covered</th><th>Currency</th><th>Amount / Gift</th><th>Plan</th><th>Total (INR)</th><th>Action</th></tr></thead><tbody>';

        if (empty($rows)) {
            echo '<tr><td colspan="13">No donations recorded yet.</td></tr>';
        } else {
            foreach ($rows as $r) {
                $id = (int) $r['id'];
                $mult = ($r['frequency'] === 'once') ? 1 : (int) $r['gifts'];
                $tot = (float) $r['amount'] * $mult;
                $camp_label = $camp_names[$r['campaign']] ?? $r['campaign'];
                $del_nonce = wp_create_nonce('gw_admin_del_' . $id);
                echo '<tr>';
                echo '<td><strong>' . esc_html(sprintf('GW-%04d', $id)) . '</strong></td>';
                echo '<td>' . esc_html($r['donated_on']) . '</td>';
                echo '<td>' . esc_html($r['donor_name']) . '</td>';
                echo '<td>' . esc_html($r['email'] ?: '—') . '</td>';
                echo '<td>' . esc_html($camp_label) . '</td>';
                echo '<td>' . esc_html($r['location']) . '</td>';
                echo '<td>' . esc_html($r['pay_method']) . '</td>';
                echo '<td>' . (!empty($r['cover_fee']) ? 'Yes' : 'No') . '</td>';
                echo '<td>' . esc_html($r['currency'] ?? 'INR') . '</td>';
                echo '<td>₹' . esc_html(number_format((float) $r['amount'], 2)) . '</td>';
                echo '<td>' . esc_html($r['frequency']) . ($r['frequency'] === 'once' ? '' : ' × ' . (int) $r['gifts']) . '</td>';
                echo '<td><strong>₹' . esc_html(number_format($tot, 2)) . '</strong></td>';
                echo '<td><form method="post" style="display:inline;" onsubmit="return confirm(\'Delete ' . esc_js(sprintf('GW-%04d', $id)) . '?\');">';
                echo '<input type="hidden" name="gw_id" value="' . esc_attr($id) . '">';
                echo '<input type="hidden" name="_wpnonce" value="' . esc_attr($del_nonce) . '">';
                echo '<button type="submit" name="gw_admin_delete" class="button button-small">Delete</button>';
                echo '</form></td>';
                echo '</tr>';
            }
        }
        echo '</tbody></table></div>';
    }
}

register_activation_hook(__FILE__, ['GiveWell_Tracker', 'activate']);
add_action('plugins_loaded', ['GiveWell_Tracker', 'maybe_upgrade']);
add_shortcode('givewell_app', '__return_empty_string');
add_filter('template_include', ['GiveWell_Tracker', 'template']);
add_action('admin_menu', ['GiveWell_Tracker', 'admin_menu']);

// Public + logged-in AJAX endpoints
foreach (['data', 'add'] as $a) {
    add_action("wp_ajax_gw_{$a}", ['GiveWell_Tracker', "ajax_{$a}"]);
    add_action("wp_ajax_nopriv_gw_{$a}", ['GiveWell_Tracker', "ajax_{$a}"]);
}

// Administrator-only AJAX endpoints (never registered for nopriv)
foreach (['get_admin', 'update', 'delete', 'restore', 'import', 'reset'] as $a) {
    add_action("wp_ajax_gw_{$a}", ['GiveWell_Tracker', "ajax_{$a}"]);
}
