<?php
/**
 * Raeomatic on the arcade: skies saved to arcade accounts.
 *
 * Raeomatic (the learning game with Starla) is played at arcade.voltarae.com/starmatic/. Its files come from
 * the voltarae/starmatic repo each time the arcade deploys (tools/build_starmatic.py). An arcade player can
 * keep their skies in their arcade account and open them on any device. Every arcade account can, and so can
 * administrators.
 *
 * Built like the Raeomatic accounts on voltarae.com (themes/volta/starmatic/ in voltarae/voltarae.com), so the
 * game needs no changes:
 *   - Each sky is a private "Raeomatic sky" post (its owner, name, version) and a JSON file in a folder outside
 *     the public web folder (~/arcade-starmatic-saves on DreamHost), with the last 15 versions in history/.
 *   - Connecting: the game goes to /starmatic-link/starmatic/connect/ (a small page that forwards to
 *     /index.php?arcade=skylink). After the player logs in with their arcade account and says yes, the game
 *     gets a device pass (a long random key) in the address. It sends the pass in the X-Starmatic-Token header.
 *     Only a hash of the pass is kept, and the player can sign any device out from their account page.
 *   - The API is /index.php?rest_route=/starmatic/v1/ (the game asks for /wp-json/starmatic/v1/; a few lines
 *     added to the game's page send it here, which works whatever the permalink setting).
 *   - Deleting an arcade account deletes its skies. "Download my data" includes them.
 *
 * Nothing about payments is here: the game's "Support Raeomatic" link goes to voltarae.com.
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }

const ARCSTM_KEEP_VERSIONS = 15;
const ARCSTM_MAX_BYTES     = 12 * 1024 * 1024;   // one sky as JSON (snack pictures make it big)
const ARCSTM_MAX_SKIES     = 12;                 // skies per player when a plan doesn't say (plans.php sets it per plan)
const ARCSTM_MAX_DEVICES   = 20;                 // device passes per player

/** Where the game is played: arcade.voltarae.com/starmatic/ */
function arcstm_game_url() { return home_url( '/starmatic/' ); }
/**
 * Copies of the game that may connect to arcade accounts: the arcade's own, the stand-alone one on GitHub Pages
 * (voltarae.github.io/raeomatic/, and its old address voltarae.github.io/starmatic/ while it still forwards),
 * and any listed in Settings → Arcade. $all false leaves out the Settings list.
 */
function arcstm_games( $all = true ) {
    $games = array( arcstm_game_url(), 'https://raeomatic.com/', 'https://www.raeomatic.com/', 'https://voltarae.github.io/raeomatic/', 'https://voltarae.github.io/starmatic/' );
    if ( $all ) { $games = array_merge( $games, array_filter( explode( "\n", (string) arc_settings()['games'] ) ) ); }
    return array_values( array_unique( apply_filters( 'arcstm_games', $games ) ) );
}
/** May a device pass go back to this address? Only a copy of the game listed above. */
function arcstm_return_ok( $url ) {
    if ( ! is_string( $url ) || preg_match( '/[\s<>"\'\\\\]/', $url ) ) { return false; }
    foreach ( arcstm_games() as $g ) { if ( $g !== '' && strpos( $url, $g ) === 0 ) { return true; } }
    return false;
}
/** How many skies this player can keep: set by their plan (Free: 12). */
function arcstm_max_skies( $uid ) { return function_exists( 'arc_plan_limit' ) ? arc_plan_limit( $uid, 'starmaticSkies', ARCSTM_MAX_SKIES ) : ARCSTM_MAX_SKIES; }
function arcstm_err( $code, $msg, $status ) { return new WP_Error( $code, $msg, array( 'status' => $status ) ); }

/* ------------------------------------------------------------------ */
/* device passes                                                       */
/* ------------------------------------------------------------------ */

