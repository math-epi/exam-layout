<?php
/**
 * Plugin Name: 學數圈 線上題庫（mathedu-bank）
 * Description: 考卷排版工作台的線上題庫：老師登入後，題目由這個網站一頁一頁送出，沒有整冊下載。啟用後預設「不開放」，只有試用帳號能登入。
 * Version: 0.4.3
 * Requires PHP: 8.0
 * Author: math.epi
 */
// © math.epi
// 題庫存在網站的資料庫（{prefix}mbank_*），沒有對外的檔案網址。題目、詳解、目錄都加密，鑰匙在 wp-content/mathedu-bank-key.php，不在資料庫裡。
// 老師端：POST /wp-json/mathedu-bank/v1/call，內容是 JSON 文字 {op,…}；用 text/plain 送，不會觸發跨網域的預先詢問。登入後帶 token，不用 cookie。
// 管理端：POST /wp-json/mathedu-bank/v1/admin，只有網站管理員能用（後台「線上題庫」頁）。
if (!defined('ABSPATH')) exit;

const MBANK_VER = '0.4.3';
const MBANK_ORIGINS = ['https://math-epi.github.io']; // 可以從瀏覽器讀取的網站；開發時用常數 MBANK_DEV_ORIGIN 加一個
const MBANK_LIMIT = 5, MBANK_DAYS = 30;  // 一個帳號在 MBANK_DAYS 天內用到超過 MBANK_LIMIT 台裝置就自動暫停；每個帳號可以另設
const MBANK_ALERT = 1500;                // 一個帳號一天看超過這麼多題就寄信提醒（只提醒，不限制）
const MBANK_KEEP_LOG = 90;               // 使用紀錄保留天數
const MBANK_GET = 50;                    // 一次最多送幾題
const MBANK_NOTICE = '題庫版權屬各出版社，僅供本校數學科教學使用，請勿轉傳。'; // 老師輸入密碼時看到的提醒，可在後台修改
const MBANK_STAY = 400;                  // 勾「記住」的登入保留天數，每次使用都重新算，所以實際上到帳號到期、停用或換密碼為止
const MBANK_FORGOT = 1800, MBANK_INVITE = 7 * 86400; // 設密碼的連結有效秒數：老師自己按「忘記密碼」、管理者寄出
const MBANK_MIN = 10, MBANK_TRY = 10, MBANK_WAIT = 900; // 自設密碼最少幾個字；同一個 email 輸錯幾次就鎖住、鎖幾秒
const MBANK_WHY = ['none' => '密碼錯誤', 'off' => '已停用', 'many' => '裝置太多，自動暫停', 'expired' => '過期', 'closed' => '尚未開放', 'slow' => '嘗試太多次', 'reset' => '用信裡的連結設定密碼'];

function mbank_t($name) { global $wpdb; return $wpdb->prefix . 'mbank_' . $name; }
function mbank_today() { return (new DateTime('now', new DateTimeZone('Asia/Taipei')))->format('Y-m-d'); }
function mbank_err($why) { return ['ok' => false, 'why' => $why]; }

/* ── 加密 ── */
define('MBANK_KEY_FILE', WP_CONTENT_DIR . '/mathedu-bank-key.php');
/** 由鑰匙檔算出不同用途的鑰匙：data 題庫內容、pass 密碼比對。 */
function mbank_key($use) {
    static $k = null;
    $k ??= is_file(MBANK_KEY_FILE) ? include MBANK_KEY_FILE : '';
    if (!is_string($k) || !preg_match('/^[0-9a-f]{64}$/', $k)) throw new Exception('key file missing');
    return hash_hmac('sha256', $use, hex2bin($k), true);
}
/** 壓縮後用 AES-256-GCM 加密。$for 是這份資料的身分（哪一冊、哪一題），搬到別的位置就解不開。 */
function mbank_seal($text, $for) {
    $iv = random_bytes(12); $tag = '';
    $x = openssl_encrypt(gzdeflate($text), 'aes-256-gcm', mbank_key('data'), OPENSSL_RAW_DATA, $iv, $tag, $for);
    if ($x === false) throw new Exception('encrypt failed');
    return base64_encode($iv . $tag . $x);
}
function mbank_open($sealed, $for) {
    $b = base64_decode((string) $sealed, true);
    $x = $b === false || strlen($b) < 29 ? false : openssl_decrypt(substr($b, 28), 'aes-256-gcm', mbank_key('data'), OPENSSL_RAW_DATA, substr($b, 0, 12), substr($b, 12, 16), $for);
    if ($x === false) throw new Exception("decrypt failed: $for");
    return gzinflate($x);
}

