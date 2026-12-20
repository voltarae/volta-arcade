<?php
/**
 * Arcade accounts: the Arcade Player role, Settings → Arcade, sign-up and the account API.
 *
 * Built like the Raeomatic accounts on voltarae.com (themes/volta/starmatic/ in voltarae/voltarae.com):
 *   - The Arcade Player role (capability arcade_play). Players never see wp-admin or the admin bar.
 *   - Sign-up: first the player's birth month and year (an age check that hints at no answer). Players 13 and
 *     older go on to a player name, email and the robot check, then a 6-digit code by email and a password.
 *     Players under 13 get no account for now and keep playing without one; nothing they type is kept.
 *     arc_kids() is the place for a parent's permission later.
 *   - Everything a player does goes through /wp-json/arcade/v1/ (cookie log-in, X-WP-Nonce), or through
 *     /index.php?rest_route=/arcade/v1/… which works whatever the permalink setting.
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }

const ARC_ROLES_V = '1';
const ARC_MIN_AGE = 13;

/* ------------------------------------------------------------------ */
/* the Arcade Player role                                              */
/* ------------------------------------------------------------------ */

add_action( 'init', function () {
    if ( wp_installing() || ( get_option( 'arc_roles_v' ) === ARC_ROLES_V && get_role( 'arcade_player' ) ) ) { return; }
    if ( ! get_role( 'arcade_player' ) ) {
        add_role( 'arcade_player', 'Arcade Player', array( 'read' => true, 'arcade_play' => true ) );
    }
    $admin = get_role( 'administrator' );
    if ( $admin && ! $admin->has_cap( 'arcade_play' ) ) { $admin->add_cap( 'arcade_play' ); }
    update_option( 'arc_roles_v', ARC_ROLES_V );
}, 5 );

/** Can this account play with saved scores? Players and administrators. */
function arc_can( $uid = 0 ) {
    $uid = $uid ? $uid : get_current_user_id();
    return $uid && ( user_can( $uid, 'arcade_play' ) || user_can( $uid, 'manage_options' ) );
}
/** An arcade-only account: no other job on the site. */
function arc_player_only( $uid ) {
    return user_can( $uid, 'arcade_play' ) && ! user_can( $uid, 'manage_options' ) && ! user_can( $uid, 'edit_posts' );
}

/* Players never see wp-admin or the admin bar: their page is the arcade's account page. */
add_action( 'admin_init', function () {
    if ( wp_doing_ajax() || ! is_user_logged_in() ) { return; }
    if ( arc_player_only( get_current_user_id() ) ) { wp_safe_redirect( arc_url( 'account' ) ); exit; }
} );
add_filter( 'show_admin_bar', function ( $show ) { return is_user_logged_in() && arc_player_only( get_current_user_id() ) ? false : $show; } );
add_filter( 'login_redirect', function ( $to, $asked, $user ) {
    if ( $user instanceof WP_User && arc_player_only( $user->ID ) && ( ! $asked || strpos( $asked, '/wp-admin' ) !== false ) ) { return arc_url( 'account' ); }
    return $to;
}, 20, 3 );

/* ------------------------------------------------------------------ */
/* addresses                                                           */
/* ------------------------------------------------------------------ */

/**
 * The address of one of the arcade's account pages (login, join, account, logout, privacy).
 * With pretty permalinks on (Settings → Permalinks) it's /login/; otherwise /index.php?arcade=login.
 * index.php is named on purpose: the arcade's own front page is index.html, so a plain "/?…" might never reach WordPress.
 */
function arc_url( $page, $args = array() ) {
    $page = preg_replace( '/[^a-z]/', '', (string) $page );
    $url = get_option( 'permalink_structure' ) ? home_url( '/' . $page . '/' ) : add_query_arg( 'arcade', $page, home_url( '/index.php' ) );
    return $args ? add_query_arg( array_map( 'rawurlencode', $args ), $url ) : $url;
}
/** The arcade's front page (Volta's Arcade, index.html). */
function arc_home() { return home_url( '/' ); }

