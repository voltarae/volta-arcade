<?php
/**
 * Shared pets: pixel pets that visitors make in a rescue's Pixel Studio and send to Volta's Arcade.
 *
 * Many of the people who send them are children, so:
 *   - Only the picture is taken, plus the name of the look it started from (like "cat-calico") and which rescue's
 *     site it came from. There is no box for a name, an email or a message, and anything else sent is ignored.
 *   - The picture is decoded and drawn again here, so nothing hidden in the file is kept.
 *   - Nothing is public until Volta approves it under Shared pets in the dashboard. Until then the picture has
 *     no public address at all: it's kept in the database, not in the uploads folder.
 *
 * Approved pets show at /shared-pets/ (or /index.php?arcade=shared-pets) and in a row on the arcade's front page.
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }

const ASP_SLUG  = 'shared-pets';
const ASP_TYPE  = 'arcade_shared_pet';
const ASP_SIZES = array( 16, 24, 32, 48, 64, 128 );   // the sizes Pixel Studio makes
const ASP_MAX   = 120000;                             // bytes in one picture; a 128 pixel one is usually under 40,000
const ASP_PAGE  = 48;                                 // pets on one page
const ASP_QUEUE = 500;                                // most pets waiting at once

function asp_statuses() { return array( 'new' => 'Waiting', 'shown' => 'In the arcade', 'declined' => 'Declined' ); }

/** The sites whose visitors can send pets: address => the rescue's name. */
function asp_sites() {
    return apply_filters( 'asp_sites', array(
        'https://www.thepurrground.org' => 'The Purrground',
        'https://thepurrground.org'     => 'The Purrground',
    ) );
}
function asp_open() { return get_option( 'asp_open', '1' ) === '1'; }
function asp_url( $page = 1 ) {
    $url = get_option( 'permalink_structure' ) ? home_url( '/' . ASP_SLUG . '/' ) : add_query_arg( 'arcade', ASP_SLUG, home_url( '/index.php' ) );
    return $page > 1 ? add_query_arg( 'show', (int) $page, $url ) : $url;
}
function asp_img_url( $id ) { return add_query_arg( array( 'arcade' => 'shared-pet', 'pet' => (int) $id ), home_url( '/index.php' ) ); }

add_action( 'init', function () {
    register_post_type( ASP_TYPE, array(
        'label' => 'Shared pets', 'public' => false, 'publicly_queryable' => false, 'exclude_from_search' => true,
        'show_ui' => false, 'show_in_rest' => false, 'rewrite' => false, 'query_var' => false, 'supports' => array( 'title' ),
        'capability_type' => 'post', 'capabilities' => array( 'create_posts' => 'manage_options' ), 'map_meta_cap' => true,
    ) );
}, 0 );

/** Shared pets with one status ('' for all), newest first: a WP_Query. */
function asp_query( $status, $per = ASP_PAGE, $page = 1 ) {
    $a = array( 'post_type' => ASP_TYPE, 'post_status' => 'private', 'posts_per_page' => $per, 'paged' => max( 1, (int) $page ),
        'orderby' => array( 'date' => 'DESC', 'ID' => 'DESC' ) );
    if ( $status ) { $a['meta_key'] = '_asp_status'; $a['meta_value'] = $status; }
    return new WP_Query( $a );
}
function asp_count( $status ) { return (int) asp_query( $status, 1 )->found_posts; }
function asp_status( $id ) { return (string) get_post_meta( $id, '_asp_status', true ); }

/* ------------------------------------------------------------------ */
/* the picture                                                         */
/* ------------------------------------------------------------------ */

