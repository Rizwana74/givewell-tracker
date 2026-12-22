<?php
/**
 * Uninstall handler for GiveWell Tracker.
 * Drops the custom donations table and deletes plugin options.
 */
if (!defined('WP_UNINSTALL_PLUGIN')) {
    exit;
}

global $wpdb;
$table = $wpdb->prefix . 'gw_donations';
$wpdb->query("DROP TABLE IF EXISTS {$table}");

delete_option('gw_page_id');
delete_option('gw_db_version');