/* WordPress's own address for the API can be /wp-json/; the games use index.php?rest_route=, which always works. */
function arc_api_base() { return add_query_arg( 'rest_route', '/arcade/v1/', home_url( '/index.php' ) ); }

/* ------------------------------------------------------------------ */
/* the front page stays Volta's Arcade                                 */
/* ------------------------------------------------------------------ */

/*
 * The arcade's front page is the index.html file beside WordPress. If the server ever hands "/" to WordPress
 * instead (it prefers index.php on some setups), show that same file, so WordPress's blog never takes its place.
 */
add_action( 'init', function () {
    if ( ( $_SERVER['REQUEST_METHOD'] ?? 'GET' ) !== 'GET' || is_admin() || wp_doing_ajax() || ( defined( 'REST_REQUEST' ) && REST_REQUEST ) ) { return; }
    $path = (string) parse_url( isset( $_SERVER['REQUEST_URI'] ) ? $_SERVER['REQUEST_URI'] : '/', PHP_URL_PATH );
    $base = rtrim( (string) parse_url( home_url( '/' ), PHP_URL_PATH ), '/' ) . '/';
    if ( $path !== $base ) { return; }
    foreach ( array( 'rest_route', 'arcade', 'p', 'page_id', 'preview', 's', 'feed', 'author', 'cat' ) as $k ) { if ( isset( $_GET[ $k ] ) ) { return; } }
    $file = ABSPATH . 'index.html';
    if ( ! is_readable( $file ) ) { return; }
    status_header( 200 );
    header( 'Content-Type: text/html; charset=utf-8' );
    readfile( $file );
    exit;
}, 0 );

/* ------------------------------------------------------------------ */
/* settings (Settings → Arcade)                                        */
/* ------------------------------------------------------------------ */

function arc_settings() {
    $s = get_option( 'arc_settings', array() );
    return wp_parse_args( is_array( $s ) ? $s : array(), array( 'open' => '1', 'boards' => '1', 'games' => '' ) );
}
/** Cloudflare Turnstile keys {site, secret}, or null. */
function arc_turnstile() {
    $r = get_option( 'arc_turnstile', array() ); $r = is_array( $r ) ? $r : array();
    $site = trim( (string) ( $r['site'] ?? '' ) ); $secret = trim( (string) ( $r['secret'] ?? '' ) );
    return ( $site && $secret ) ? array( 'site' => $site, 'secret' => $secret ) : null;
}
/** Did Cloudflare's check pass? No keys yet: the emailed code is the check. */
function arc_turnstile_ok( $token, $action = 'arcade_signup' ) {
    $keys = arc_turnstile();
    if ( ! $keys ) { return true; }
    if ( ! is_string( $token ) || $token === '' || strlen( $token ) > 2048 ) { return false; }
    $api = defined( 'ARC_TURNSTILE_API' ) ? ARC_TURNSTILE_API : 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
    $r = wp_remote_post( $api, array( 'timeout' => 10, 'body' => array( 'secret' => $keys['secret'], 'response' => $token, 'remoteip' => arc_ip() ) ) );
    if ( is_wp_error( $r ) ) { return false; }
    $j = json_decode( wp_remote_retrieve_body( $r ), true );
    return is_array( $j ) && ! empty( $j['success'] ) && ( empty( $j['action'] ) || $j['action'] === $action );
}

