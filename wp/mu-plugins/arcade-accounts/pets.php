<?php
/**
 * Virtual Foster Pets saved to arcade accounts.
 *
 * The Pet Game's Virtual Foster Pet (arcade/pets/foster.html) keeps each pet on the device. When the player is
 * logged in to the arcade, it also keeps them here, so the same pet opens in Safari, on the Home Screen and on
 * any other device. Each rescue's pets are kept apart, the way the game keeps them.
 *
 * Kept in one user meta, arc_pets: { rescue id: { pets: { pet id: { state, saved } }, gone: { pet id: when }, book: [ … ] } }
 *   - state is the game's own save of the pet (VP state), saved is when the game saved it (ms).
 *     A device sends the saved time it last had from here as base. If another device saved since, the save
 *     is refused with the kept one (409), so a tab left open can't undo play on the phone.
 *   - gone remembers pets that were adopted or let go, so another device's old copy doesn't bring them back.
 *   - book is the Memory Book (pages for adopted pets); bookGone remembers pages the player removed.
 *     A page is known by its pet id and the day the fostering started.
 * "Download my data" includes them, and deleting the account deletes them with it.
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }

const ARCPET_MAX_STATE = 96 * 1024;     // one pet's save as JSON
const ARCPET_MAX_PETS  = 30;            // pets per rescue
const ARCPET_MAX_PAGE  = 100 * 1024;    // one Memory Book page (it can hold a small portrait)
const ARCPET_MAX_BOOK  = 80;            // Memory Book pages per rescue
const ARCPET_MAX_ALL   = 4 * 1024 * 1024;

function arcpet_all( $uid ) {
    $raw = get_user_meta( $uid, 'arc_pets', true );
    $a = is_string( $raw ) ? json_decode( $raw, true ) : null;
    return is_array( $a ) ? $a : array();
}
function arcpet_put_all( $uid, $all ) {
    $json = wp_json_encode( $all );
    if ( ! is_string( $json ) || strlen( $json ) > ARCPET_MAX_ALL ) { return false; }
    update_user_meta( $uid, 'arc_pets', wp_slash( $json ) );
    return true;
}
function arcpet_rescue_ok( $id ) { return is_string( $id ) && preg_match( '/^[a-z0-9][a-z0-9-]{0,59}$/', $id ); }
function arcpet_id_ok( $id ) { return is_string( $id ) && preg_match( '/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/', $id ); }
function arcpet_one( $all, $rescue ) {
    $r = isset( $all[ $rescue ] ) && is_array( $all[ $rescue ] ) ? $all[ $rescue ] : array();
    return array(
        'pets' => isset( $r['pets'] ) && is_array( $r['pets'] ) ? $r['pets'] : array(),
        'gone' => isset( $r['gone'] ) && is_array( $r['gone'] ) ? $r['gone'] : array(),
        'book' => isset( $r['book'] ) && is_array( $r['book'] ) ? array_values( $r['book'] ) : array(),
        'bookGone' => isset( $r['bookGone'] ) && is_array( $r['bookGone'] ) ? array_values( $r['bookGone'] ) : array(),
    );
}
/** A pet save the game made: an object for this pet, and not too big. */
function arcpet_state_ok( $state, $pet ) {
    if ( ! is_array( $state ) || ( $state['petId'] ?? null ) !== $pet ) { return false; }
    $j = wp_json_encode( $state );
    return is_string( $j ) && strlen( $j ) <= ARCPET_MAX_STATE;
}
/** A Memory Book page's key: pet id and when the fostering started. */
function arcpet_page_key( $page ) { return is_array( $page ) ? ( (string) ( $page['petId'] ?? '' ) ) . '|' . ( (string) (int) ( $page['started'] ?? 0 ) ) : ''; }
function arcpet_key_ok( $k ) { return is_string( $k ) && preg_match( '/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}\|[1-9][0-9]{0,15}$/', $k ); }
function arcpet_ms( $v ) { return is_numeric( $v ) ? max( 0, min( (int) $v, ( time() + 86400 ) * 1000 ) ) : 0; }

