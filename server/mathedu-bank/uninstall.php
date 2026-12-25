<?php
// © math.epi
// 在後台「刪除」外掛時執行：題庫、帳號、紀錄和設定全部刪掉，網站不留題目。只「停用」不會執行，資料都還在。
if (!defined('WP_UNINSTALL_PLUGIN')) exit;
global $wpdb;
foreach (['books', 'items', 'users', 'devices', 'sessions', 'log'] as $t) $wpdb->query("DROP TABLE IF EXISTS {$wpdb->prefix}mbank_$t");
foreach (['open', 'ver', 'notice', 'dummy', 'reply', 'from'] as $o) delete_option("mbank_$o");
@unlink(WP_CONTENT_DIR . '/mathedu-bank-key.php');