add_action( 'admin_menu', function () {
    add_options_page( 'Arcade', 'Arcade', 'manage_options', 'arcade', 'arc_settings_page' );
} );
function arc_settings_page() {
    if ( ! current_user_can( 'manage_options' ) ) { return; }
    $msg = '';
    if ( isset( $_POST['arc_save'] ) && check_admin_referer( 'arc_settings' ) ) {
        $games = array();
        foreach ( preg_split( '/\s+/', (string) wp_unslash( $_POST['games'] ?? '' ) ) as $g ) {
            $g = esc_url_raw( trim( $g ), array( 'https', 'http' ) );
            if ( $g !== '' && preg_match( '#^(https://|http://(localhost|127\.0\.0\.1)[:/])#', $g ) ) { $games[] = rtrim( $g, '/' ) . '/'; }
        }
        update_option( 'arc_settings', array( 'open' => empty( $_POST['open'] ) ? '0' : '1', 'boards' => empty( $_POST['boards'] ) ? '0' : '1', 'games' => implode( "\n", array_unique( $games ) ) ) );
        $old = get_option( 'arc_turnstile', array() ); $old = is_array( $old ) ? $old : array();
        $site = sanitize_text_field( wp_unslash( $_POST['ts_site'] ?? '' ) );
        $secret = sanitize_text_field( wp_unslash( $_POST['ts_secret'] ?? '' ) );
        if ( $secret === '' && ! empty( $old['secret'] ) && $site !== '' ) { $secret = $old['secret']; }   // left blank: keep the saved one
        update_option( 'arc_turnstile', array( 'site' => $site, 'secret' => $secret ) );
        $msg = 'Saved.';
    }
    $s = arc_settings(); $rc = get_option( 'arc_turnstile', array() ); $rc = is_array( $rc ) ? $rc : array();
    $players = count( get_users( array( 'role' => 'arcade_player', 'fields' => 'ID' ) ) );
    echo '<div class="wrap"><h1>Arcade</h1>';
    if ( $msg ) { echo '<div class="notice notice-success"><p>' . esc_html( $msg ) . '</p></div>'; }
    echo '<p>Arcade players: <b>' . intval( $players ) . '</b> (<a href="' . esc_url( admin_url( 'users.php?page=arcade-users' ) ) . '">Users → Arcade users</a>) · Pages: '
       . '<a href="' . esc_url( arc_url( 'join' ) ) . '">sign up</a>, <a href="' . esc_url( arc_url( 'login' ) ) . '">log in</a>, <a href="' . esc_url( arc_url( 'account' ) ) . '">account</a>, <a href="' . esc_url( arc_url( 'privacy' ) ) . '">privacy</a></p>';
    if ( ! get_option( 'permalink_structure' ) ) {
        echo '<div class="notice notice-info inline"><p>Tip: with <a href="' . esc_url( admin_url( 'options-permalink.php' ) ) . '">Settings → Permalinks</a> set to <b>Post name</b>, the pages get short addresses like <code>/login/</code>. They work either way.</p></div>';
    }
    echo '<form method="post">'; wp_nonce_field( 'arc_settings' );
    echo '<table class="form-table">';
    echo '<tr><th>Sign-ups</th><td><label><input type="checkbox" name="open" value="1"' . checked( $s['open'], '1', false ) . '> Anyone can make a free arcade account</label></td></tr>';
    echo '<tr><th>High-score boards</th><td><label><input type="checkbox" name="boards" value="1"' . checked( $s['boards'], '1', false ) . '> Show the arcade high-score boards (player names and scores) on the games</label>'
       . '<p class="description">Scores are still saved to each player\'s account when the boards are off.</p></td></tr>';
    if ( function_exists( 'arcstm_games' ) ) {
        echo '<tr><th><label for="arc-games">Raeomatic copies that can save here</label></th><td>'
           . '<p>Always: ' . implode( ', ', array_map( function ( $g ) { return '<code>' . esc_html( $g ) . '</code>'; }, arcstm_games( false ) ) ) . '</p>'
           . '<textarea id="arc-games" name="games" rows="3" class="large-text code" placeholder="https://example.com/starmatic/">' . esc_textarea( $s['games'] ) . '</textarea>'
           . '<p class="description">Other addresses where a copy of Raeomatic is played, one per line, that may connect to arcade accounts. Each needs https. Leave it empty unless you put Raeomatic somewhere else.</p></td></tr>';
    }
    echo '<tr><th>Cloudflare Turnstile (the robot check)</th><td>'
       . '<p><label>Site key<br><input name="ts_site" class="regular-text code" value="' . esc_attr( $rc['site'] ?? '' ) . '"></label></p>'
       . '<p><label>Secret key<br><input name="ts_secret" class="regular-text code" value="" placeholder="' . ( ! empty( $rc['secret'] ) ? 'saved (leave blank to keep it)' : '' ) . '" autocomplete="off"></label></p>'
       . '<p class="description">From the free Cloudflare dashboard: <b>Turnstile → Add widget</b>, name it Volta\'s Arcade, add the hostname arcade.voltarae.com, widget mode <b>Managed</b>. Copy both keys here. Until they\'re in, sign-up still asks for the code sent by email.</p></td></tr>';
    echo '</table><p><button class="button button-primary" name="arc_save" value="1">Save</button></p></form></div>';
}

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