add_action( 'rest_api_init', function () {
    $ns = 'arcade/v1';
    $mine = array( 'permission_callback' => function () {
        if ( ! is_user_logged_in() ) { return arc_err( 'arc_out', 'Log in to your arcade account.', 401 ); }
        if ( ! arc_can() ) { return arc_err( 'arc_no', 'This account isn\'t an arcade account.', 403 ); }
        return arc_limit( 'pets-' . get_current_user_id(), 900, HOUR_IN_SECONDS ) ? true : arc_err( 'arc_slow', 'Too many saves. Try again in a little while.', 429 );
    } );
    $bad = function () { return arc_err( 'arc_pet', 'That isn\'t a foster pet save.', 400 ); };

    // every pet and Memory Book page for one rescue
    register_rest_route( $ns, '/pets', $mine + array( 'methods' => 'GET', 'callback' => function ( WP_REST_Request $r ) use ( $bad ) {
        $rescue = (string) $r->get_param( 'rescue' );
        if ( ! arcpet_rescue_ok( $rescue ) ) { return $bad(); }
        $one = arcpet_one( arcpet_all( get_current_user_id() ), $rescue );
        return array( 'pets' => (object) $one['pets'], 'gone' => (object) $one['gone'], 'book' => $one['book'], 'bookGone' => $one['bookGone'] );
    } ) );

    $path = '/pets/(?P<rescue>[a-z0-9-]+)/(?P<pet>[A-Za-z0-9_-]+)';
    // save one pet. base is the saved time this device last had from here (0 for a pet it never sent).
    register_rest_route( $ns, $path, $mine + array( 'methods' => 'PUT', 'callback' => function ( WP_REST_Request $r ) use ( $bad ) {
        $rescue = $r['rescue']; $pet = $r['pet'];
        $state = $r->get_param( 'state' ); $saved = arcpet_ms( $r->get_param( 'saved' ) ); $base = arcpet_ms( $r->get_param( 'base' ) );
        if ( ! arcpet_rescue_ok( $rescue ) || ! arcpet_id_ok( $pet ) || ! arcpet_state_ok( $state, $pet ) || ! $saved ) { return $bad(); }
        $uid = get_current_user_id(); $all = arcpet_all( $uid ); $one = arcpet_one( $all, $rescue );
        $have = $one['pets'][ $pet ] ?? null;
        $kept = $have ? (int) ( $have['saved'] ?? 0 ) : 0;
        if ( $have && $kept === $saved ) { return array( 'ok' => true, 'saved' => $saved ); }   // the same save, sent twice
        if ( $have && $kept !== $base ) {
            return new WP_REST_Response( array( 'code' => 'arc_newer', 'message' => 'Another device saved this pet since.', 'newer' => $have ), 409 );
        }
        // gone: adopted or let go on another device. A new fostering of the same pet (started later) is fine.
        $gone = isset( $one['gone'][ $pet ] ) ? (int) $one['gone'][ $pet ] : 0;
        if ( ! $have && ( $base || ( $gone && $gone >= arcpet_ms( $state['started'] ?? 0 ) ) ) ) {
            return new WP_REST_Response( array( 'code' => 'arc_gone', 'message' => 'This pet was adopted or let go on another device.', 'gone' => $gone ), 410 );
        }
        if ( ! $have && count( $one['pets'] ) >= ARCPET_MAX_PETS ) { return arc_err( 'arc_full', 'Your account holds ' . ARCPET_MAX_PETS . ' foster pets at most here.', 400 ); }
        unset( $one['gone'][ $pet ] );
        $one['pets'][ $pet ] = array( 'state' => $state, 'saved' => $saved );
        $all[ $rescue ] = $one;
        if ( ! arcpet_put_all( $uid, $all ) ) { return arc_err( 'arc_full', 'Your account is out of room for foster pets.', 400 ); }
        return array( 'ok' => true, 'saved' => $saved );
    } ) );
    // a pet was adopted or let go: forget it, and remember that it's gone
    register_rest_route( $ns, $path, $mine + array( 'methods' => 'DELETE', 'callback' => function ( WP_REST_Request $r ) use ( $bad ) {
        $rescue = $r['rescue']; $pet = $r['pet'];
        if ( ! arcpet_rescue_ok( $rescue ) || ! arcpet_id_ok( $pet ) ) { return $bad(); }
        $uid = get_current_user_id(); $all = arcpet_all( $uid ); $one = arcpet_one( $all, $rescue );
        unset( $one['pets'][ $pet ] );
        $one['gone'][ $pet ] = (int) round( microtime( true ) * 1000 );
        if ( count( $one['gone'] ) > 200 ) { arsort( $one['gone'] ); $one['gone'] = array_slice( $one['gone'], 0, 200, true ); }
        $all[ $rescue ] = $one;
        arcpet_put_all( $uid, $all );
        return array( 'ok' => true );
    } ) );
    // the Memory Book: pages to add and pages the player removed (by key). Sends back the whole book.
    register_rest_route( $ns, '/pets-book/(?P<rescue>[a-z0-9-]+)', $mine + array( 'methods' => 'PUT', 'callback' => function ( WP_REST_Request $r ) use ( $bad ) {
        $rescue = $r['rescue']; $add = $r->get_param( 'add' ) ?? array(); $remove = $r->get_param( 'remove' ) ?? array();
        if ( ! arcpet_rescue_ok( $rescue ) || ! is_array( $add ) || ! is_array( $remove ) || count( $add ) > ARCPET_MAX_BOOK || count( $remove ) > ARCPET_MAX_BOOK ) { return $bad(); }
        foreach ( $add as $page ) {
            $j = wp_json_encode( $page );
            if ( ! is_array( $page ) || ! arcpet_id_ok( $page['petId'] ?? null ) || ! arcpet_key_ok( arcpet_page_key( $page ) ) || ! is_string( $j ) || strlen( $j ) > ARCPET_MAX_PAGE ) { return $bad(); }
        }
        foreach ( $remove as $k ) { if ( ! arcpet_key_ok( $k ) ) { return $bad(); } }
        $uid = get_current_user_id(); $all = arcpet_all( $uid ); $one = arcpet_one( $all, $rescue );
        $gone = array_values( array_unique( array_merge( $one['bookGone'], $remove ) ) );
        $book = array();
        foreach ( array_merge( $one['book'], $add ) as $page ) {
            $k = arcpet_page_key( $page );
            if ( in_array( $k, $gone, true ) ) { continue; }
            $book[ $k ] = $page;   // a page sent again replaces the kept one
        }
        uasort( $book, function ( $a, $b ) { return (int) ( $b['adopted'] ?? 0 ) <=> (int) ( $a['adopted'] ?? 0 ); } );
        if ( count( $book ) > ARCPET_MAX_BOOK ) { return arc_err( 'arc_full', 'Your Memory Book holds ' . ARCPET_MAX_BOOK . ' pages at most here.', 400 ); }
        $one['book'] = array_values( $book );
        $one['bookGone'] = array_slice( $gone, -300 );
        $all[ $rescue ] = $one;
        if ( ! arcpet_put_all( $uid, $all ) ) { return arc_err( 'arc_full', 'Your account is out of room for Memory Book pages.', 400 ); }
        return array( 'ok' => true, 'book' => $one['book'], 'bookGone' => $one['bookGone'] );
    } ) );
} );

// "Download my data" includes foster pets
add_filter( 'arc_export', function ( $out, $uid ) {
    $all = arcpet_all( $uid );
    if ( $all ) { $out['fosterPets'] = $all; }
    return $out;
}, 10, 2 );