function arcstm_hash( $secret ) { return hash_hmac( 'sha256', $secret, wp_salt( 'auth' ) ); }
function arcstm_devices( $uid ) { $l = get_user_meta( $uid, 'arcstm_devices', true ); return is_array( $l ) ? $l : array(); }
/** A new pass for this account: "<user id>.<id>.<random>". Only its hash is kept. */
function arcstm_token_new( $uid, $label ) {
    $list = arcstm_devices( $uid );
    usort( $list, function ( $a, $b ) { return ( $b['used'] ?? 0 ) <=> ( $a['used'] ?? 0 ); } );
    $list = array_slice( $list, 0, ARCSTM_MAX_DEVICES - 1 );   // the longest-unused pass makes room
    $secret = bin2hex( random_bytes( 24 ) );
    $id = bin2hex( random_bytes( 4 ) );
    $label = trim( preg_replace( '/[^\p{L}\p{N} .,()\/-]/u', '', (string) $label ) );
    $list[] = array( 'id' => $id, 'hash' => arcstm_hash( $secret ), 'label' => mb_substr( $label !== '' ? $label : 'A device', 0, 60 ), 'made' => time(), 'used' => time() );
    update_user_meta( $uid, 'arcstm_devices', $list );
    return $uid . '.' . $id . '.' . $secret;
}
/** The account a pass belongs to, or 0. */
function arcstm_token_user( $token ) {
    if ( ! is_string( $token ) || ! preg_match( '/^(\d+)\.([0-9a-f]{8})\.([0-9a-f]{48})$/', $token, $m ) ) { return 0; }
    $uid = (int) $m[1];
    if ( ! arc_can( $uid ) ) { return 0; }
    $list = arcstm_devices( $uid );
    $want = arcstm_hash( $m[3] );
    foreach ( $list as $i => $d ) {
        if ( ( $d['id'] ?? '' ) === $m[2] && hash_equals( (string) ( $d['hash'] ?? '' ), $want ) ) {
            if ( time() - (int) ( $d['used'] ?? 0 ) > 3600 ) { $list[ $i ]['used'] = time(); update_user_meta( $uid, 'arcstm_devices', $list ); }
            $GLOBALS['arcstm_device'] = $m[2];
            return $uid;
        }
    }
    return 0;
}
function arcstm_is_api_request() {
    $route = isset( $_GET['rest_route'] ) ? (string) $_GET['rest_route'] : '';
    $uri = isset( $_SERVER['REQUEST_URI'] ) ? (string) $_SERVER['REQUEST_URI'] : '';
    return strpos( $route, '/starmatic/v1' ) === 0 || strpos( $uri, '/wp-json/starmatic/v1' ) !== false;
}
/* A request to the Raeomatic API with a pass is that player, whatever cookies came along. */
add_filter( 'determine_current_user', function ( $uid ) {
    if ( ! arcstm_is_api_request() || empty( $_SERVER['HTTP_X_STARMATIC_TOKEN'] ) ) { return $uid; }
    $GLOBALS['arcstm_token_tried'] = true;
    $t = arcstm_token_user( wp_unslash( $_SERVER['HTTP_X_STARMATIC_TOKEN'] ) );
    return $t ? $t : 0;
}, 30 );
/* Copies of the game on other sites (GitHub Pages, Settings → Arcade) send the pass in this header. */
add_filter( 'rest_allowed_cors_headers', function ( $h ) { $h[] = 'X-Starmatic-Token'; return $h; } );
/* The pass replaces the cookie check (no X-WP-Nonce needed with it). */
add_filter( 'rest_authentication_errors', function ( $result ) {
    if ( ! empty( $GLOBALS['arcstm_token_tried'] ) ) { return get_current_user_id() ? true : $result; }
    return $result;
}, 200 );

/* ------------------------------------------------------------------ */
/* skies: a private post each, with the JSON in files                  */
/* ------------------------------------------------------------------ */