function arc_ip() { return isset( $_SERVER['REMOTE_ADDR'] ) ? preg_replace( '/[^0-9a-fA-F:.]/', '', (string) $_SERVER['REMOTE_ADDR'] ) : ''; }
/** At most $max tries per $window seconds for this key. */
function arc_limit( $key, $max, $window ) {
    $k = 'arc_rl_' . md5( $key );
    $n = (int) get_transient( $k );
    if ( $n >= $max ) { return false; }
    set_transient( $k, $n + 1, $window );
    return true;
}
/**
 * Players under 13. "none": they play without an account (scores stay on their device). This is the only choice
 * for now. A later round can add "parent": a parent's email gets a request to say yes before the account keeps
 * anything. Laws like COPPA in the US set what that check needs, so it waits until it's built and checked.
 */
function arc_kids() { return 'none'; }
/** 13 or older, from the birth month and year chosen (counted as the youngest they could be). null: not a real month and year. Never kept. */
function arc_old_enough( $month, $year ) {
    $m = (int) $month; $y = (int) $year; $now = (int) gmdate( 'Y' );
    if ( $m < 1 || $m > 12 || $y < $now - 120 || $y > $now ) { return null; }
    $age = $now - $y - ( (int) gmdate( 'n' ) <= $m ? 1 : 0 );
    return $age >= ARC_MIN_AGE;
}
function arc_err( $code, $msg, $status ) { return new WP_Error( $code, $msg, array( 'status' => $status ) ); }
/** A player name for the boards: letters, numbers, spaces and a little punctuation, at most 24 characters. */
function arc_clean_name( $s ) {
    $n = trim( preg_replace( '/\s+/u', ' ', preg_replace( '/[^\p{L}\p{N} ._\'-]/u', '', wp_strip_all_tags( (string) $s ) ) ) );
    return mb_substr( $n, 0, 24 );
}
/** Where to go after logging in: only this site's own pages. */
function arc_next( $fallback = '' ) {
    $n = isset( $_REQUEST['next'] ) ? wp_unslash( (string) $_REQUEST['next'] ) : '';
    $n = $n ? wp_validate_redirect( $n, '' ) : '';
    return $n ? $n : ( $fallback ? $fallback : arc_url( 'account' ) );
}

/* ------------------------------------------------------------------ */
/* the account API                                                     */
/* ------------------------------------------------------------------ */