register_activation_hook(__FILE__, 'mbank_install');
function mbank_install() {
    global $wpdb;
    if (!is_file(MBANK_KEY_FILE) && !@file_put_contents(MBANK_KEY_FILE, "<?php\n// 線上題庫的鑰匙。刪掉或改掉，網站上的題庫就打不開，老師的密碼也會全部失效。\nreturn '" . bin2hex(random_bytes(32)) . "';\n")) wp_die('線上題庫：無法在 wp-content 寫入鑰匙檔，沒有啟用。');
    $c = $wpdb->get_charset_collate(); $T = 'mbank_t';
    foreach ([
        "CREATE TABLE IF NOT EXISTS {$T('books')} (id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, name VARCHAR(190) NOT NULL, title VARCHAR(190) NOT NULL, count INT NOT NULL DEFAULT 0, off TINYINT NOT NULL DEFAULT 0, ready TINYINT NOT NULL DEFAULT 0, updated DATETIME NOT NULL, idx LONGTEXT NULL, words LONGTEXT NULL, PRIMARY KEY (id), KEY name (name)) $c",
        "CREATE TABLE IF NOT EXISTS {$T('items')} (id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, book_id BIGINT UNSIGNED NOT NULL, qhash CHAR(32) NOT NULL, data LONGTEXT NOT NULL, PRIMARY KEY (id), UNIQUE KEY book_q (book_id, qhash)) $c",
        "CREATE TABLE IF NOT EXISTS {$T('users')} (id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, name VARCHAR(100) NOT NULL, email VARCHAR(190) NOT NULL DEFAULT '', pass CHAR(64) NOT NULL, own VARCHAR(255) NOT NULL DEFAULT '', expires VARCHAR(10) NOT NULL DEFAULT '', off TINYINT NOT NULL DEFAULT 0, why VARCHAR(20) NOT NULL DEFAULT '', tester TINYINT NOT NULL DEFAULT 0, dev_limit INT NOT NULL DEFAULT 0, books LONGTEXT NULL, created DATETIME NOT NULL, PRIMARY KEY (id), UNIQUE KEY pass (pass)) $c",
        "CREATE TABLE IF NOT EXISTS {$T('devices')} (id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, user_id BIGINT UNSIGNED NOT NULL, dev VARCHAR(12) NOT NULL, ua VARCHAR(60) NOT NULL, first_used DATETIME NOT NULL, last_used DATETIME NOT NULL, PRIMARY KEY (id), UNIQUE KEY user_dev (user_id, dev)) $c",
        "CREATE TABLE IF NOT EXISTS {$T('sessions')} (token CHAR(64) NOT NULL, user_id BIGINT UNSIGNED NOT NULL, dev VARCHAR(12) NOT NULL, until_time DATETIME NOT NULL, PRIMARY KEY (token), KEY user_id (user_id)) $c",
        "CREATE TABLE IF NOT EXISTS {$T('log')} (id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, uniq CHAR(32) NOT NULL, day VARCHAR(10) NOT NULL, used_at DATETIME NOT NULL, user_id BIGINT UNSIGNED NOT NULL, user_name VARCHAR(100) NOT NULL, book VARCHAR(190) NOT NULL, dev VARCHAR(12) NOT NULL, ua VARCHAR(60) NOT NULL, ip VARCHAR(45) NOT NULL, result VARCHAR(20) NOT NULL, n INT NOT NULL DEFAULT 0, PRIMARY KEY (id), UNIQUE KEY uniq (uniq), KEY user_day (user_id, day)) $c",
    ] as $sql) $wpdb->query($sql);
    mbank_upgrade();
    add_option('mbank_open', 0);
}
/** 更新外掛不會重新執行啟用程式，所以每次載入比對版本，缺的欄位在這裡補上。 */
function mbank_upgrade() {
    global $wpdb;
    if (get_option('mbank_ver') === MBANK_VER) return;
    $U = mbank_t('users');
    if ($wpdb->get_var("SHOW TABLES LIKE '$U'") !== $U) return;
    $has = fn($c) => (bool) $wpdb->get_var("SHOW COLUMNS FROM $U LIKE '$c'");
    if (!$has('email')) $wpdb->query("ALTER TABLE $U ADD email VARCHAR(190) NOT NULL DEFAULT '' AFTER name");
    if (!$has('own')) $wpdb->query("ALTER TABLE $U ADD own VARCHAR(255) NOT NULL DEFAULT '' AFTER pass");
    if ($has('email') && $has('own')) update_option('mbank_ver', MBANK_VER);
}
add_action('init', 'mbank_upgrade', 1);