/** A sent data:image/png address → a clean PNG drawn again from its pixels, or null if it isn't a Pixel Studio picture. */
function asp_clean_png( $data ) {
    $head = 'data:image/png;base64,';
    if ( ! is_string( $data ) || strncmp( $data, $head, strlen( $head ) ) !== 0 || strlen( $data ) > ASP_MAX * 1.4 ) { return null; }
    $raw = base64_decode( substr( $data, strlen( $head ) ), true );
    if ( ! $raw || strlen( $raw ) > ASP_MAX || ! function_exists( 'imagecreatefromstring' ) ) { return null; }
    $info = @getimagesizefromstring( $raw );                // reads the size without opening the whole picture
    if ( ! $info || $info[2] !== IMAGETYPE_PNG || $info[0] !== $info[1] || ! in_array( $info[0], ASP_SIZES, true ) ) { return null; }
    $src = @imagecreatefromstring( $raw );
    if ( ! $src ) { return null; }
    $n = $info[0]; $out = imagecreatetruecolor( $n, $n );
    imagealphablending( $out, false ); imagesavealpha( $out, true );
    $colors = array(); $solid = 0;
    for ( $y = 0; $y < $n; $y++ ) {
        for ( $x = 0; $x < $n; $x++ ) {
            $c = imagecolorsforindex( $src, imagecolorat( $src, $x, $y ) );
            if ( $c['alpha'] >= 120 ) { $c = array( 'red' => 0, 'green' => 0, 'blue' => 0, 'alpha' => 127 ); }   // see-through: no hidden colors
            else { $solid++; }
            imagesetpixel( $out, $x, $y, imagecolorallocatealpha( $out, $c['red'], $c['green'], $c['blue'], $c['alpha'] ) );
        }
    }
    if ( $solid < $n * $n * 0.02 ) { return null; }         // an empty picture
    ob_start(); imagepng( $out, null, 9 ); $png = ob_get_clean();
    return $png ? array( 'png' => $png, 'size' => $n ) : null;
}

/** The words for a picture, made from the look it started from. Volta can change them before approving. */
function asp_words( $starter ) {
    $kind = strtok( (string) $starter, '-' );
    return 'Pixel art of a ' . ( in_array( $kind, array( 'cat', 'dog' ), true ) ? $kind : 'pet' );
}

/* ------------------------------------------------------------------ */
/* sending one, and the list of approved ones                          */
/* ------------------------------------------------------------------ */

add_action( 'rest_api_init', function () {
    $open = array( 'permission_callback' => '__return_true' );
    register_rest_route( 'arcade/v1', '/shared-pets', $open + array( 'methods' => 'POST', 'callback' => 'asp_send' ) );
    register_rest_route( 'arcade/v1', '/shared-pets', $open + array( 'methods' => 'GET', 'callback' => function ( WP_REST_Request $r ) {
        $n = min( 24, max( 1, (int) ( $r->get_param( 'count' ) ?: 12 ) ) );
        $q = asp_query( 'shown', $n );
        $res = rest_ensure_response( array( 'total' => (int) $q->found_posts, 'page' => asp_url(), 'pets' => array_map( function ( $p ) {
            return array( 'src' => asp_img_url( $p->ID ), 'alt' => $p->post_title, 'from' => (string) get_post_meta( $p->ID, '_asp_from', true ) );
        }, $q->posts ) ) );
        $res->header( 'Cache-Control', 'public, max-age=300' );
        return $res;
    } ) );
} );

function asp_send( WP_REST_Request $r ) {
    if ( ! asp_open() ) { return arc_err( 'asp_closed', 'The arcade isn\'t taking new pets right now. Try again another day.', 403 ); }
    $sites = asp_sites(); $origin = rtrim( (string) $r->get_header( 'origin' ), '/' );
    if ( ! isset( $sites[ $origin ] ) ) { return arc_err( 'asp_site', 'Pets can\'t be shared from this site yet.', 403 ); }
    // a class or a busy day at the rescue shares one internet address, so this is generous
    if ( ! arc_limit( 'pets-ip-' . arc_ip(), 40, HOUR_IN_SECONDS ) || ! arc_limit( 'pets-all', 400, DAY_IN_SECONDS ) || asp_count( 'new' ) >= ASP_QUEUE ) {
        return arc_err( 'asp_slow', 'Lots of pets are waiting right now. Try again later.', 429 );
    }
    $pic = asp_clean_png( $r->get_param( 'png' ) );
    if ( ! $pic ) { return arc_err( 'asp_png', 'That picture didn\'t work. Save your pet again, then share it.', 400 ); }
    $starter = $r->get_param( 'starter' );
    $starter = is_string( $starter ) && preg_match( '/^[a-z0-9-]{1,40}$/', $starter ) ? $starter : '';

    // the same picture twice is one picture, whatever was decided about it
    $hash = hash( 'sha256', $pic['png'] );
    $same = get_posts( array( 'post_type' => ASP_TYPE, 'post_status' => 'private', 'posts_per_page' => 1, 'fields' => 'ids', 'meta_key' => '_asp_hash', 'meta_value' => $hash ) );
    if ( $same ) { return array( 'ok' => true, 'page' => asp_url() ); }

    $id = wp_insert_post( array( 'post_type' => ASP_TYPE, 'post_status' => 'private', 'post_title' => asp_words( $starter ), 'post_author' => 0,
        'meta_input' => array( '_asp_status' => 'new', '_asp_png' => base64_encode( $pic['png'] ), '_asp_size' => $pic['size'], '_asp_hash' => $hash,
            '_asp_starter' => $starter, '_asp_from' => $sites[ $origin ] ) ), true );
    if ( is_wp_error( $id ) || ! $id ) { return arc_err( 'asp_save', 'Something went wrong. Try again in a few minutes.', 500 ); }
    asp_notify();
    return array( 'ok' => true, 'page' => asp_url() );
}