add_action( 'rest_api_init', 'arc_account_routes' );
function arc_account_routes() {
    $ns = 'arcade/v1';
    $mine = array( 'permission_callback' => function () {
        if ( ! is_user_logged_in() ) { return arc_err( 'arc_out', 'Log in to your arcade account.', 401 ); }
        return arc_can() ? true : arc_err( 'arc_no', 'This account isn\'t an arcade account.', 403 );
    } );
    $open = array( 'permission_callback' => '__return_true' );

    register_rest_route( $ns, '/me', $mine + array( 'methods' => 'GET', 'callback' => function () {
        $u = wp_get_current_user();
        return array( 'id' => $u->ID, 'name' => $u->display_name, 'email' => $u->user_email, 'onBoards' => ! get_user_meta( $u->ID, 'arc_hide', true ),
            'playerOnly' => arc_player_only( $u->ID ), 'plan' => arc_plan_info( $u->ID ), 'scores' => arc_my_scores( $u->ID ) );
    } ) );

    // player name, on the boards or not, email, password
    register_rest_route( $ns, '/me', $mine + array( 'methods' => 'POST', 'callback' => function ( WP_REST_Request $r ) {
        $u = wp_get_current_user(); $ch = array( 'ID' => $u->ID );
        if ( $r->get_param( 'name' ) !== null ) {
            $name = arc_clean_name( $r->get_param( 'name' ) );
            if ( $name === '' ) { return arc_err( 'arc_name', 'Add a player name.', 400 ); }
            $ch['display_name'] = $name; $ch['nickname'] = $name;
        }
        if ( $r->get_param( 'onBoards' ) !== null && get_user_meta( $u->ID, 'arc_hide', true ) !== 'admin' ) {   // an administrator's choice stays
            if ( rest_sanitize_boolean( $r->get_param( 'onBoards' ) ) ) { delete_user_meta( $u->ID, 'arc_hide' ); } else { update_user_meta( $u->ID, 'arc_hide', 'self' ); }
        }
        $email = $r->get_param( 'email' ); $pass = $r->get_param( 'password' );
        if ( ( $email && $email !== $u->user_email ) || $pass ) {
            if ( ! wp_check_password( (string) $r->get_param( 'current' ), $u->user_pass, $u->ID ) ) { return arc_err( 'arc_pass', 'Your current password isn\'t right.', 403 ); }
            if ( $email && $email !== $u->user_email ) {
                if ( ! is_email( $email ) ) { return arc_err( 'arc_email', 'That email address doesn\'t look right.', 400 ); }
                if ( email_exists( $email ) ) { return arc_err( 'arc_email', 'Another account uses that email.', 409 ); }
                $ch['user_email'] = $email;
            }
            if ( $pass ) {
                if ( strlen( $pass ) < 8 ) { return arc_err( 'arc_short', 'Make the new password at least 8 characters.', 400 ); }
                $ch['user_pass'] = $pass;
            }
        }
        if ( count( $ch ) > 1 ) {
            $res = wp_update_user( $ch );
            if ( is_wp_error( $res ) ) { return arc_err( 'arc_acct', $res->get_error_message(), 400 ); }
            if ( ! empty( $ch['user_pass'] ) ) { wp_set_auth_cookie( $u->ID, true, is_ssl() ); }   // a new password signs out other log-ins; keep this one
        }
        return array( 'ok' => true, 'name' => get_userdata( $u->ID )->display_name, 'onBoards' => ! get_user_meta( $u->ID, 'arc_hide', true ) );
    } ) );

    // everything kept about this player, as one file
    register_rest_route( $ns, '/me/export', $mine + array( 'methods' => 'GET', 'callback' => function () {
        $u = wp_get_current_user();
        $out = array( 'voltasArcade' => 1, 'made' => gmdate( 'c' ), 'player' => $u->display_name, 'email' => $u->user_email,
            'joined' => $u->user_registered, 'onBoards' => ! get_user_meta( $u->ID, 'arc_hide', true ), 'scores' => arc_my_scores( $u->ID ) );
        return apply_filters( 'arc_export', $out, $u->ID );   // starmatic.php adds the player's Raeomatic skies
    } ) );

    // delete the account (arcade-only accounts), or only the saved scores (administrators and other accounts)
    register_rest_route( $ns, '/me', $mine + array( 'methods' => 'DELETE', 'callback' => function ( WP_REST_Request $r ) {
        $u = wp_get_current_user();
        if ( ! wp_check_password( (string) $r->get_param( 'current' ), $u->user_pass, $u->ID ) ) { return arc_err( 'arc_pass', 'Your password isn\'t right.', 403 ); }
        arc_forget_scores( $u->ID );
        if ( arc_player_only( $u->ID ) ) {
            require_once ABSPATH . 'wp-admin/includes/user.php';
            wp_logout();
            wp_delete_user( $u->ID );
            return array( 'deleted' => 'account' );
        }
        return array( 'deleted' => 'scores' );
    } ) );

    // sign-up: 0) birth month and year; 1) player name, email and the robot check → a code by email; 2) the code and a password → the account
    register_rest_route( $ns, '/join/age', $open + array( 'methods' => 'POST', 'callback' => 'arc_join_age' ) );
    register_rest_route( $ns, '/join/start', $open + array( 'methods' => 'POST', 'callback' => 'arc_join_start' ) );
    register_rest_route( $ns, '/join/finish', $open + array( 'methods' => 'POST', 'callback' => 'arc_join_finish' ) );
}