add_action( 'init', function () {
    $admin = 'manage_options';
    register_post_type( 'arcstm_sky', array(
        'labels'       => array( 'name' => 'Raeomatic skies', 'singular_name' => 'Raeomatic sky', 'menu_name' => 'Raeomatic skies' ),
        'public'       => false, 'show_ui' => true, 'show_in_menu' => true, 'show_in_rest' => false,
        'menu_icon'    => 'dashicons-star-filled', 'supports' => array( 'title', 'author' ), 'map_meta_cap' => false,
        'capabilities' => array( 'edit_post' => $admin, 'read_post' => $admin, 'delete_post' => $admin, 'edit_posts' => $admin,
            'edit_others_posts' => $admin, 'publish_posts' => $admin, 'read_private_posts' => $admin, 'delete_posts' => $admin,
            'delete_others_posts' => $admin, 'delete_private_posts' => $admin, 'edit_private_posts' => $admin,
            'delete_published_posts' => $admin, 'edit_published_posts' => $admin, 'create_posts' => 'do_not_allow' ),
    ) );
} );

/** The saves folder: beside the web folder, never inside it. Its own name, so it never meets voltarae.com's saves. */
function arcstm_dir() {
    static $dir = null;
    if ( $dir !== null ) { return $dir; }
    if ( defined( 'ARC_STARMATIC_DIR' ) ) { $dir = rtrim( ARC_STARMATIC_DIR, '/' ); }
    else {
        $outside = dirname( rtrim( ABSPATH, '/' ) ) . '/arcade-starmatic-saves';   // DreamHost: /home/<user>/arcade-starmatic-saves
        if ( is_dir( $outside ) || @wp_mkdir_p( $outside ) ) { $dir = $outside; }
        else { $up = wp_get_upload_dir(); $dir = trailingslashit( $up['basedir'] ) . 'arcade-starmatic-saves'; }
    }
    if ( ! is_dir( $dir ) ) { wp_mkdir_p( $dir ); }
    if ( ! file_exists( $dir . '/.htaccess' ) ) {
        @file_put_contents( $dir . '/.htaccess', "Require all denied\nDeny from all\n" );
        @file_put_contents( $dir . '/index.php', "<?php // Silence.\n" );
    }
    return $dir;
}
function arcstm_sky_file( $p ) { return arcstm_dir() . '/user-' . intval( $p->post_author ) . '/sky-' . intval( $p->ID ) . '.json'; }
function arcstm_write( $path, $bytes ) {
    wp_mkdir_p( dirname( $path ) );
    $tmp = $path . '.' . wp_generate_password( 6, false ) . '.tmp';
    if ( @file_put_contents( $tmp, $bytes ) === false ) { return false; }
    if ( ! @rename( $tmp, $path ) ) { @unlink( $tmp ); return false; }
    return true;
}
/** Is this a sky the game made? (an object with a galaxies list, or the goalGalaxy mark) */
function arcstm_sky_ok( $d ) {
    return is_array( $d ) && ( isset( $d['goalGalaxy'] ) || ( isset( $d['galaxies'] ) && is_array( $d['galaxies'] ) ) ) && ( ! isset( $d['galaxies'] ) || is_array( $d['galaxies'] ) );
}
function arcstm_orbit_name( $s ) { return mb_substr( trim( preg_replace( '/[\x00-\x1f<>]/u', '', (string) $s ) ), 0, 24 ); }