/** One email a day at most, however many pets come in. */
function asp_notify() {
    $to = get_option( 'admin_email' );
    if ( ! $to || get_transient( 'asp_told' ) ) { return; }
    set_transient( 'asp_told', 1, DAY_IN_SECONDS );
    wp_mail( $to, 'A pixel pet is waiting for your OK', "Someone shared a pixel pet with Volta's Arcade.\n\nNobody can see it until you approve it here:\n"
        . admin_url( 'admin.php?page=shared-pets' ) . "\n\nYou get this email at most once a day, so there may be more waiting.\n" );
}

/* ------------------------------------------------------------------ */
/* the public page and the pictures                                    */
/* ------------------------------------------------------------------ */

function asp_asked() {
    if ( isset( $_GET['arcade'] ) ) { return in_array( $_GET['arcade'], array( ASP_SLUG, 'shared-pet' ), true ) ? (string) $_GET['arcade'] : ''; }
    if ( ! get_option( 'permalink_structure' ) ) { return ''; }
    $path = (string) parse_url( isset( $_SERVER['REQUEST_URI'] ) ? $_SERVER['REQUEST_URI'] : '/', PHP_URL_PATH );
    $base = rtrim( (string) parse_url( home_url( '/' ), PHP_URL_PATH ), '/' );
    if ( $base && strpos( $path, $base ) === 0 ) { $path = substr( $path, strlen( $base ) ); }
    return trim( $path, '/' ) === ASP_SLUG ? ASP_SLUG : '';
}
add_action( 'init', function () {
    $ask = asp_asked();
    if ( ! $ask ) { return; }
    if ( $ask === 'shared-pet' ) { asp_picture( (int) ( $_GET['pet'] ?? 0 ) ); } else { asp_page( max( 1, (int) ( $_GET['show'] ?? 1 ) ) ); }
    exit;
}, 1 );

/** One approved picture. Anything else is "not found", so a waiting picture can't be guessed. */
function asp_picture( $id ) {
    $png = $id && get_post_type( $id ) === ASP_TYPE && asp_status( $id ) === 'shown' ? base64_decode( (string) get_post_meta( $id, '_asp_png', true ) ) : '';
    if ( ! $png ) { status_header( 404 ); nocache_headers(); header( 'Content-Type: text/plain' ); echo 'Not found'; return; }
    status_header( 200 );
    header( 'Content-Type: image/png' );
    header( 'X-Content-Type-Options: nosniff' );
    header( 'Cache-Control: public, max-age=3600' );        // a pet taken down is gone everywhere within the hour
    header( 'Content-Length: ' . strlen( $png ) );
    echo $png;
}