/* ------------------------------------------------------------------ */
/* sign-up with a real-person check                                    */
/* ------------------------------------------------------------------ */

/** Step 0: 13 or older gets a pass for the next step (good for 30 minutes); under 13 gets none. Nothing is stored. */
function arc_join_age( WP_REST_Request $r ) {
    if ( arc_settings()['open'] !== '1' ) { return arc_err( 'arc_closed', 'Sign-ups are closed for now.', 403 ); }
    $ok = arc_old_enough( $r->get_param( 'month' ), $r->get_param( 'year' ) );
    if ( $ok === null ) { return arc_err( 'arc_age', 'Pick your birth month and year.', 400 ); }
    if ( ! $ok ) { return array( 'kid' => true, 'kids' => arc_kids() ); }
    $t = time();
    return array( 'kid' => false, 'agePass' => $t . '.' . wp_hash( 'arc_age|' . $t ) );
}
function arc_age_pass_ok( $pass ) {
    if ( ! is_string( $pass ) || ! preg_match( '/^(\d{9,11})\.([a-f0-9]{32,64})$/', $pass, $m ) ) { return false; }
    return (int) $m[1] > time() - 30 * MINUTE_IN_SECONDS && hash_equals( wp_hash( 'arc_age|' . $m[1] ), $m[2] );
}
function arc_join_start( WP_REST_Request $r ) {
    if ( arc_settings()['open'] !== '1' ) { return arc_err( 'arc_closed', 'Sign-ups are closed for now.', 403 ); }
    if ( ! arc_age_pass_ok( $r->get_param( 'agePass' ) ) ) { return arc_err( 'arc_age', 'Start again from the first step.', 400 ); }
    $ip = arc_ip();
    // a robot fills the hidden "website" box, or sends the form the moment it opens
    if ( (string) $r->get_param( 'website' ) !== '' || (int) $r->get_param( 'took' ) < 2500 ) { return arc_err( 'arc_bot', 'That didn\'t go through. Wait a moment and try again.', 400 ); }
    if ( ! arc_limit( 'join-ip-' . $ip, 8, HOUR_IN_SECONDS ) ) { return arc_err( 'arc_slow', 'Too many sign-ups from here. Try again in an hour.', 429 ); }
    $name = arc_clean_name( $r->get_param( 'name' ) );
    $email = trim( (string) $r->get_param( 'email' ) );
    if ( $name === '' ) { return arc_err( 'arc_name', 'Add a player name (a nickname is great).', 400 ); }
    if ( ! is_email( $email ) ) { return arc_err( 'arc_email', 'That email address doesn\'t look right.', 400 ); }
    if ( ! arc_turnstile_ok( $r->get_param( 'captcha' ) ) ) { return arc_err( 'arc_captcha', 'We couldn\'t check that you\'re a person. Reload the page and try again.', 400 ); }
    if ( email_exists( $email ) ) { return arc_err( 'arc_taken', 'There\'s already an account with that email. Log in instead, or reset your password.', 409 ); }
    if ( ! arc_limit( 'join-mail-' . strtolower( $email ), 4, HOUR_IN_SECONDS ) ) { return arc_err( 'arc_slow', 'We\'ve sent several codes to that address. Check your email, or try again in an hour.', 429 ); }
    $code = str_pad( (string) random_int( 0, 999999 ), 6, '0', STR_PAD_LEFT );
    $id = wp_generate_password( 24, false );
    set_transient( 'arc_join_' . $id, array( 'name' => $name, 'email' => $email, 'code' => wp_hash( $code ), 'tries' => 0 ), 30 * MINUTE_IN_SECONDS );
    $sent = wp_mail( $email, 'Your Volta\'s Arcade code: ' . $code,
        "Hi " . $name . ",\n\nYour Volta's Arcade code is " . $code . "\n\nType it on the sign-up page to finish making your account. It works for 30 minutes.\n\n"
        . "If you didn't ask for this, you can ignore this email.\n\nVolta's Arcade\n" . arc_home() . "\n" );
    if ( ! $sent && ! defined( 'ARC_TEST_MAIL' ) ) { delete_transient( 'arc_join_' . $id ); return arc_err( 'arc_mail', 'We couldn\'t send the email. Try again in a few minutes.', 500 ); }
    return array( 'pending' => $id, 'email' => $email );
}
function arc_join_finish( WP_REST_Request $r ) {
    $id = preg_replace( '/[^A-Za-z0-9]/', '', (string) $r->get_param( 'pending' ) );
    $j = $id ? get_transient( 'arc_join_' . $id ) : false;
    if ( ! is_array( $j ) ) { return arc_err( 'arc_late', 'That code has run out. Start again to get a new one.', 410 ); }
    if ( $j['tries'] >= 5 ) { delete_transient( 'arc_join_' . $id ); return arc_err( 'arc_late', 'Too many wrong codes. Start again to get a new one.', 410 ); }
    $code = preg_replace( '/\D/', '', (string) $r->get_param( 'code' ) );
    if ( ! hash_equals( $j['code'], wp_hash( $code ) ) ) {
        $j['tries']++; set_transient( 'arc_join_' . $id, $j, 30 * MINUTE_IN_SECONDS );
        return arc_err( 'arc_code', 'That code isn\'t right. Check the email we sent to ' . $j['email'] . '.', 400 );
    }
    $pass = (string) $r->get_param( 'password' );
    if ( strlen( $pass ) < 8 ) { return arc_err( 'arc_short', 'Make your password at least 8 characters.', 400 ); }
    if ( email_exists( $j['email'] ) ) { delete_transient( 'arc_join_' . $id ); return arc_err( 'arc_taken', 'There\'s already an account with that email. Log in instead.', 409 ); }
    $base = sanitize_user( strtolower( strstr( $j['email'], '@', true ) ), true ) ?: 'player';
    $login = $base; $n = 1;
    while ( username_exists( $login ) ) { $login = $base . ( ++$n ); }
    $uid = wp_insert_user( array( 'user_login' => $login, 'user_email' => $j['email'], 'user_pass' => $pass, 'display_name' => $j['name'], 'nickname' => $j['name'], 'role' => 'arcade_player' ) );
    if ( is_wp_error( $uid ) ) { return arc_err( 'arc_acct', $uid->get_error_message(), 400 ); }
    delete_transient( 'arc_join_' . $id );
    update_user_meta( $uid, 'arc_joined', time() );
    update_user_meta( $uid, 'arc_13plus', 1 );   // they said they were 13 or older; their birth month and year aren't kept
    wp_set_current_user( $uid );
    wp_set_auth_cookie( $uid, true, is_ssl() );
    $next = (string) $r->get_param( 'next' );
    return array( 'ok' => true, 'next' => $next && wp_validate_redirect( $next, false ) ? $next : arc_url( 'account' ) );
}