function arcstm_posts( $uid ) {
    return get_posts( array( 'post_type' => 'arcstm_sky', 'post_status' => 'private', 'author' => $uid, 'posts_per_page' => -1, 'orderby' => 'modified', 'order' => 'DESC', 'suppress_filters' => true ) );
}
function arcstm_sky_post( $id, $uid = 0 ) {
    $uid = $uid ? $uid : get_current_user_id();
    $p = get_post( (int) $id );
    if ( ! $p || $p->post_type !== 'arcstm_sky' || $p->post_status === 'trash' || (int) $p->post_author !== (int) $uid ) { return null; }
    return $p;
}
function arcstm_sky_data( $p ) {
    $f = arcstm_sky_file( $p );
    $d = is_readable( $f ) ? json_decode( (string) file_get_contents( $f ), true ) : null;
    return is_array( $d ) ? $d : array( 'goalGalaxy' => 1, 'galaxies' => array() );
}
function arcstm_summary( $p ) {
    $m = get_post_meta( $p->ID, '_arcstm', true ); $m = is_array( $m ) ? $m : array();
    return array( 'id' => $p->ID, 'title' => $p->post_title, 'rev' => (int) ( $m['rev'] ?? 0 ), 'updated' => (int) ( $m['at'] ?? 0 ),
        'device' => (string) ( $m['device'] ?? '' ), 'size' => (int) ( $m['size'] ?? 0 ), 'orbit' => (string) ( $m['orbit'] ?? '' ),
        'goal' => (string) ( $m['goal'] ?? '' ), 'galaxies' => (int) ( $m['galaxies'] ?? 0 ), 'snacks' => (int) ( $m['snacks'] ?? 0 ),
        'level' => (int) ( $m['orbitXp'] ?? 0 ) );
}
function arcstm_list( $uid ) { return array_map( 'arcstm_summary', arcstm_posts( $uid ) ); }
function arcstm_device_label( $uid ) {
    $id = $GLOBALS['arcstm_device'] ?? '';
    if ( ! $id ) { return 'Account page'; }
    foreach ( arcstm_devices( $uid ) as $d ) { if ( ( $d['id'] ?? '' ) === $id ) { return (string) $d['label']; } }
    return '';
}
/** Make $data the sky's current version. The one it replaces goes into history/ (the last 15 are kept). */
function arcstm_put( $p, $data, $why = '' ) {
    if ( is_array( $data ) && ! isset( $data['goalGalaxy'] ) ) { $data = array( 'goalGalaxy' => 1 ) + $data; }
    $bytes = wp_json_encode( $data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES );
    if ( $bytes === false ) { return arcstm_err( 'stm_bad', 'That sky could not be read.', 400 ); }
    if ( strlen( $bytes ) > ARCSTM_MAX_BYTES ) { return arcstm_err( 'stm_big', 'That sky is too big to keep here (pictures make it big).', 413 ); }
    $m = get_post_meta( $p->ID, '_arcstm', true ); $m = is_array( $m ) ? $m : array();
    $file = arcstm_sky_file( $p );
    if ( file_exists( $file ) ) {
        $hist = dirname( $file ) . '/history';
        wp_mkdir_p( $hist );
        @rename( $file, sprintf( '%s/sky-%d-%06d-%d.json', $hist, $p->ID, (int) ( $m['rev'] ?? 0 ), (int) ( $m['at'] ?? time() ) ) );
        $old = glob( sprintf( '%s/sky-%d-*.json', $hist, $p->ID ) ) ?: array();
        sort( $old );
        while ( count( $old ) > ARCSTM_KEEP_VERSIONS ) { @unlink( array_shift( $old ) ); }
    }
    if ( ! arcstm_write( $file, $bytes ) ) { return arcstm_err( 'stm_disk', 'The sky could not be saved on the server. Your work is still on your device.', 500 ); }
    $orbit = is_array( $data['orbit'] ?? null ) ? $data['orbit'] : array();
    $m = array( 'rev' => (int) ( $m['rev'] ?? 0 ) + 1, 'at' => time(), 'size' => strlen( $bytes ), 'device' => arcstm_device_label( (int) $p->post_author ),
        'why' => $why, 'orbit' => arcstm_orbit_name( $orbit['name'] ?? '' ), 'orbitXp' => (int) ( $orbit['xp'] ?? 0 ),
        'goal' => mb_substr( (string) ( $data['goal']['title'] ?? '' ), 0, 120 ),
        'galaxies' => is_array( $data['galaxies'] ?? null ) ? count( $data['galaxies'] ) : 0,
        'snacks' => is_array( $data['snacks'] ?? null ) ? count( $data['snacks'] ) : 0 );
    update_post_meta( $p->ID, '_arcstm', $m );
    wp_update_post( array( 'ID' => $p->ID ) );   // its modified time
    return $m;
}
function arcstm_new_sky( $uid, $title, $data ) {
    $max = arcstm_max_skies( $uid );
    if ( count( arcstm_posts( $uid ) ) >= $max ) { return arcstm_err( 'stm_many', 'You have ' . $max . ' skies already. Delete one on your arcade account page to make room.', 409 ); }
    $title = trim( sanitize_text_field( (string) $title ) );
    if ( $title === '' ) { $title = trim( (string) ( $data['goal']['title'] ?? '' ) ) ?: 'My sky'; }
    $id = wp_insert_post( array( 'post_type' => 'arcstm_sky', 'post_status' => 'private', 'post_author' => $uid, 'post_title' => mb_substr( $title, 0, 80 ) ), true );
    if ( is_wp_error( $id ) ) { return $id; }
    $p = get_post( $id );
    $r = arcstm_put( $p, $data, 'Made' );
    if ( is_wp_error( $r ) ) { wp_delete_post( $id, true ); return $r; }
    return get_post( $id );
}
function arcstm_delete_sky( $p ) {
    $file = arcstm_sky_file( $p );
    foreach ( array_merge( array( $file ), glob( sprintf( '%s/history/sky-%d-*.json', dirname( $file ), $p->ID ) ) ?: array() ) as $f ) { @unlink( $f ); }
    wp_delete_post( $p->ID, true );
}
/* When an account is deleted (by its player on the account page, or in wp-admin), its skies and passes go too. */
function arcstm_forget_user( $uid ) {
    foreach ( get_posts( array( 'post_type' => 'arcstm_sky', 'post_status' => 'any', 'author' => $uid, 'posts_per_page' => -1 ) ) as $p ) { arcstm_delete_sky( $p ); }
    delete_user_meta( $uid, 'arcstm_devices' );
}
add_action( 'delete_user', 'arcstm_forget_user' );
/* "Download my data" on the account page: every sky in full. */
add_filter( 'arc_export', function ( $out, $uid ) {
    $skies = array();
    foreach ( arcstm_posts( $uid ) as $p ) { $skies[] = array( 'title' => $p->post_title, 'sky' => arcstm_sky_data( $p ) ); }
    $out['starmaticSkies'] = $skies;
    return $out;
}, 10, 2 );