function asp_page( $page ) {
    $q = asp_query( 'shown', ASP_PAGE, $page );
    $sites = array_unique( asp_sites() ); $links = array();
    foreach ( $sites as $url => $name ) { $links[] = '<a href="' . esc_url( $url . '/' ) . '">' . esc_html( $name ) . '</a>'; }
    $items = '';
    foreach ( $q->posts as $p ) {
        $items .= '<li><img src="' . esc_url( asp_img_url( $p->ID ) ) . '" alt="' . esc_attr( $p->post_title ) . '" width="128" height="128" loading="lazy">'
            . '<span>Made at ' . esc_html( get_post_meta( $p->ID, '_asp_from', true ) ) . '</span></li>';
    }
    $nav = '';
    if ( $page > 1 ) { $nav .= '<a class="btn" href="' . esc_url( asp_url( $page - 1 ) ) . '">Newer pets</a> '; }
    if ( $page < $q->max_num_pages ) { $nav .= '<a class="btn" href="' . esc_url( asp_url( $page + 1 ) ) . '">Older pets</a>'; }
    $css = '<style>.pets{list-style:none;padding:0;margin:1rem 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:1rem}'
        . '.pets li{display:grid;justify-items:center;gap:.5rem;padding:1rem .5rem;border:3px solid var(--line);background:rgba(255,255,255,.08);text-align:center}'
        . '.pets img{width:128px;height:128px;image-rendering:pixelated}</style>';
    arc_shell( 'Shared pets', $css . '<div class="card"><h1>Shared pets</h1>'
        . '<p>Pixel pets made by visitors to ' . implode( ' and ', $links ) . '. Real cats and dogs are waiting for homes there too, so stop by and meet them.</p>'
        . ( $items ? '<ul class="pets">' . $items . '</ul>' . ( $nav ? '<nav aria-label="More pets">' . $nav . '</nav>' : '' ) : '<p>No pets here yet. Yours could be the first!</p>' )
        . '</div>', true );
}

/* ------------------------------------------------------------------ */
/* the dashboard: Shared pets                                          */
/* ------------------------------------------------------------------ */

add_action( 'admin_menu', function () {
    $n = asp_count( 'new' );
    add_menu_page( 'Shared pets', 'Shared pets' . ( $n ? ' <span class="awaiting-mod count-' . $n . '"><span class="pending-count">' . $n . '<span class="screen-reader-text"> waiting</span></span></span>' : '' ),
        'manage_options', 'shared-pets', 'asp_admin_page', 'dashicons-art', 72 );
} );

add_action( 'admin_post_asp_pet', function () {
    if ( ! current_user_can( 'manage_options' ) ) { wp_die( 'You can\'t change shared pets.', 403 ); }
    $do = isset( $_POST['do'] ) ? (string) $_POST['do'] : '';
    $tab = isset( $_POST['tab'] ) && array_key_exists( (string) $_POST['tab'], asp_statuses() ) ? (string) $_POST['tab'] : 'new';
    $back = function ( $done ) use ( $tab ) { wp_safe_redirect( admin_url( 'admin.php?page=shared-pets&status=' . $tab . '&asp_done=' . $done ) ); exit; };
    if ( $do === 'open' ) {
        check_admin_referer( 'asp_open' );
        update_option( 'asp_open', empty( $_POST['open'] ) ? '0' : '1' );
        $back( 'saved' );
    }
    $id = isset( $_POST['pet'] ) ? (int) $_POST['pet'] : 0;
    if ( ! $id || get_post_type( $id ) !== ASP_TYPE ) { wp_die( 'That pet is gone.', 404 ); }
    check_admin_referer( 'asp_' . $id );
    if ( $do === 'delete' ) { wp_delete_post( $id, true ); $back( 'deleted' ); }
    $words = isset( $_POST['words'] ) ? mb_substr( sanitize_text_field( wp_unslash( (string) $_POST['words'] ) ), 0, 200 ) : '';
    if ( $words !== '' ) { wp_update_post( array( 'ID' => $id, 'post_title' => wp_slash( $words ) ) ); }
    if ( array_key_exists( $do, asp_statuses() ) ) { update_post_meta( $id, '_asp_status', $do ); $back( $do ); }
    $back( 'saved' );
} );