/* ── 路由 ── */
add_action('rest_api_init', function () {
    register_rest_route('mathedu-bank/v1', '/call', ['methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => fn($r) => mbank_reply('mbank_call', $r)]);
    register_rest_route('mathedu-bank/v1', '/admin', ['methods' => 'POST', 'permission_callback' => fn() => current_user_can('manage_options'), 'callback' => fn($r) => mbank_reply('mbank_admin', $r)]);
});
function mbank_reply($fn, $r) {
    $q = json_decode($r->get_body(), true);
    try { $out = is_array($q) ? $fn($q) : mbank_err('error'); }
    catch (Throwable $e) { error_log('mathedu-bank: ' . $e->getMessage()); $out = mbank_err('error'); }
    $res = new WP_REST_Response($out);
    $res->header('Cache-Control', 'no-store, private');
    $res->header('X-Robots-Tag', 'noindex, nofollow');
    return $res;
}
// WordPress 預設讓任何網站帶著 cookie 讀 REST；這個外掛只讓工作台的網站讀，而且不收 cookie
add_filter('rest_pre_serve_request', function ($served, $result, $request) {
    if (!str_starts_with($request->get_route(), '/mathedu-bank/')) return $served;
    foreach (['Access-Control-Allow-Origin', 'Access-Control-Allow-Credentials'] as $k) header_remove($k);
    $o = get_http_origin(); $ok = defined('MBANK_DEV_ORIGIN') ? [...MBANK_ORIGINS, MBANK_DEV_ORIGIN] : MBANK_ORIGINS;
    if ($request->get_route() === '/mathedu-bank/v1/call' && in_array($o, $ok, true)) header('Access-Control-Allow-Origin: ' . $o);
    header('Vary: Origin', false);
    return $served;
}, 20, 3);

/* ── 老師端 ── */
function mbank_str($v, $n) { return is_string($v) ? mb_substr(trim($v), 0, $n) : ''; }
function mbank_hash($pass) { return hash_hmac('sha256', strtolower(trim($pass)), mbank_key('pass')); }
/** 帳號現在能不能用；可以就回傳 ''。 */
function mbank_state($u) {
    if ($u->off) return $u->why === 'many' ? 'many' : 'off';
    if ($u->expires !== '' && mbank_today() > $u->expires) return 'expired';
    return get_option('mbank_open') || $u->tester ? '' : 'closed';
}
/** 使用紀錄：同一天、同帳號、裝置、位置、題庫、結果合併成一筆，n 累計題數。 */
function mbank_log($u, $book, $dev, $ua, $result, $n = 0) {
    global $wpdb;
    $ip = mbank_ip(); $day = mbank_today(); $id = $u ? (int) $u->id : 0; $now = current_time('mysql', true);
    $wpdb->query($wpdb->prepare('INSERT INTO ' . mbank_t('log') . ' (uniq, day, used_at, user_id, user_name, book, dev, ua, ip, result, n) VALUES (%s,%s,%s,%d,%s,%s,%s,%s,%s,%s,%d) ON DUPLICATE KEY UPDATE n = n + VALUES(n), used_at = VALUES(used_at)',
        md5(implode('|', [$day, $id, $dev, $ip, $book, $result])), $day, $now, $id, $u ? $u->name : '（不明）', $book, $dev, $ua, $ip, $result, $n));
}
function mbank_ip() { $ip = $_SERVER['REMOTE_ADDR'] ?? ''; return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : ''; }
/** 寄件地址。只能改 @ 前面：主機只替網站自己的網域簽章，用別的網域會被當成垃圾信。這個地址不用真的有信箱。 */
function mbank_from() { return get_option('mbank_from', 'service') . '@' . preg_replace('/^www\./', '', wp_parse_url(home_url(), PHP_URL_HOST)); }
/** 老師回信會寄到後台設定的地址。 */
function mbank_post($to, $title, $text) {
    $h = ['From: 學數圈線上題庫 <' . mbank_from() . '>']; $r = get_option('mbank_reply', '');
    if ($r) $h[] = "Reply-To: $r";
    return wp_mail($to, $title, $text . "\n\n學數圈線上題庫\n" . home_url('/') . "\n" . ($r ? '有問題可以直接回信。' : '這封信由網站自動寄出，請不要直接回信。'), $h);
}
function mbank_mail($title, $text) { mbank_post(get_option('admin_email'), $title, $text . "\n\n" . admin_url('admin.php?page=mathedu-bank')); }

function mbank_call($q) {
    $dev = preg_replace('/[^\w-]/', '', mbank_str($q['dev'] ?? '', 12)); $ua = preg_replace('/[^\w .\/-]/', '', mbank_str($q['ua'] ?? '', 60));
    if ($dev === '') return mbank_err('error');
    if (($q['op'] ?? '') === 'notice') return ['ok' => true, 'text' => get_option('mbank_notice', MBANK_NOTICE)]; // 還沒登入就看得到
    if (($q['op'] ?? '') === 'login') return mbank_login($q, $dev, $ua);
    if (($q['op'] ?? '') === 'forgot') return mbank_forgot($q);
    if (($q['op'] ?? '') === 'link') return ($u = mbank_code($q)) ? ['ok' => true, 'name' => $u->name, 'email' => $u->email] : mbank_err('link'); // 只看連結是給誰的，不會用掉
    if (($q['op'] ?? '') === 'reset') return mbank_reset($q, $dev, $ua);
    global $wpdb;
    $u = $wpdb->get_row($wpdb->prepare('SELECT u.*, s.until_time FROM ' . mbank_t('sessions') . ' s JOIN ' . mbank_t('users') . ' u ON u.id = s.user_id WHERE s.token = %s AND s.dev = %s AND s.until_time > %s', hash('sha256', mbank_str($q['token'] ?? '', 100)), $dev, current_time('mysql', true)));
    if (!$u) return mbank_err('login');
    if ($why = mbank_state($u)) return mbank_err($why);
    switch ($q['op'] ?? '') {
        case 'books': // 每次打開題庫都會呼叫：更新裝置的使用時間（長期記住的登入也要算進裝置數），並延長勾了「記住」的登入
            if ($why = mbank_device($u, $dev, $ua)) return mbank_err($why);
            if (strtotime($u->until_time . ' UTC') > time() + 12 * HOUR_IN_SECONDS) $wpdb->update(mbank_t('sessions'), ['until_time' => gmdate('Y-m-d H:i:s', time() + MBANK_STAY * DAY_IN_SECONDS)], ['token' => hash('sha256', $q['token'])]);
            return ['ok' => true, 'name' => $u->name, 'expires' => $u->expires, 'books' => array_map(fn($b) => ['id' => (int) $b->id, 'title' => $b->title, 'count' => (int) $b->count], mbank_books($u))];
        case 'index': return mbank_index($u, (int) ($q['book'] ?? 0));
        case 'search': return mbank_search($u, mbank_str($q['text'] ?? '', 100), $q['books'] ?? null);
        case 'get': return mbank_get($u, $q['items'] ?? null, $dev, $ua);
        case 'logout': $wpdb->delete(mbank_t('sessions'), ['token' => hash('sha256', $q['token'])]); return ['ok' => true];
    }
    return mbank_err('error');
}

/** 密碼有兩種：老師用連結自己設的（own，WordPress 的慢速雜湊），要配 email；系統產生的（pass），夠長又不會重複，只看密碼就知道是誰。
    先把次數加上去再比對，同時送很多次也躲不過；email 有沒有登記、有沒有自設密碼，都比對一次雜湊，花的時間和回答看不出差別。 */
function mbank_login($q, $dev, $ua) {
    global $wpdb;
    $U = mbank_t('users'); $pass = mbank_str($q['pass'] ?? '', 200); $mail = strtolower(mbank_str($q['email'] ?? '', 190));
    $slow = 'mbank_f_' . md5(mbank_ip()); $bad = (int) get_transient($slow); $lock = mbank_lock($mail); $try = $mail === '' ? 0 : (int) get_transient($lock);
    if ($bad >= 20 || $try >= MBANK_TRY) return mbank_err('slow');
    set_transient($slow, $bad + 1, 600); if ($mail !== '') set_transient($lock, $try + 1, MBANK_WAIT);
    $u = $who = null;
    if ($mail !== '') {
        $who = $wpdb->get_row($wpdb->prepare("SELECT * FROM $U WHERE email = %s", $mail));
        if (wp_check_password($pass, $who && $who->own !== '' ? $who->own : mbank_dummy()) && $who && $who->own !== '') $u = $who;
    }
    $u ??= $wpdb->get_row($wpdb->prepare("SELECT * FROM $U WHERE pass = %s", mbank_hash($pass)));
    if (!$u) { mbank_log($who, '', $dev, $ua, 'none'); return mbank_err('none'); }
    if ($bad) set_transient($slow, $bad, 600); else delete_transient($slow);
    if ($mail !== '') delete_transient($lock);
    $why = mbank_state($u) ?: mbank_device($u, $dev, $ua);
    mbank_log($u, '', $dev, $ua, $why ?: 'login');
    if ($why) return mbank_err($why);
    $now = current_time('mysql', true); $token = bin2hex(random_bytes(32));
    $wpdb->query($wpdb->prepare('DELETE FROM ' . mbank_t('sessions') . ' WHERE until_time < %s OR (user_id = %d AND dev = %s)', $now, $u->id, $dev));
    $wpdb->query($wpdb->prepare('DELETE FROM ' . mbank_t('log') . ' WHERE used_at < %s', gmdate('Y-m-d H:i:s', time() - MBANK_KEEP_LOG * DAY_IN_SECONDS)));
    $wpdb->insert(mbank_t('sessions'), ['token' => hash('sha256', $token), 'user_id' => $u->id, 'dev' => $dev, 'until_time' => gmdate('Y-m-d H:i:s', time() + (empty($q['keep']) ? 12 * HOUR_IN_SECONDS : MBANK_STAY * DAY_IN_SECONDS))]);
    return ['ok' => true, 'token' => $token, 'name' => $u->name];
}

function mbank_lock($mail) { return 'mbank_a_' . md5($mail); }
/** 沒有人知道的密碼的雜湊，email 沒登記時用來比對。 */
function mbank_dummy() {
    $h = get_option('mbank_dummy');
    if (!$h) update_option('mbank_dummy', $h = wp_hash_password(bin2hex(random_bytes(20))), false);
    return $h;
}

/* 用信裡的連結自己設密碼：連結只能用一次、有期限，能收到信就代表是本人。管理者看不到密碼，網站也只存雜湊。 */
/** 自設密碼能不能用；可以就回傳 ''。拿掉常見的字、連續的鍵、email 和帳號名稱以後，剩下的字母太少就算太好猜。 */
function mbank_weak($p, $u) {
    if (mb_strlen($p) < MBANK_MIN) return 'short';
    if (mb_strlen($p) > 100) return 'long';
    $s = strtr(strtolower($p), ['@' => 'a', '$' => 's', '0' => 'o', '3' => 'e']); $low = strtolower($p);
    if (preg_match('/^[\d\W_]+$/u', $p) && !preg_match('/[^\x00-\x7f]/', $p)) return 'digits';
    if (count(array_unique(mb_str_split($low))) < 5) return 'weak';
    $words = ['password', 'passw', 'iloveyou', 'welcome', 'letmein', 'admin', 'teacher', 'student', 'school', 'mathedu', 'math', 'taiwan', 'dragon', 'monkey', 'sunshine', 'princess', 'football', 'baseball', 'google', 'gmail', 'login', 'user', 'test', 'hello', 'love', 'exam', 'bank', 'qwerty', 'asdf', 'zxcv', 'qaz', 'wsx', 'edc', 'abc'];
    foreach (preg_split('/[^\p{L}\p{N}]+/u', strtolower(strstr($u->email, '@', true) . ' ' . $u->name), -1, PREG_SPLIT_NO_EMPTY) as $w) if (mb_strlen($w) >= 3) $words[] = $w;
    $rows = ['abcdefghijklmnopqrstuvwxyz', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1234567890'];
    foreach ($rows as $r) foreach ([$r, strrev($r)] as $r) for ($i = 0; $i + 4 <= strlen($r); $i++) $words[] = substr($r, $i, 4);
    foreach ([$low, $s] as $t) {
        $left = str_replace($words, ' ', $t);
        if ($left !== $t && mb_strlen(preg_replace('/[^\p{L}]+/u', '', $left)) < 4) return 'weak';
    }
    return '';
}
function mbank_mail_ok($v) { $v = strtolower(mbank_str($v, 190)); if ($v !== '' && !is_email($v)) throw new Exception('bad email'); return $v; }
/** 產生連結。網站只存代碼的雜湊；同時記下現在的密碼和 email，換過以後，舊連結就不能用（例如 email 打錯又改正，寄錯的那封就失效）。代碼放在 # 後面，不會進網站的連線紀錄。 */
function mbank_link($u, $ttl) {
    $code = bin2hex(random_bytes(20));
    set_transient('mbank_r_' . hash('sha256', $code), $u->id . '|' . $u->pass . '|' . $u->email, $ttl);
    return home_url('/?mathedu-bank=pass') . '#' . $code;
}
/** 連結是給哪個帳號的；不能用就回傳 null。 */
function mbank_code($q) {
    global $wpdb;
    $v = get_transient('mbank_r_' . hash('sha256', mbank_str($q['code'] ?? '', 100))); if (!$v) return null;
    [$id, $old, $mail] = explode('|', $v, 3);
    return $wpdb->get_row($wpdb->prepare('SELECT * FROM ' . mbank_t('users') . ' WHERE id = %d AND pass = %s AND email = %s', $id, $old, $mail));
}
/** 寄出連結。停用或過期的帳號不給連結，只說明狀況。 */
function mbank_send($u, $ttl, $why) { // 信裡要寫清楚是誰寄的、為什麼收到，不是本人申請可以不理會，才不會像詐騙信
    $text = $u->name . " 您好：\n\n" . $why . "\n\n";
    if (in_array(mbank_state($u), ['off', 'many', 'expired'], true)) $text .= "不過，您的帳號目前停用、暫停或已過期，請向給您帳號的老師詢問。";
    else $text .= "請打開下面的連結，設定您自己的密碼：\n" . mbank_link($u, $ttl) . "\n\n之後登入時，輸入這個 email 和您設的密碼。\n\n連結" . ($ttl >= DAY_IN_SECONDS ? ' ' . $ttl / DAY_IN_SECONDS . ' 天' : ' ' . $ttl / 60 . ' 分鐘') . "內有效，只能用一次。設好以後，舊密碼就不能用了；沒有設定的話，什麼都不會改變。\n我們不會請您回信提供密碼，也請不要把這封信轉寄給別人。";
    return mbank_post($u->email, '學數圈線上題庫：設定您的密碼', $text);
}
/** 老師按「忘記密碼」。不管 email 有沒有登記，回答都一樣；信在回答送出以後才寄，時間也看不出差別。 */
function mbank_forgot($q) {
    global $wpdb;
    $mail = strtolower(mbank_str($q['email'] ?? '', 190)); if (!is_email($mail)) return mbank_err('email');
    $ip = 'mbank_q_' . md5(mbank_ip()); $n = (int) get_transient($ip); if ($n >= 10) return mbank_err('slow');
    set_transient($ip, $n + 1, HOUR_IN_SECONDS);
    $k = 'mbank_q_' . md5($mail); $n = (int) get_transient($k); set_transient($k, $n + 1, HOUR_IN_SECONDS);
    if ($n < 3) add_action('shutdown', function () use ($wpdb, $mail) {
        if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
        $u = $wpdb->get_row($wpdb->prepare('SELECT * FROM ' . mbank_t('users') . ' WHERE email = %s', $mail));
        if ($u) mbank_send($u, MBANK_FORGOT, '您會收到這封信，是因為有人在「考卷排版工作台」的線上題庫登入畫面按了「忘記密碼？」，並輸入這個 email。如果不是您，不用理會這封信，原來的密碼照常可用。');
    });
    return ['ok' => true];
}
/** 老師在連結的頁面設好密碼。密碼不合規定時，連結不會用掉。系統產生的密碼同時換成沒有人知道的亂數，就不能再用。登入中的裝置全部登出；裝置紀錄留著，不能用換密碼重算台數。 */
function mbank_reset($q, $dev, $ua) {
    global $wpdb;
    $u = mbank_code($q); if (!$u) return mbank_err('link');
    $why = mbank_state($u); if ($why && $why !== 'closed') return mbank_err($why);
    $p = mbank_str($q['pass'] ?? '', 200); if ($why = mbank_weak($p, $u)) return mbank_err($why);
    if (!$wpdb->update(mbank_t('users'), ['pass' => bin2hex(random_bytes(32)), 'own' => wp_hash_password($p)], ['id' => $u->id, 'pass' => $u->pass])) return mbank_err('link'); // pass 換掉以後，這個連結和其他還沒用的連結都失效
    delete_transient('mbank_r_' . hash('sha256', mbank_str($q['code'], 100))); delete_transient(mbank_lock($u->email));
    $wpdb->delete(mbank_t('sessions'), ['user_id' => $u->id]);
    mbank_log($u, '', $dev, $ua, 'reset');
    return ['ok' => true, 'name' => $u->name, 'email' => $u->email, 'expires' => $u->expires, 'open' => mbank_state($u) === ''];
}
add_action('init', function () {
    if (($_GET['mathedu-bank'] ?? '') !== 'pass') return;
    nocache_headers(); header('Content-Type: text/html; charset=utf-8'); header('Referrer-Policy: no-referrer'); header('X-Robots-Tag: noindex, nofollow'); header('X-Frame-Options: DENY');
    $api = wp_json_encode(rest_url('mathedu-bank/v1/call')); require __DIR__ . '/pass.php'; exit;
}, 20);

/** 登記裝置。先寫入再數，幾台新裝置同時登入也不會漏算。新裝置超過上限就暫停帳號並寄信。 */
function mbank_device($u, $dev, $ua) {
    global $wpdb;
    $t = mbank_t('devices'); $now = current_time('mysql', true);
    $since = gmdate('Y-m-d H:i:s', time() - MBANK_DAYS * DAY_IN_SECONDS);
    $old = $wpdb->get_var($wpdb->prepare("SELECT id FROM $t WHERE user_id = %d AND dev = %s AND last_used > %s", $u->id, $dev, $since));
    $wpdb->query($wpdb->prepare("INSERT INTO $t (user_id, dev, ua, first_used, last_used) VALUES (%d,%s,%s,%s,%s) ON DUPLICATE KEY UPDATE last_used = VALUES(last_used), ua = VALUES(ua)", $u->id, $dev, $ua, $now, $now));
    $n = (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM $t WHERE user_id = %d AND last_used > %s", $u->id, $since)); $max = (int) $u->dev_limit ?: MBANK_LIMIT;
    if ($old || $n <= $max) return '';
    $wpdb->update(mbank_t('users'), ['off' => 1, 'why' => 'many'], ['id' => $u->id]);
    mbank_mail("線上題庫帳號「{$u->name}」已自動暫停", MBANK_DAYS . " 天內用了 $n 台裝置，超過上限 $max 台。\n確認是本人，請到後台按「恢復」；懷疑密碼外流，請按「註銷」，或換一組新密碼。");
    return 'many';
}
/** 這個帳號可以用的題庫。books 是 NULL 表示全部，包括以後上傳的。 */
function mbank_books($u) {
    global $wpdb;
    $only = $u->books === null ? null : (array) json_decode($u->books, true);
    return array_values(array_filter($wpdb->get_results('SELECT id, name, title, count FROM ' . mbank_t('books') . ' WHERE ready = 1 AND off = 0 ORDER BY name'), fn($b) => $only === null || in_array($b->name, $only, true)));
}
/** 一冊的目錄：每題的代號、單元、題型、難度，沒有題目內容。篩選和抽題在老師的瀏覽器用這份目錄做。 */
function mbank_index($u, $id) {
    global $wpdb;
    if (!in_array($id, array_map(fn($b) => (int) $b->id, mbank_books($u)), true)) return mbank_err('book');
    $rows = json_decode(mbank_open($wpdb->get_var($wpdb->prepare('SELECT idx FROM ' . mbank_t('books') . ' WHERE id = %d', $id)), "idx/$id"), true);
    // 0.4.3 以前上傳的題庫，目錄沒有出處：第一次有人打開時，用已經存在網站上的題目重做目錄，不用重新上傳。做不成就照舊送出，下次再試
    if ($rows && count($rows[0]) < MBANK_COLS) try {
        $new = mbank_read_book($id)[0];
        if (count($new) === count($rows) && $wpdb->update(mbank_t('books'), ['idx' => mbank_seal(wp_json_encode($new, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), "idx/$id")], ['id' => $id]) !== false) $rows = $new;
    } catch (Throwable $e) { error_log('mathedu-bank index: ' . $e->getMessage()); }
    return ['ok' => true, 'rows' => $rows];
}
/** 找題目：每個詞都要出現，只回傳符合的題目代號。$only 是老師打開的題庫編號。內容有加密，所以一冊一冊解開來找。 */
function mbank_search($u, $text, $only) {
    global $wpdb;
    $words = array_slice(preg_split('/\s+/u', mb_strtolower($text), -1, PREG_SPLIT_NO_EMPTY), 0, 6); $out = [];
    if ($words) foreach (mbank_books($u) as $b) {
        if (is_array($only) && !in_array((int) $b->id, $only, true)) continue;
        foreach (json_decode(mbank_open($wpdb->get_var($wpdb->prepare('SELECT words FROM ' . mbank_t('books') . ' WHERE id = %d', $b->id)), "words/$b->id"), true) as $h => $t) {
            foreach ($words as $w) if (!str_contains($t, $w)) continue 2;
            $out[] = "$b->id/$h";
        }
    }
    return ['ok' => true, 'items' => $out];
}
/** 送出題目內容，一次最多 MBANK_GET 題；items 是 ["題庫編號/題目代號",…]。 */
function mbank_get($u, $items, $dev, $ua) {
    global $wpdb;
    if (!is_array($items) || !$items || count($items) > MBANK_GET) return mbank_err('error');
    $books = []; foreach (mbank_books($u) as $b) $books[(int) $b->id] = $b->name;
    $want = [];
    foreach ($items as $x) if (is_string($x) && preg_match('/^(\d+)\/([0-9a-f]{32})$/', $x, $m) && isset($books[(int) $m[1]])) $want[(int) $m[1]][] = $m[2];
    $out = [];
    foreach ($want as $id => $L) {
        $L = array_values(array_unique($L));
        $rows = $wpdb->get_results($wpdb->prepare('SELECT qhash, data FROM ' . mbank_t('items') . ' WHERE book_id = %d AND qhash IN (' . implode(',', array_fill(0, count($L), '%s')) . ')', $id, ...$L));
        foreach ($rows as $r) $out["$id/$r->qhash"] = json_decode(mbank_open($r->data, "$id/$r->qhash"));
        mbank_log($u, $books[$id], $dev, $ua, 'get', count($rows));
    }
    $n = (int) $wpdb->get_var($wpdb->prepare('SELECT SUM(n) FROM ' . mbank_t('log') . ' WHERE user_id = %d AND day = %s', $u->id, mbank_today()));
    if ($n > MBANK_ALERT && $n - count($out) <= MBANK_ALERT) mbank_mail("線上題庫提醒：「{$u->name}」今天已經看了 $n 題", '這只是提醒，帳號仍然可以使用。懷疑外流的話，請到後台註銷或換密碼。');
    return ['ok' => true, 'items' => (object) $out];
}

/* ── 管理端 ── */
/** 隨機密碼：12 個字，沒有容易看錯的 0、o、1、l、i。 */
function mbank_pass() {
    $a = 'abcdefghjkmnpqrstuvwxyz23456789'; $s = '';
    for ($i = 0; $i < 12; $i++) $s .= ($i && $i % 4 === 0 ? '-' : '') . $a[random_int(0, strlen($a) - 1)];
    return $s;
}
function mbank_day($v) {
    if ($v === '' || $v === null) return '';
    $d = is_string($v) ? DateTime::createFromFormat('!Y-m-d', $v) : false;
    if (!$d || $d->format('Y-m-d') !== $v) throw new Exception('bad date');
    return $v;
}
function mbank_names($books) { return is_array($books) ? wp_json_encode(array_values(array_map('strval', $books)), JSON_UNESCAPED_UNICODE) : null; }
/** 這個 email 已經登記給哪個帳號（$not 除外）；登入靠 email 認人，不能重複。 */
function mbank_taken($mail, $not = 0) { global $wpdb; return $mail === '' ? null : $wpdb->get_var($wpdb->prepare('SELECT name FROM ' . mbank_t('users') . ' WHERE email = %s AND id <> %d', $mail, $not)); }
function mbank_admin($q) {
    global $wpdb;
    $U = mbank_t('users'); $B = mbank_t('books'); $id = (int) ($q['id'] ?? 0);
    switch ($q['op'] ?? '') {
        case 'state': return mbank_overview();
        case 'open': update_option('mbank_open', empty($q['on']) ? 0 : 1); return mbank_overview();
        case 'notice': update_option('mbank_notice', mbank_str($q['text'] ?? '', 200)); return mbank_overview();
        case 'mail_set':
            $f = strtolower(mbank_str($q['from'] ?? '', 64)); if (!preg_match('/^[a-z0-9]+([._-][a-z0-9]+)*$/', $f)) return mbank_err('寄件地址 @ 前面只能用英文、數字、點、減號和底線');
            $r = mbank_mail_ok($q['reply'] ?? ''); update_option('mbank_from', $f); update_option('mbank_reply', $r); return mbank_overview();
        case 'user_add':
            $name = mbank_str($q['name'] ?? '', 100); if ($name === '') return mbank_err('請填名稱');
            if ($wpdb->get_var($wpdb->prepare("SELECT id FROM $U WHERE name = %s", $name))) return mbank_err("已經有「{$name}」了");
            if (!array_key_exists('books', $q) || (is_array($q['books']) && !$q['books'])) return mbank_err('請先選可以用的題庫'); // null＝全部，要明確選過才行
            $p = mbank_pass(); $mail = mbank_mail_ok($q['email'] ?? ''); if ($n = mbank_taken($mail)) return mbank_err("這個 email 已經登記給「{$n}」了");
            $wpdb->insert($U, ['name' => $name, 'email' => $mail, 'books' => mbank_names($q['books']), 'pass' => mbank_hash($p), 'expires' => mbank_day($q['expires'] ?? ''), 'tester' => empty($q['tester']) ? 0 : 1, 'created' => current_time('mysql', true)]);
            return mbank_overview() + (empty($q['mail']) || $mail === '' ? ['pass' => $p, 'who' => $name] : ['sent' => [(int) $wpdb->insert_id]]); // 要寄連結的，密碼不給管理者看
        case 'users_add': // 批次新增：全部檢查過才開始建立，有一個不行就都不建
            $names = array_map(fn($n) => mbank_str($n, 100), is_array($q['names'] ?? null) ? array_values($q['names']) : []); $day = mbank_day($q['expires'] ?? ''); $mails = is_array($q['emails'] ?? null) ? array_map('mbank_mail_ok', array_values($q['emails'])) : [];
            if (!$names || in_array('', $names, true)) return mbank_err('名單裡有空白的名稱');
            if (count($names) > 200) return mbank_err('一次最多 200 位，請分批新增');
            if (!array_key_exists('books', $q) || (is_array($q['books']) && !$q['books'])) return mbank_err('請先選可以用的題庫');
            $have = $wpdb->get_col("SELECT name FROM $U");
            foreach ($names as $n) { if (in_array($n, $have, true)) return mbank_err("「{$n}」重複了"); $have[] = $n; }
            foreach ($mails as $i => $x) if ($x !== '' && (mbank_taken($x) || array_search($x, $mails, true) !== $i)) return mbank_err("email「{$x}」重複了");
            $made = $sent = $ids = [];
            foreach ($names as $i => $n) {
                $mail = $mails[$i] ?? '';
                $p = mbank_pass();
                if (!$wpdb->insert($U, ['name' => $n, 'email' => $mail, 'books' => mbank_names($q['books']), 'pass' => mbank_hash($p), 'expires' => $day, 'tester' => 0, 'created' => current_time('mysql', true)])) {
                    foreach ($ids as $x) $wpdb->delete($U, ['id' => $x]);
                    return mbank_err('沒有成功，帳號都沒有建立，請再試一次');
                }
                $ids[] = (int) $wpdb->insert_id;
                if (!empty($q['mail']) && $mail !== '') $sent[] = (int) $wpdb->insert_id; else $made[] = ['name' => $n, 'pass' => $p];
            }
            return mbank_overview() + ['made' => $made, 'sent' => $sent];
        case 'user_pass': // 換密碼：舊密碼和已經登入的都馬上失效，裝置重新計算
            $p = mbank_pass(); $wpdb->update($U, ['pass' => mbank_hash($p), 'own' => '', 'off' => 0, 'why' => ''], ['id' => $id]); mbank_kick($id);
            return mbank_overview() + ['pass' => $p, 'who' => $wpdb->get_var($wpdb->prepare("SELECT name FROM $U WHERE id = %d", $id))];
        case 'user_mail': // 寄連結給老師；舊密碼到老師打開連結、設好新密碼才失效
            $u = $wpdb->get_row($wpdb->prepare("SELECT * FROM $U WHERE id = %d", $id)); if (!$u || $u->email === '') return mbank_err('這個帳號沒有 email');
            if (in_array(mbank_state($u), ['off', 'many', 'expired'], true)) return mbank_err("「{$u->name}」目前停用、暫停或已過期，請先恢復或改期限");
            return mbank_send($u, MBANK_INVITE, '您會收到這封信，是因為學數圈線上題庫的管理者為您開了帳號，搭配「考卷排版工作台」挑題出考卷。如果您不認識我們，不用理會這封信。') ? ['ok' => true] : mbank_err("寄給「{$u->name}」的信沒有寄出去");
        case 'mail_test': return mbank_post(get_option('admin_email'), '學數圈線上題庫：測試信', "收到這封信，表示網站可以寄信給老師。\n如果是在垃圾信件匣找到的，請按「這不是垃圾信」，並告訴老師也要看那裡。") ? ['ok' => true, 'to' => get_option('admin_email')] : mbank_err('測試信沒有寄出去');
        case 'user_set':
            $s = [];
            if (array_key_exists('expires', $q)) $s['expires'] = mbank_day($q['expires']);
            if (array_key_exists('email', $q)) {
                $s['email'] = mbank_mail_ok($q['email']); if ($n = mbank_taken($s['email'], $id)) return mbank_err("這個 email 已經登記給「{$n}」了");
                if ($s['email'] === '' && $wpdb->get_var($wpdb->prepare("SELECT own FROM $U WHERE id = %d", $id))) return mbank_err('這位老師用 email 和自己設的密碼登入，不能清空。要清空的話，請先按「改用系統密碼」');
            }
            if (array_key_exists('tester', $q)) $s['tester'] = $q['tester'] ? 1 : 0;
            if (array_key_exists('limit', $q)) $s['dev_limit'] = max(0, min(99, (int) $q['limit']));
            if (array_key_exists('books', $q)) $s['books'] = mbank_names($q['books']);
            if (array_key_exists('off', $q)) { $s['off'] = $q['off'] ? 1 : 0; $s['why'] = ''; }
            foreach (array_map('intval', is_array($q['ids'] ?? null) && !isset($s['email']) ? $q['ids'] : [$id]) as $i) { if ($s) $wpdb->update($U, $s, ['id' => $i]); if (isset($s['off']) && !$s['off']) mbank_kick($i); } // 註銷時不刪登入紀錄：每次呼叫都會檢查帳號，老師才看得到「已經停用」而不是「請重新登入」
            return mbank_overview();
        case 'user_del': $wpdb->delete($U, ['id' => $id]); mbank_kick($id); return mbank_overview();
        case 'dev_clear': mbank_kick($id); return mbank_overview();
        case 'log':
            $rows = $wpdb->get_results('SELECT used_at, user_name, book, dev, ua, ip, result, n FROM ' . mbank_t('log') . ' ORDER BY used_at DESC, id DESC LIMIT 1000');
            return ['ok' => true, 'log' => array_map(fn($r) => [get_date_from_gmt($r->used_at, 'Y-m-d H:i'), $r->user_name, $r->book, $r->dev, $r->ua, $r->ip, $r->result === 'get' ? '看題目' : ($r->result === 'login' ? '登入' : (MBANK_WHY[$r->result] ?? $r->result)), (int) $r->n], $rows)];
        case 'book_off': $wpdb->update($B, ['off' => empty($q['off']) ? 0 : 1], ['id' => $id]); return mbank_overview();
        case 'book_del': mbank_drop_book($id); return mbank_overview();
        case 'book_new': // 上傳分三步：book_new → book_items（分批）→ book_end；完成前老師看不到，中斷也不影響原本的同名題庫
            foreach ($wpdb->get_col("SELECT id FROM $B WHERE ready = 0") as $x) mbank_drop_book((int) $x);
            $wpdb->insert($B, ['name' => mbank_str($q['name'] ?? '', 190), 'title' => mbank_str($q['title'] ?? '', 190), 'updated' => current_time('mysql', true)]);
            return ['ok' => true, 'id' => (int) $wpdb->insert_id];
        case 'book_items': return mbank_add_items($id, $q['items'] ?? []);
        case 'check': return mbank_check();
        case 'book_end': return mbank_finish_book($id);
    }
    return mbank_err('error');
}
/** 登出這個帳號的所有裝置，並清掉裝置紀錄（重新計算台數）。 */
function mbank_kick($id) {
    global $wpdb;
    $wpdb->delete(mbank_t('sessions'), ['user_id' => $id]);
    $wpdb->delete(mbank_t('devices'), ['user_id' => $id]);
}
function mbank_drop_book($id) { global $wpdb; $wpdb->delete(mbank_t('items'), ['book_id' => $id]); $wpdb->delete(mbank_t('books'), ['id' => $id]); }
function mbank_overview() {
    global $wpdb;
    $dev = [];
    foreach ($wpdb->get_results($wpdb->prepare('SELECT user_id, dev, ua, last_used FROM ' . mbank_t('devices') . ' WHERE last_used > %s ORDER BY last_used DESC', gmdate('Y-m-d H:i:s', time() - MBANK_DAYS * DAY_IN_SECONDS))) as $d) $dev[$d->user_id][] = ['dev' => $d->dev, 'ua' => $d->ua, 'last' => get_date_from_gmt($d->last_used, 'Y-m-d')];
    return ['ok' => true, 'open' => (bool) get_option('mbank_open'), 'today' => mbank_today(), 'notice' => get_option('mbank_notice', MBANK_NOTICE), 'from' => mbank_from(), 'reply' => get_option('mbank_reply', ''),
        'books' => array_map(fn($b) => ['id' => (int) $b->id, 'name' => $b->name, 'title' => $b->title, 'count' => (int) $b->count, 'off' => (bool) $b->off, 'updated' => get_date_from_gmt($b->updated, 'Y-m-d')], $wpdb->get_results('SELECT id, name, title, count, off, updated FROM ' . mbank_t('books') . ' WHERE ready = 1 ORDER BY name')),
        'users' => array_map(fn($u) => ['id' => (int) $u->id, 'name' => $u->name, 'email' => $u->email, 'own' => $u->own !== '', 'expires' => $u->expires, 'off' => (bool) $u->off, 'many' => $u->why === 'many', 'tester' => (bool) $u->tester, 'limit' => (int) $u->dev_limit ?: MBANK_LIMIT, 'books' => $u->books === null ? null : (array) json_decode($u->books, true), 'devices' => $dev[$u->id] ?? []], $wpdb->get_results('SELECT * FROM ' . mbank_t('users') . ' ORDER BY id'))];
}
/** 檢查資料庫裡實際存的內容：加密過的只會有 base64 字元，明文的題目一定有大括號。每冊再各解開一題和目錄，確認鑰匙是對的。 */
function mbank_check() {
    global $wpdb;
    $I = mbank_t('items'); $B = mbank_t('books'); $re = "'^[A-Za-z0-9+/]+={0,2}$'"; $broken = [];
    $plain = (int) $wpdb->get_var("SELECT COUNT(*) FROM $I WHERE data NOT REGEXP $re") + (int) $wpdb->get_var("SELECT COUNT(*) FROM $B WHERE idx NOT REGEXP $re OR words NOT REGEXP $re");
    foreach ($books = $wpdb->get_results("SELECT id, title, idx FROM $B WHERE ready = 1") as $b) {
        $r = $wpdb->get_row($wpdb->prepare("SELECT qhash, data FROM $I WHERE book_id = %d LIMIT 1", $b->id));
        try { mbank_open($b->idx, "idx/$b->id"); mbank_open($r->data, "$b->id/$r->qhash"); } catch (Throwable $e) { $broken[] = $b->title; }
    }
    return ['ok' => true, 'items' => (int) $wpdb->get_var("SELECT COUNT(*) FROM $I"), 'books' => count($books), 'plain' => $plain, 'broken' => $broken, 'sample' => (string) $wpdb->get_var("SELECT LEFT(data, 60) FROM $I LIMIT 1")];
}
function mbank_add_items($book, $items) {
    global $wpdb;
    if ($wpdb->get_var($wpdb->prepare('SELECT ready FROM ' . mbank_t('books') . ' WHERE id = %d', $book)) !== '0' || !is_array($items)) return mbank_err('error');
    $n = 0;
    foreach ($items as $x) {
        $id = is_array($x) && is_scalar($x['id'] ?? null) ? trim((string) $x['id']) : ''; $stem = is_array($x) && is_string($x['stem'] ?? null) ? $x['stem'] : '';
        if ($id === '' || trim($stem) === '') continue;
        $h = md5($id);
        $n += (int) $wpdb->query($wpdb->prepare('INSERT IGNORE INTO ' . mbank_t('items') . ' (book_id, qhash, data) VALUES (%d,%s,%s)', $book, $h, mbank_seal(wp_json_encode($x, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), "$book/$h")));
    }
    return ['ok' => true, 'added' => $n];
}
/** 搜尋用的文字：題目、選項、出處、題號，小寫。 */
function mbank_words($x) {
    $s = fn($v) => is_scalar($v) ? (string) $v : '';
    return mb_strtolower(implode(' ', [$s($x['stem']), ...array_map($s, is_array($x['options'] ?? null) ? $x['options'] : []), $s($x['source'] ?? ''), $s($x['id'])]));
}
/** 去掉空白、標點和排版指令的題目文字，用來認出不同題庫的同一題；規則同工作台 bank.js 的 bankSig。 */
function mbank_sig($x) {
    $t = implode('|', [$x['stem'], ...array_map(fn($o) => is_scalar($o) ? (string) $o : '', is_array($x['options'] ?? null) ? $x['options'] : [])]);
    $t = preg_replace('/\\\\(?:left|right|displaystyle|quad|[,;!: ])(?![a-zA-Z])/', '', $t);
    return md5(preg_replace('/[\s${}，。、；：,.;:？?（）()]/u', '', preg_replace('/\\\\[dt]frac/', '\\frac', $t)));
}
/** 目錄一列有幾格；比這個少的是舊版外掛做的目錄。 */
const MBANK_COLS = 14;
/** 讀出一冊的所有題目，做成 [目錄, 搜尋文字]。分批讀，避免一次把整冊放進記憶體。 */
function mbank_read_book($id) {
    global $wpdb;
    $rows = []; $words = []; $last = 0;
    while ($L = $wpdb->get_results($wpdb->prepare('SELECT id, qhash, data FROM ' . mbank_t('items') . ' WHERE book_id = %d AND id > %d ORDER BY id LIMIT 300', $id, $last))) foreach ($L as $r) {
        $last = $r->id; $x = json_decode(mbank_open($r->data, "$id/$r->qhash"), true); $words[$r->qhash] = mbank_words($x); $s = fn($k) => is_scalar($x[$k] ?? null) ? (string) $x[$k] : '';
        // 最後兩格：units（大考題對應的課本單元，只有大考題才有）、source 出處
        $rows[] = [$r->qhash, $s('id'), $s('course'), $s('chapter'), $s('section'), is_array($x['unit'] ?? null) && count($x['unit']) === 3 ? $x['unit'] : null, $s('level'), $s('type'), (int) $s('variant'), $s('publisher'), $s('duplicateOf') ?: ($s('origin') ?: $s('id')), mbank_sig($x), is_array($x['units'] ?? null) && $x['units'] ? $x['units'] : null, $s('source')];
    }
    return [$rows, $words];
}
function mbank_finish_book($id) {
    global $wpdb;
    $B = mbank_t('books');
    $b = $wpdb->get_row($wpdb->prepare("SELECT name, ready FROM $B WHERE id = %d", $id)); if (!$b || $b->ready) return mbank_err('error');
    [$rows, $words] = mbank_read_book($id);
    if (!$rows) { mbank_drop_book($id); return mbank_err('題庫檔裡沒有可以用的題目'); }
    $old = $wpdb->get_results($wpdb->prepare("SELECT id, off FROM $B WHERE name = %s AND ready = 1", $b->name));
    if ($wpdb->update($B, ['idx' => mbank_seal(wp_json_encode($rows, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), "idx/$id"), 'words' => mbank_seal(wp_json_encode($words, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), "words/$id"), 'count' => count($rows), 'off' => $old ? (int) $old[0]->off : 0, 'ready' => 1], ['id' => $id]) === false) return mbank_err('error');
    foreach ($old as $o) mbank_drop_book((int) $o->id);
    return mbank_overview();
}

/* ── 後台頁面 ── */
add_action('admin_menu', fn() => add_menu_page('線上題庫', '線上題庫', 'manage_options', 'mathedu-bank', fn() => print('<div class="wrap"><h1>線上題庫</h1><div id="mbank"></div></div>'), 'dashicons-database', 58));
add_action('admin_enqueue_scripts', function ($hook) {
    if ($hook !== 'toplevel_page_mathedu-bank') return;
    wp_enqueue_style('mbank', plugins_url('admin.css', __FILE__), [], MBANK_VER);
    wp_enqueue_script('mbank-batch', plugins_url('batch.js', __FILE__), [], MBANK_VER, true);
    wp_enqueue_script('mbank', plugins_url('admin.js', __FILE__), ['mbank-batch'], MBANK_VER, true);
    wp_add_inline_script('mbank', 'const MBANK=' . wp_json_encode(['url' => rest_url('mathedu-bank/v1/admin'), 'nonce' => wp_create_nonce('wp_rest')]) . ';', 'before');
});