/* ------------------------------------------------------------------ */
/* the API the game uses                                               */
/* ------------------------------------------------------------------ */

add_action( 'rest_api_init', function () {
    $ns = 'starmatic/v1';
    $mine = array( 'permission_callback' => function () {
        if ( ! is_user_logged_in() ) { return arcstm_err( 'stm_out', 'Log in to your arcade account.', 401 ); }
        return arc_can() ? true : arcstm_err( 'stm_no', 'This account isn\'t an arcade account.', 403 );
    } );
    $sky = '/skies/(?P<id>\d+)';
    $gone = function () { return arcstm_err( 'stm_gone', 'That sky isn\'t in your account.', 404 ); };

    register_rest_route( $ns, '/me', $mine + array( 'methods' => 'GET', 'callback' => function () {
        $u = wp_get_current_user();
        return array( 'id' => $u->ID, 'name' => $u->display_name, 'skies' => arcstm_list( $u->ID ), 'game' => arcstm_game_url(), 'maxSkies' => arcstm_max_skies( $u->ID ),
            'plan' => function_exists( 'arc_plan_info' ) ? arc_plan_info( $u->ID ) : null );
    } ) );
    register_rest_route( $ns, '/skies', $mine + array( 'methods' => 'GET', 'callback' => function () { return arcstm_list( get_current_user_id() ); } ) );
    register_rest_route( $ns, '/skies', $mine + array( 'methods' => 'POST', 'callback' => function ( WP_REST_Request $r ) {
        $data = $r->get_param( 'data' );
        if ( is_string( $data ) ) { $data = json_decode( $data, true ); }
        if ( ! arcstm_sky_ok( $data ) ) { return arcstm_err( 'stm_bad', 'That isn\'t a Raeomatic sky file.', 400 ); }
        $p = arcstm_new_sky( get_current_user_id(), $r->get_param( 'title' ), $data );
        if ( is_wp_error( $p ) ) { return $p; }
        return new WP_REST_Response( arcstm_summary( $p ) + array( 'data' => arcstm_sky_data( $p ) ), 201 );
    } ) );
    register_rest_route( $ns, $sky, $mine + array( 'methods' => 'GET', 'callback' => function ( WP_REST_Request $r ) use ( $gone ) {
        $p = arcstm_sky_post( $r['id'] ); if ( ! $p ) { return $gone(); }
        return $r->get_param( 'meta' ) ? arcstm_summary( $p ) : arcstm_summary( $p ) + array( 'data' => arcstm_sky_data( $p ) );
    } ) );
    // save: base is the version this copy started from. Another device saved since? 409, with the account's copy.
    register_rest_route( $ns, $sky, $mine + array( 'methods' => 'PUT', 'callback' => function ( WP_REST_Request $r ) use ( $gone ) {
        $p = arcstm_sky_post( $r['id'] ); if ( ! $p ) { return $gone(); }
        $data = $r->get_param( 'data' );
        if ( ! arcstm_sky_ok( $data ) ) { return arcstm_err( 'stm_bad', 'That isn\'t a Raeomatic sky.', 400 ); }
        $now = arcstm_summary( $p );
        if ( (int) $r->get_param( 'base' ) !== $now['rev'] ) {
            return new WP_REST_Response( array( 'code' => 'stm_clash', 'message' => 'This sky was changed on another device.', 'sky' => $now + array( 'data' => arcstm_sky_data( $p ) ) ), 409 );
        }
        $m = arcstm_put( $p, $data, (string) $r->get_param( 'why' ) );
        if ( is_wp_error( $m ) ) { return $m; }
        return arcstm_summary( get_post( $p->ID ) );
    } ) );
    register_rest_route( $ns, $sky, $mine + array( 'methods' => 'DELETE', 'callback' => function ( WP_REST_Request $r ) use ( $gone ) {
        $p = arcstm_sky_post( $r['id'] ); if ( ! $p ) { return $gone(); }
        arcstm_delete_sky( $p );
        return array( 'deleted' => true );
    } ) );
    // devices with a pass
    register_rest_route( $ns, '/devices', $mine + array( 'methods' => 'GET', 'callback' => function () {
        $out = array();
        foreach ( arcstm_devices( get_current_user_id() ) as $d ) {
            if ( is_array( $d ) ) { $out[] = array( 'id' => $d['id'], 'label' => $d['label'], 'made' => (int) $d['made'], 'used' => (int) $d['used'], 'this' => ( $GLOBALS['arcstm_device'] ?? '' ) === $d['id'] ); }
        }
        return $out;
    } ) );
    register_rest_route( $ns, '/devices/(?P<dev>[0-9a-f]{8}|all)', $mine + array( 'methods' => 'DELETE', 'callback' => function ( WP_REST_Request $r ) {
        $uid = get_current_user_id();
        $list = $r['dev'] === 'all' ? array() : array_values( array_filter( arcstm_devices( $uid ), function ( $d ) use ( $r ) { return ( $d['id'] ?? '' ) !== $r['dev']; } ) );
        update_user_meta( $uid, 'arcstm_devices', $list );
        return array( 'ok' => true );
    } ) );
} );