function asp_admin_page() {
    if ( ! current_user_can( 'manage_options' ) ) { return; }
    $tab = isset( $_GET['status'] ) && array_key_exists( (string) $_GET['status'], asp_statuses() ) ? (string) $_GET['status'] : 'new';
    $page = max( 1, (int) ( $_GET['paged'] ?? 1 ) );
    $q = asp_query( $tab, 24, $page );
    $msgs = array( 'shown' => 'Approved. It\'s in the arcade now.', 'declined' => 'Declined. Nobody else can see it.', 'new' => 'Moved back to waiting.', 'deleted' => 'Deleted.', 'saved' => 'Saved.' );
    $done = isset( $_GET['asp_done'] ) ? (string) $_GET['asp_done'] : '';
    echo '<div class="wrap"><h1>Shared pets</h1>';
    if ( isset( $msgs[ $done ] ) ) { echo '<div class="notice notice-success is-dismissible"><p>' . esc_html( $msgs[ $done ] ) . '</p></div>'; }
    echo '<p>Pixel pets that visitors sent from ' . esc_html( implode( ', ', array_unique( asp_sites() ) ) ) . '. Nobody sees one until you approve it. Then it shows on <a href="' . esc_url( asp_url() ) . '">the Shared pets page</a> and the arcade\'s front page.</p>'
       . '<p>No names or messages come with them. Before you approve one, check that it has no person, name or other writing in it.</p>';
    $links = array();
    foreach ( asp_statuses() as $k => $label ) {
        $t = esc_html( $label ) . ' (' . asp_count( $k ) . ')';
        $links[] = $k === $tab ? '<strong aria-current="page">' . $t . '</strong>' : '<a href="' . esc_url( admin_url( 'admin.php?page=shared-pets&status=' . $k ) ) . '">' . $t . '</a>';
    }
    echo '<nav aria-label="Show pets"><ul class="subsubsub"><li>' . implode( ' | </li><li>', $links ) . '</li></ul></nav><br class="clear">';
    if ( ! $q->posts ) { echo '<p>No pets here.</p>'; }
    echo '<ul style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px;margin:16px 0">';
    foreach ( $q->posts as $p ) {
        $id = $p->ID; $starter = (string) get_post_meta( $id, '_asp_starter', true ); $size = (int) get_post_meta( $id, '_asp_size', true );
        echo '<li class="card" style="margin:0;padding:12px;min-width:0"><img src="data:image/png;base64,' . esc_attr( get_post_meta( $id, '_asp_png', true ) ) . '" alt="' . esc_attr( $p->post_title ) . '" style="width:192px;height:192px;image-rendering:pixelated;background:#3a3560;display:block;margin:0 auto 8px">'
           . '<p>' . ( $starter ? 'Started from: ' . esc_html( $starter ) : '<strong>Made from a photo.</strong> Look closely for people.' ) . '<br>' . $size . ' × ' . $size . ' · ' . esc_html( get_post_meta( $id, '_asp_from', true ) ) . ' · ' . esc_html( get_the_date( '', $p ) ) . '</p>'
           . '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '"><input type="hidden" name="action" value="asp_pet"><input type="hidden" name="pet" value="' . $id . '"><input type="hidden" name="tab" value="' . esc_attr( $tab ) . '">'
           . wp_nonce_field( 'asp_' . $id, '_wpnonce', true, false )
           . '<p><label for="asp-w-' . $id . '">Description for screen readers</label><input type="text" class="widefat" id="asp-w-' . $id . '" name="words" maxlength="200" value="' . esc_attr( $p->post_title ) . '"></p><p>';
        $n = '<span class="screen-reader-text"> pet ' . $id . '</span>';
        if ( $tab !== 'shown' ) { echo '<button class="button button-primary" name="do" value="shown">Approve' . $n . '</button> '; }
        else { echo '<button class="button" name="do" value="words">Save description' . $n . '</button> '; }
        if ( $tab !== 'declined' ) { echo '<button class="button" name="do" value="declined">' . ( $tab === 'shown' ? 'Take down' : 'Decline' ) . $n . '</button> '; }
        else { echo '<button class="button" name="do" value="new">Back to waiting' . $n . '</button> '; }
        echo '<button class="button button-link-delete" name="do" value="delete">Delete' . $n . '</button></p></form></li>';
    }
    echo '</ul>';
    $pages = paginate_links( array( 'base' => add_query_arg( 'paged', '%#%', admin_url( 'admin.php?page=shared-pets&status=' . $tab ) ), 'format' => '', 'current' => $page, 'total' => $q->max_num_pages ) );
    if ( $pages ) { echo '<p>' . $pages . '</p>'; }
    echo '<h2>Taking new pets</h2><form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '"><input type="hidden" name="action" value="asp_pet"><input type="hidden" name="do" value="open"><input type="hidden" name="tab" value="' . esc_attr( $tab ) . '">'
       . wp_nonce_field( 'asp_open', '_wpnonce', true, false )
       . '<p><label><input type="checkbox" name="open" value="1"' . checked( asp_open(), true, false ) . '> Visitors can send pixel pets</label></p>'
       . '<p class="description">When pets are waiting, ' . esc_html( (string) get_option( 'admin_email' ) ) . ' gets one email a day at most.</p><p><button class="button">Save</button></p></form></div>';
}