/* ------------------------------------------------------------------ */
/* connect the game on this device: /index.php?arcade=skylink          */
/* ------------------------------------------------------------------ */

add_action( 'init', function () {
    if ( ( $_GET['arcade'] ?? '' ) !== 'skylink' ) { return; }
    nocache_headers();
    header( 'X-Frame-Options: DENY' );
    header( 'Referrer-Policy: same-origin' );
    arcstm_page_connect();
    exit;
}, 1 );

function arcstm_page_connect() {
    $ret = isset( $_REQUEST['return'] ) ? wp_unslash( (string) $_REQUEST['return'] ) : '';
    $state = preg_replace( '/[^A-Za-z0-9]/', '', (string) ( $_REQUEST['state'] ?? '' ) );
    $device = sanitize_text_field( wp_unslash( (string) ( $_REQUEST['device'] ?? '' ) ) );
    if ( ! arcstm_return_ok( $ret ) || $state === '' || strlen( $state ) > 64 ) {
        arc_shell( 'Connect Raeomatic', '<div class="card"><h1>That link doesn\'t work</h1><p>Open Raeomatic and choose <b>Save → Raeomatic account</b> to connect from there.</p><p><a class="btn go" href="' . esc_url( arcstm_game_url() ) . '">Open Raeomatic</a></p></div>' );
        return;
    }
    $here = add_query_arg( array( 'arcade' => 'skylink', 'return' => rawurlencode( $ret ), 'state' => $state, 'device' => rawurlencode( $device ) ), home_url( '/index.php' ) );
    if ( ! is_user_logged_in() ) { wp_safe_redirect( arc_url( 'login', array( 'next' => $here ) ) ); return; }
    $u = wp_get_current_user();
    if ( ! arc_can( $u->ID ) ) {
        arc_shell( 'Connect Raeomatic', '<div class="card"><h1>Not an arcade account</h1><p>This WordPress account can\'t keep Raeomatic skies. <a href="' . esc_url( arc_url( 'logout', array( '_wpnonce' => wp_create_nonce( 'arc_logout' ), 'next' => $here ) ) ) . '">Log out</a> and log in with an arcade account.</p></div>' );
        return;
    }
    if ( ( $_SERVER['REQUEST_METHOD'] ?? 'GET' ) === 'POST' && wp_verify_nonce( $_POST['n'] ?? '', 'arcstm_connect' ) ) {
        $token = arcstm_token_new( $u->ID, $device );
        $to = strtok( $ret, '#' ) . '#' . http_build_query( array( 'stm_token' => $token, 'stm_state' => $state, 'stm_name' => $u->display_name ), '', '&', PHP_QUERY_RFC3986 );
        wp_redirect( $to, 303 );
        return;
    }
    $body = '<form class="card" method="post"><h1>Connect Raeomatic?</h1>'
        . '<p>You\'re logged in to Volta\'s Arcade as <b>' . esc_html( $u->display_name ) . '</b>.</p>'
        . '<p>Raeomatic on <b>' . esc_html( $device !== '' ? $device : 'this device' ) . '</b> will save your skies to your arcade account, so they open on any device. You can sign a device out any time from your account page.</p>'
        . '<input type="hidden" name="n" value="' . esc_attr( wp_create_nonce( 'arcstm_connect' ) ) . '">'
        . '<input type="hidden" name="return" value="' . esc_attr( $ret ) . '"><input type="hidden" name="state" value="' . esc_attr( $state ) . '"><input type="hidden" name="device" value="' . esc_attr( $device ) . '">'
        . '<button class="go" type="submit" id="c-go">Connect</button><a class="btn" href="' . esc_url( $ret ) . '">Not now</a>'
        . '<p class="hint">Not you? <a href="' . esc_url( arc_url( 'logout', array( '_wpnonce' => wp_create_nonce( 'arc_logout' ), 'next' => $here ) ) ) . '">Log out</a></p></form>';
    arc_shell( 'Connect Raeomatic', $body );
}

/* ------------------------------------------------------------------ */
/* the Raeomatic part of the arcade account page                       */
/* ------------------------------------------------------------------ */

function arcstm_when( $t ) { return $t ? wp_date( get_option( 'date_format' ) . ' ' . get_option( 'time_format' ), (int) $t ) : ''; }

add_filter( 'arc_account_sections', function ( $html, $u ) {
    $skies = arcstm_list( $u->ID ); $devs = arcstm_devices( $u->ID );
    $out = '<h2 id="starmatic">Raeomatic skies</h2>';
    if ( ! $skies ) {
        $out .= '<p>No skies saved yet. In <a href="' . esc_url( arcstm_game_url() ) . '">Raeomatic</a>, choose <b>Save → Raeomatic account</b> to keep your sky here.</p>';
    } else {
        $out .= '<ul class="stm-list">';
        foreach ( $skies as $s ) {
            $out .= '<li><b>' . esc_html( $s['title'] ) . '</b><br><span class="hint">' . intval( $s['galaxies'] ) . ' galax' . ( $s['galaxies'] === 1 ? 'y' : 'ies' )
                . ( $s['updated'] ? ' · saved ' . esc_html( arcstm_when( $s['updated'] ) ) : '' ) . ( $s['device'] ? ' from ' . esc_html( $s['device'] ) : '' ) . '</span><br>'
                . '<a class="btn go" href="' . esc_url( add_query_arg( 'stm_sky', $s['id'], arcstm_game_url() ) ) . '">Play<span class="hp"> ' . esc_html( $s['title'] ) . '</span></a>'
                . '<button type="button" class="danger" data-stm-del="' . intval( $s['id'] ) . '" data-stm-title="' . esc_attr( $s['title'] ) . '">Delete<span class="hp"> ' . esc_html( $s['title'] ) . '</span></button></li>';
        }
        $out .= '</ul>';
    }
    if ( $devs ) {
        $out .= '<h2>Devices connected to Raeomatic</h2><p class="hint">Sign out a device you don\'t use, or that isn\'t yours.</p><ul class="stm-list">';
        foreach ( $devs as $d ) {
            $out .= '<li>' . esc_html( $d['label'] ?? 'A device' ) . '<br><span class="hint">last used ' . esc_html( arcstm_when( $d['used'] ?? 0 ) ) . '</span><br>'
                . '<button type="button" data-stm-out="' . esc_attr( $d['id'] ?? '' ) . '">Sign out<span class="hp"> ' . esc_html( $d['label'] ?? 'this device' ) . '</span></button></li>';
        }
        $out .= '</ul>' . ( count( $devs ) > 1 ? '<p><button type="button" data-stm-out="all">Sign out every device</button></p>' : '' );
    }
    $cfg = array( 'api' => add_query_arg( 'rest_route', '/starmatic/v1/', home_url( '/index.php' ) ), 'nonce' => wp_create_nonce( 'wp_rest' ) );
    $out .= '<style>.stm-list{list-style:none;padding:0;margin:0}.stm-list li{border-bottom:2px solid var(--line);padding:.6rem 0}.stm-list .btn,.stm-list button{margin-top:.6rem}</style>'
        . '<script>(function(){var C=' . wp_json_encode( $cfg ) . ';'
        . 'function api(m,p){return fetch(C.api+p,{method:m,credentials:"same-origin",headers:{"X-WP-Nonce":C.nonce}}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j&&j.message||"Something went wrong. Try again.");return j;});});}'
        . 'function say(m,k){var e=document.getElementById("msg");if(!e)return;e.className="msg "+(k||"");e.textContent=m;e.scrollIntoView({block:"nearest"});}'
        . 'document.addEventListener("click",function(e){var b=e.target.closest("[data-stm-del],[data-stm-out]");if(!b)return;'
        . 'if(b.dataset.stmDel){if(!confirm("Delete the sky “"+b.dataset.stmTitle+"” from your account? Copies saved on your devices stay there."))return;b.disabled=true;api("DELETE","skies/"+b.dataset.stmDel).then(function(){say("The sky is deleted.","good");setTimeout(function(){location.reload();},700);}).catch(function(x){b.disabled=false;say(x.message,"bad");});}'
        . 'else{b.disabled=true;api("DELETE","devices/"+b.dataset.stmOut).then(function(){say("Signed out.","good");setTimeout(function(){location.reload();},700);}).catch(function(x){b.disabled=false;say(x.message,"bad");});}});'
        . '})();</script>';
    return $html . $out;
}, 10, 2 );
