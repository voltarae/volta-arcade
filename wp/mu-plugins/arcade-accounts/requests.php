<?php
/**
 * "Add your rescue": a form where a rescue can ask to be in the Pet Game, and a place in the dashboard
 * (Rescue requests) where Volta reads each request and marks it approved or declined.
 *
 * Nothing goes live from here. A request is kept privately in WordPress and Volta gets an email.
 * An approved rescue is added to the Pet Game by hand (a folder in arcade/pets/rescues/), and the
 * request page gives a rescue.json draft to start from.
 *
 * The form is at /add-your-rescue/ (pretty permalinks) or /index.php?arcade=rescue. It works without
 * JavaScript: it posts to itself, shows any problems at the top, and keeps what was typed.
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }

const ARR_SLUG = 'add-your-rescue';
const ARR_TYPE = 'arcade_rescue_req';

/* where a rescue's adoptable animals are listed now */
function arr_sources() {
    return array(
        'site'          => 'On our own website',
        'wagtopia'      => 'Wagtopia',
        'petfinder'     => 'Petfinder',
        'adoptapet'     => 'Adopt-a-Pet',
        'petstablished' => 'Petstablished',
        'shelterluv'    => 'Shelterluv',
        'rescuegroups'  => 'RescueGroups.org',
        'sheet'         => 'A spreadsheet or list we keep',
        'other'         => 'Somewhere else',
    );
}
function arr_species() { return array( 'cats' => 'Cats', 'dogs' => 'Dogs', 'other' => 'Other animals' ); }
function arr_statuses() { return array( 'new' => 'New', 'approved' => 'Approved', 'declined' => 'Declined' ); }

/** The form's address. */
function arr_url( $args = array() ) {
    $url = get_option( 'permalink_structure' ) ? home_url( '/' . ARR_SLUG . '/' ) : add_query_arg( 'arcade', 'rescue', home_url( '/index.php' ) );
    return $args ? add_query_arg( $args, $url ) : $url;
}
function arr_open() { return get_option( 'arr_open', '1' ) === '1'; }

/* requests are kept as a private post type: never shown on the site, never in search or the REST API */
add_action( 'init', function () {
    register_post_type( ARR_TYPE, array(
        'label' => 'Rescue requests', 'public' => false, 'publicly_queryable' => false, 'exclude_from_search' => true,
        'show_ui' => false, 'show_in_rest' => false, 'rewrite' => false, 'query_var' => false, 'supports' => array( 'title' ),
        'capability_type' => 'post', 'capabilities' => array( 'create_posts' => 'manage_options' ), 'map_meta_cap' => true,
    ) );
}, 0 );

/* ------------------------------------------------------------------ */
/* the public page                                                     */
/* ------------------------------------------------------------------ */

function arr_is_request() {
    if ( isset( $_GET['arcade'] ) ) { return (string) $_GET['arcade'] === 'rescue'; }
    if ( ! get_option( 'permalink_structure' ) ) { return false; }
    $path = (string) parse_url( isset( $_SERVER['REQUEST_URI'] ) ? $_SERVER['REQUEST_URI'] : '/', PHP_URL_PATH );
    $base = rtrim( (string) parse_url( home_url( '/' ), PHP_URL_PATH ), '/' );
    if ( $base && strpos( $path, $base ) === 0 ) { $path = substr( $path, strlen( $base ) ); }
    return trim( $path, '/' ) === ARR_SLUG;
}

add_action( 'init', function () {
    if ( ! arr_is_request() ) { return; }
    nocache_headers();
    header( 'X-Frame-Options: DENY' );
    header( 'Referrer-Policy: same-origin' );
    if ( ( $_SERVER['REQUEST_METHOD'] ?? 'GET' ) === 'POST' ) { arr_handle_post(); }
    else { arr_page( array(), array(), isset( $_GET['sent'] ) ); }
    exit;
}, 1 );

/** A stamp in the form: when it was shown, signed, so a robot can't post the moment the page opens. */
function arr_stamp() { $t = (string) time(); return $t . '.' . substr( wp_hash( 'arr-form|' . $t ), 0, 20 ); }
function arr_stamp_age( $s ) {
    $p = explode( '.', (string) $s );
    if ( count( $p ) !== 2 || ! ctype_digit( $p[0] ) || ! hash_equals( substr( wp_hash( 'arr-form|' . $p[0] ), 0, 20 ), $p[1] ) ) { return -1; }
    return time() - (int) $p[0];
}

function arr_text( $k, $max ) {
    $v = isset( $_POST[ $k ] ) ? sanitize_text_field( wp_unslash( (string) $_POST[ $k ] ) ) : '';
    return mb_substr( $v, 0, $max );
}
/** A web address, or '' (only http and https; "www.example.org" gets https:// in front). */
function arr_link( $k ) {
    $v = isset( $_POST[ $k ] ) ? trim( wp_unslash( (string) $_POST[ $k ] ) ) : '';
    if ( $v === '' ) { return ''; }
    if ( ! preg_match( '#^https?://#i', $v ) ) { $v = 'https://' . $v; }
    $v = esc_url_raw( mb_substr( $v, 0, 300 ), array( 'http', 'https' ) );
    $host = $v ? (string) parse_url( $v, PHP_URL_HOST ) : '';
    return ( $host && strpos( $host, '.' ) !== false ) ? $v : null; // null: there was something, but it isn't a link
}

function arr_handle_post() {
    if ( ! arr_open() ) { arr_page( array(), array(), false ); return; }
    $d = array(
        'name'    => arr_text( 'rescue_name', 100 ),
        'city'    => arr_text( 'city', 80 ),
        'contact' => arr_text( 'contact_name', 80 ),
        'email'   => arr_text( 'contact_email', 120 ),
        'source'  => arr_text( 'source', 20 ),
        'colors'  => arr_text( 'colors', 120 ),
        'notes'   => isset( $_POST['notes'] ) ? mb_substr( sanitize_textarea_field( wp_unslash( (string) $_POST['notes'] ) ), 0, 2000 ) : '',
        'species' => array_values( array_intersect( array_keys( arr_species() ), array_map( 'strval', (array) ( $_POST['species'] ?? array() ) ) ) ),
        'ok'      => ! empty( $_POST['ok'] ),
    );
    $err = array();
    foreach ( array( 'website' => 'website', 'pets_link' => 'pets_link', 'logo' => 'logo', 'adopt' => 'adopt', 'donate' => 'donate' ) as $k => $field ) {
        $v = arr_link( $field );
        if ( $v === null ) { $d[ $k ] = isset( $_POST[ $field ] ) ? sanitize_text_field( wp_unslash( (string) $_POST[ $field ] ) ) : ''; $err[ $field ] = 'That doesn\'t look like a web address. Try one like https://example.org.'; }
        else { $d[ $k ] = $v; }
    }
    if ( ! array_key_exists( $d['source'], arr_sources() ) ) { $d['source'] = ''; }

    // robots: the hidden "website_url" box filled, the form sent seconds after it opened, or the person check failed
    $age = arr_stamp_age( $_POST['stamp'] ?? '' );
    $bot = ( isset( $_POST['website_url'] ) && $_POST['website_url'] !== '' ) || $age < 3 || $age > DAY_IN_SECONDS;
    if ( $bot ) { arr_page( $d, array( '_form' => 'That didn\'t go through. Wait a moment and send it again.' ), false ); return; }

    if ( $d['name'] === '' ) { $err['rescue_name'] = 'Add your rescue\'s name.'; }
    if ( $d['contact'] === '' ) { $err['contact_name'] = 'Add the name of the person we should write to.'; }
    if ( ! is_email( $d['email'] ) ) { $err['contact_email'] = $d['email'] === '' ? 'Add an email address we can write to.' : 'That email address doesn\'t look right.'; }
    if ( $d['source'] === '' ) { $err['source'] = 'Choose where your adoptable animals are listed now.'; }
    if ( ! $d['ok'] ) { $err['ok'] = 'Tick the box to say the arcade may show your rescue\'s name, logo and animal photos.'; }
    if ( ! $err && ! arc_turnstile_ok( isset( $_POST['cf-turnstile-response'] ) ? (string) $_POST['cf-turnstile-response'] : '', 'arcade_rescue' ) ) {
        $err['_form'] = 'We couldn\'t check that you\'re a person. Try the check again, then send the form.';
    }
    if ( $err ) { arr_page( $d, $err, false ); return; }

    if ( ! arc_limit( 'rescue-ip-' . arc_ip(), 5, HOUR_IN_SECONDS ) || ! arc_limit( 'rescue-all', 40, DAY_IN_SECONDS ) ) {
        arr_page( $d, array( '_form' => 'We\'ve had a lot of requests just now. Try again in an hour.' ), false ); return;
    }

    $id = wp_insert_post( array( 'post_type' => ARR_TYPE, 'post_status' => 'private', 'post_title' => $d['name'], 'post_author' => 0 ), true );
    if ( is_wp_error( $id ) || ! $id ) { arr_page( $d, array( '_form' => 'Something went wrong saving your request. Try again in a few minutes.' ), false ); return; }
    unset( $d['ok'] );
    update_post_meta( $id, '_arr_data', $d );
    update_post_meta( $id, '_arr_status', 'new' );
    update_post_meta( $id, '_arr_ok', time() );
    arr_notify( $id, $d );

    wp_safe_redirect( arr_url( array( 'sent' => '1' ) ), 303 );
}

/** Volta's email about a new request. Reply goes straight to the rescue. */
function arr_notify( $id, $d ) {
    $s = arr_sources(); $sp = arr_species();
    $lines = array(
        'Rescue: ' . $d['name'],
        'Where: ' . ( $d['city'] ?: '(not given)' ),
        'Animals: ' . ( $d['species'] ? implode( ', ', array_map( function ( $k ) use ( $sp ) { return $sp[ $k ]; }, $d['species'] ) ) : '(not given)' ),
        'Website: ' . ( $d['website'] ?: '(not given)' ),
        'Contact: ' . $d['contact'] . ' <' . $d['email'] . '>',
        'Animals listed: ' . $s[ $d['source'] ] . ( $d['pets_link'] ? ' (' . $d['pets_link'] . ')' : '' ),
        'Logo: ' . ( $d['logo'] ?: '(not given)' ),
        'Colors: ' . ( $d['colors'] ?: '(not given)' ),
        'Adopt page: ' . ( $d['adopt'] ?: '(not given)' ),
        'Donate page: ' . ( $d['donate'] ?: '(not given)' ),
    );
    $body = "A rescue asked to be added to the Pet Game.\n\n" . implode( "\n", $lines ) . "\n"
          . ( $d['notes'] ? "\nTheir note:\n" . $d['notes'] . "\n" : '' )
          . "\nThey said the arcade may show their name, logo and animal photos.\n"
          . "\nNothing is live yet. Read it and approve or decline it here:\n" . admin_url( 'admin.php?page=rescue-requests&request=' . $id ) . "\n"
          . "\nReplying to this email writes to " . $d['contact'] . ".\n";
    $to = get_option( 'admin_email' );
    if ( ! $to ) { return; }
    wp_mail( $to, 'Rescue request for the Pet Game: ' . $d['name'], $body, array( 'Reply-To: ' . $d['email'] ) );
}

function arr_page( $d, $err, $sent ) {
    if ( $sent ) {
        arc_shell( 'Request sent', '<div class="card"><h1 tabindex="-1" id="done">Thank you!</h1>'
            . '<div class="msg good" role="status">Your request is in.</div>'
            . '<p>Volta will read it and write to you by email. Your rescue shows up in the arcade only after she\'s set it up with you.</p>'
            . '<p><a class="btn go" href="' . esc_url( home_url( '/pets/' ) ) . '">Play the Pet Game</a> <a class="btn" href="' . esc_url( arc_home() ) . '">Back to the arcade</a></p></div>', true );
        return;
    }
    if ( ! arr_open() ) {
        arc_shell( 'Add your rescue', '<div class="card"><h1>Add your rescue</h1><p>The arcade isn\'t taking new rescues right now. Check back soon, or write to Volta through <a href="https://voltarae.com/">voltarae.com</a>.</p></div>', true );
        return;
    }
    $d = wp_parse_args( $d, array( 'name' => '', 'website' => '', 'city' => '', 'contact' => '', 'email' => '', 'source' => '', 'pets_link' => '',
        'logo' => '', 'colors' => '', 'adopt' => '', 'donate' => '', 'notes' => '', 'species' => array(), 'ok' => false ) );
    $keys = arc_turnstile();
    $field_err = function ( $k ) use ( $err ) {
        return isset( $err[ $k ] ) ? '<p class="err" id="' . esc_attr( $k ) . '-err"><span aria-hidden="true">⚠ </span>' . esc_html( $err[ $k ] ) . '</p>' : '';
    };
    $desc = function ( $k, $hint = '' ) use ( $err ) {
        $ids = trim( ( $hint ? $k . '-hint ' : '' ) . ( isset( $err[ $k ] ) ? $k . '-err' : '' ) );
        return ( $ids ? ' aria-describedby="' . esc_attr( $ids ) . '"' : '' ) . ( isset( $err[ $k ] ) ? ' aria-invalid="true"' : '' );
    };
    $input = function ( $k, $label, $value, $opt = array() ) use ( $field_err, $desc ) {
        $type = $opt['type'] ?? 'text'; $hint = $opt['hint'] ?? '';
        return '<label for="' . $k . '">' . esc_html( $label ) . ( ! empty( $opt['req'] ) ? ' <span class="req">(needed)</span>' : ' <span class="opt">(optional)</span>' ) . '</label>'
            . ( $hint ? '<p class="hint" id="' . $k . '-hint">' . $hint . '</p>' : '' ) . $field_err( $k )
            . '<input type="' . $type . '" id="' . $k . '" name="' . $k . '" value="' . esc_attr( $value ) . '"'
            . ( isset( $opt['ac'] ) ? ' autocomplete="' . $opt['ac'] . '"' : '' ) . ( ! empty( $opt['req'] ) ? ' required aria-required="true"' : '' )
            . ' maxlength="' . (int) ( $opt['max'] ?? 300 ) . '"' . ( $type === 'url' ? ' inputmode="url"' : '' ) . $desc( $k, $hint ) . '>';
    };

    $summary = '';
    if ( $err ) {
        $items = '';
        foreach ( $err as $k => $m ) { $items .= $k === '_form' ? '<li>' . esc_html( $m ) . '</li>' : '<li><a href="#' . esc_attr( $k === 'source' ? 'source-site' : ( $k === 'ok' ? 'ok' : $k ) ) . '">' . esc_html( $m ) . '</a></li>'; }
        $summary = '<div class="msg bad" id="problems" tabindex="-1" role="alert"><h2 class="sum">' . ( count( $err ) === 1 ? 'One thing to fix' : count( $err ) . ' things to fix' ) . '</h2><ul>' . $items . '</ul></div>';
    }

    $sources = ''; $first = true;
    foreach ( arr_sources() as $k => $label ) {
        $sources .= '<label class="check" for="source-' . $k . '"><input type="radio" name="source" id="source-' . $k . '" value="' . $k . '"' . checked( $d['source'], $k, false )
            . ( $first ? ' required' : '' ) . '> ' . esc_html( $label ) . '</label>';
        $first = false;
    }
    $species = '';
    foreach ( arr_species() as $k => $label ) {
        $species .= '<label class="check" for="sp-' . $k . '"><input type="checkbox" name="species[]" id="sp-' . $k . '" value="' . $k . '"' . ( in_array( $k, (array) $d['species'], true ) ? ' checked' : '' ) . '> ' . esc_html( $label ) . '</label>';
    }

    $body = $summary
        . '<div class="card"><h1>Add your rescue to the Pet Game</h1>'
        . '<p>The Pet Game is a free, accessible 16-bit arcade where players meet real adoptable animals: flash cards, a maze, a quiz and a pixel-pet builder, all in your rescue\'s colors and logo, with links to your adoption page.</p>'
        . '<p>Tell us about your rescue below. Volta reads every request and writes back by email. Nothing goes live until she\'s set it up with you.</p>'
        . '<p class="hint">Fields marked (needed) must be filled in. Everything else helps but can wait.</p></div>'
        . '<form class="card" method="post" action="' . esc_url( arr_url() ) . '" novalidate>'
        . '<h2>Your rescue</h2>'
        . $input( 'rescue_name', 'Rescue name', $d['name'], array( 'req' => true, 'ac' => 'organization', 'max' => 100 ) )
        . $input( 'website', 'Website', $d['website'], array( 'type' => 'url', 'ac' => 'url' ) )
        . $input( 'city', 'City and state', $d['city'], array( 'max' => 80, 'hint' => 'Like Pomona, CA.' ) )
        . '<fieldset><legend>Animals you rescue <span class="opt">(optional)</span></legend>' . $species . '</fieldset>'
        . '<h2>Who we write to</h2>'
        . $input( 'contact_name', 'Your name', $d['contact'], array( 'req' => true, 'ac' => 'name', 'max' => 80 ) )
        . $input( 'contact_email', 'Your email', $d['email'], array( 'req' => true, 'type' => 'email', 'ac' => 'email', 'max' => 120, 'hint' => 'Only Volta sees it. It\'s never shown in the arcade.' ) )
        . '<h2>Your adoptable animals</h2>'
        . '<fieldset' . ( isset( $err['source'] ) ? ' aria-describedby="source-err"' : '' ) . '><legend>Where are they listed now? <span class="req">(needed)</span></legend>' . $field_err( 'source' ) . $sources . '</fieldset>'
        . $input( 'pets_link', 'Link to your adoptable animals', $d['pets_link'], array( 'type' => 'url', 'hint' => 'The page that lists them, like your Adopt page or your Petfinder or Wagtopia page. For a spreadsheet, Volta will ask you for a copy.' ) )
        . '<h2>Your look</h2>'
        . $input( 'logo', 'Link to your logo', $d['logo'], array( 'type' => 'url', 'hint' => 'A link to the logo image, if you have one handy. If not, Volta will ask you for the file.' ) )
        . $input( 'colors', 'Your colors', $d['colors'], array( 'max' => 120, 'hint' => 'Words are fine, like navy blue and sunny yellow, or color codes like #1d5f7a.' ) )
        . '<h2>Links for players</h2>'
        . $input( 'adopt', 'Adoption page or application', $d['adopt'], array( 'type' => 'url' ) )
        . $input( 'donate', 'Donation page', $d['donate'], array( 'type' => 'url' ) )
        . '<label for="notes">Anything else? <span class="opt">(optional)</span></label><p class="hint" id="notes-hint">A favorite success story, how you\'d like to be described, or questions for Volta.</p>'
        . '<textarea id="notes" name="notes" rows="5" maxlength="2000" aria-describedby="notes-hint">' . esc_textarea( $d['notes'] ) . '</textarea>'
        . '<h2>Permission</h2>' . $field_err( 'ok' )
        . '<label class="check" for="ok"><input type="checkbox" id="ok" name="ok" value="1"' . ( $d['ok'] ? ' checked' : '' ) . ' required aria-required="true"' . ( isset( $err['ok'] ) ? ' aria-invalid="true" aria-describedby="ok-err"' : '' ) . '> '
        . '<span>Our rescue may be shown in Volta\'s Arcade with our name, logo and photos of our animals, and I\'m able to say yes for the rescue. <span class="req">(needed)</span></span></label>'
        . '<div class="hp" aria-hidden="true"><label for="website_url">Leave this empty</label><input type="text" id="website_url" name="website_url" tabindex="-1" autocomplete="off"></div>'
        . '<input type="hidden" name="stamp" value="' . esc_attr( arr_stamp() ) . '">'
        . ( $keys ? '<div class="cf-turnstile" data-sitekey="' . esc_attr( $keys['site'] ) . '" data-action="arcade_rescue" data-theme="dark"></div>' : '' )
        . '<button class="go" type="submit">Send my request</button>'
        . '<p class="hint">What you send is kept privately for Volta. See the <a href="' . esc_url( arc_url( 'privacy' ) ) . '">privacy page</a>.</p>'
        . '</form>'
        . ( $keys ? '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>' : '' )
        . ( $err ? '<script>(function(){var p=document.getElementById("problems");if(p)p.focus();})();</script>' : '' );

    // a few extra styles for this longer form
    $css = '<style>fieldset{border:3px solid var(--line);padding:.5rem 1rem 1rem;margin:1rem 0 0}legend{font-weight:700;padding:0 .4rem}'
         . 'input[type=url],textarea{width:100%;font:inherit;padding:.65rem .75rem;border:3px solid #000;background:#fff;color:#111;border-radius:0}'
         . '.check{margin:.6rem 0 0}.req{font-weight:400;color:var(--focus)}.opt{font-weight:400;color:var(--muted)}'
         . '.err{color:var(--bad);font-weight:700;margin:.3rem 0}[aria-invalid=true]{border-color:#ff6b6b!important;box-shadow:0 0 0 3px #ff6b6b}'
         . '.msg ul{margin:.5rem 0 0;padding-left:1.25rem}.msg a{color:#2a0000}h2.sum{color:#2a0000;margin:0}</style>';
    arc_shell( 'Add your rescue', $css . $body, true );
}

/* ------------------------------------------------------------------ */
/* the dashboard: Rescue requests                                      */
/* ------------------------------------------------------------------ */

add_action( 'admin_menu', function () {
    $n = arr_count( 'new' );
    add_menu_page( 'Rescue requests', 'Rescue requests' . ( $n ? ' <span class="awaiting-mod count-' . $n . '"><span class="pending-count">' . $n . '<span class="screen-reader-text"> new</span></span></span>' : '' ),
        'manage_options', 'rescue-requests', 'arr_admin_page', 'dashicons-pets', 71 );
} );

function arr_count( $status ) {
    $q = new WP_Query( array( 'post_type' => ARR_TYPE, 'post_status' => 'private', 'posts_per_page' => 1, 'fields' => 'ids', 'no_found_rows' => false,
        'meta_key' => '_arr_status', 'meta_value' => $status ) );
    return (int) $q->found_posts;
}
function arr_data( $id ) {
    $d = get_post_meta( $id, '_arr_data', true );
    return is_array( $d ) ? $d : array();
}

add_action( 'admin_post_arr_request', function () {
    if ( ! current_user_can( 'manage_options' ) ) { wp_die( 'You can\'t change rescue requests.', 403 ); }
    $do = isset( $_POST['do'] ) ? (string) $_POST['do'] : '';
    if ( $do === 'open' ) {
        check_admin_referer( 'arr_open' );
        update_option( 'arr_open', empty( $_POST['open'] ) ? '0' : '1' );
        wp_safe_redirect( admin_url( 'admin.php?page=rescue-requests&arr_done=saved' ) ); exit;
    }
    $id = isset( $_POST['request'] ) ? (int) $_POST['request'] : 0;
    if ( ! $id || get_post_type( $id ) !== ARR_TYPE ) { wp_die( 'That request is gone.', 404 ); }
    check_admin_referer( 'arr_' . $id );
    if ( $do === 'delete' ) {
        wp_delete_post( $id, true );
        wp_safe_redirect( admin_url( 'admin.php?page=rescue-requests&arr_done=deleted' ) ); exit;
    }
    $is_status = array_key_exists( $do, arr_statuses() );
    if ( $is_status ) { update_post_meta( $id, '_arr_status', $do ); }
    $notes = isset( $_POST['volta_notes'] ) ? mb_substr( sanitize_textarea_field( wp_unslash( (string) $_POST['volta_notes'] ) ), 0, 2000 ) : null;
    if ( $notes !== null ) { update_post_meta( $id, '_arr_notes', $notes ); }
    wp_safe_redirect( admin_url( 'admin.php?page=rescue-requests&request=' . $id . '&arr_done=' . ( $is_status ? $do : 'saved' ) ) ); exit;
} );

function arr_admin_page() {
    if ( ! current_user_can( 'manage_options' ) ) { return; }
    $id = isset( $_GET['request'] ) ? (int) $_GET['request'] : 0;
    if ( $id && get_post_type( $id ) === ARR_TYPE ) { arr_admin_one( $id ); return; }

    $msgs = array( 'deleted' => 'That request is deleted.', 'saved' => 'Saved.' );
    $done = isset( $_GET['arr_done'] ) ? (string) $_GET['arr_done'] : '';
    $show = isset( $_GET['status'] ) && array_key_exists( (string) $_GET['status'], arr_statuses() ) ? (string) $_GET['status'] : '';
    $args = array( 'post_type' => ARR_TYPE, 'post_status' => 'private', 'posts_per_page' => 100, 'orderby' => 'date', 'order' => 'DESC' );
    if ( $show ) { $args['meta_key'] = '_arr_status'; $args['meta_value'] = $show; }
    $posts = get_posts( $args );

    echo '<div class="wrap"><h1>Rescue requests</h1>';
    if ( isset( $msgs[ $done ] ) ) { echo '<div class="notice notice-success is-dismissible"><p>' . esc_html( $msgs[ $done ] ) . '</p></div>'; }
    echo '<p>Rescues ask to join the Pet Game on <a href="' . esc_url( arr_url() ) . '">the Add your rescue page</a>. Nothing here is shown on the site. '
       . 'Approving a request only marks it: the rescue is added to the Pet Game by hand, and each request has a rescue.json draft to start from.</p>';
    $tabs = array( '' => 'All' ) + arr_statuses(); $links = array();
    foreach ( $tabs as $k => $label ) {
        $url = admin_url( 'admin.php?page=rescue-requests' . ( $k ? '&status=' . $k : '' ) );
        $links[] = $k === $show ? '<strong aria-current="page">' . esc_html( $label ) . '</strong>' : '<a href="' . esc_url( $url ) . '">' . esc_html( $label ) . '</a>';
    }
    echo '<nav aria-label="Show requests"><ul class="subsubsub"><li>' . implode( ' | </li><li>', $links ) . '</li></ul></nav><br class="clear">';
    echo '<table class="wp-list-table widefat fixed striped"><caption class="screen-reader-text">Rescue requests, newest first</caption><thead><tr>'
       . '<th scope="col">Rescue</th><th scope="col">Contact</th><th scope="col">Animals listed</th><th scope="col">Sent</th><th scope="col">Status</th></tr></thead><tbody>';
    if ( ! $posts ) { echo '<tr><td colspan="5">' . ( $show ? 'No requests here.' : 'No requests yet. They\'ll show here when a rescue sends one.' ) . '</td></tr>'; }
    foreach ( $posts as $p ) {
        $d = arr_data( $p->ID ); $st = (string) get_post_meta( $p->ID, '_arr_status', true );
        echo '<tr><td><a href="' . esc_url( admin_url( 'admin.php?page=rescue-requests&request=' . $p->ID ) ) . '"><strong>' . esc_html( $p->post_title ) . '</strong></a>'
           . ( ! empty( $d['city'] ) ? '<br>' . esc_html( $d['city'] ) : '' ) . '</td>'
           . '<td>' . esc_html( $d['contact'] ?? '' ) . '<br>' . esc_html( $d['email'] ?? '' ) . '</td>'
           . '<td>' . esc_html( arr_sources()[ $d['source'] ?? '' ] ?? '' ) . '</td>'
           . '<td>' . esc_html( get_the_date( '', $p ) ) . '</td>'
           . '<td>' . esc_html( arr_statuses()[ $st ] ?? 'New' ) . '</td></tr>';
    }
    echo '</tbody></table>';

    echo '<h2>Taking requests</h2><form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '">'
       . '<input type="hidden" name="action" value="arr_request"><input type="hidden" name="do" value="open">' . wp_nonce_field( 'arr_open', '_wpnonce', true, false )
       . '<p><label><input type="checkbox" name="open" value="1"' . checked( arr_open(), true, false ) . '> Rescues can send requests on the Add your rescue page</label></p>'
       . '<p class="description">New requests are emailed to ' . esc_html( (string) get_option( 'admin_email' ) ) . ' (the address in Settings → General). The page uses the robot check from Settings → Arcade when it\'s set up.</p>'
       . '<p><button class="button">Save</button></p></form></div>';
}

function arr_admin_one( $id ) {
    $p = get_post( $id ); $d = arr_data( $id ); $st = (string) get_post_meta( $id, '_arr_status', true ) ?: 'new';
    $done = isset( $_GET['arr_done'] ) ? (string) $_GET['arr_done'] : '';
    $msgs = array( 'approved' => 'Marked approved. Add the rescue to the Pet Game, then write to them.', 'declined' => 'Marked declined.', 'new' => 'Marked new.', 'saved' => 'Saved.' );
    $link = function ( $u ) { return $u ? '<a href="' . esc_url( $u ) . '" rel="noopener noreferrer nofollow">' . esc_html( $u ) . '</a>' : '<span aria-label="not given">—</span>'; };
    $sp = arr_species();
    $rows = array(
        'Rescue'         => esc_html( $d['name'] ?? $p->post_title ),
        'City and state' => esc_html( $d['city'] ?? '' ) ?: '—',
        'Animals'        => ! empty( $d['species'] ) ? esc_html( implode( ', ', array_map( function ( $k ) use ( $sp ) { return $sp[ $k ] ?? $k; }, $d['species'] ) ) ) : '—',
        'Website'        => $link( $d['website'] ?? '' ),
        'Contact'        => esc_html( $d['contact'] ?? '' ) . ' · <a href="mailto:' . esc_attr( $d['email'] ?? '' ) . '">' . esc_html( $d['email'] ?? '' ) . '</a>',
        'Animals listed' => esc_html( arr_sources()[ $d['source'] ?? '' ] ?? '' ),
        'Animals page'   => $link( $d['pets_link'] ?? '' ),
        'Logo'           => $link( $d['logo'] ?? '' ),
        'Colors'         => esc_html( $d['colors'] ?? '' ) ?: '—',
        'Adoption page'  => $link( $d['adopt'] ?? '' ),
        'Donation page'  => $link( $d['donate'] ?? '' ),
        'Their note'     => ! empty( $d['notes'] ) ? nl2br( esc_html( $d['notes'] ) ) : '—',
        'Permission'     => 'They said the arcade may show their name, logo and animal photos.',
        'Sent'           => esc_html( get_the_date( 'F j, Y g:i a', $p ) ),
        'Status'         => esc_html( arr_statuses()[ $st ] ?? 'New' ),
    );
    echo '<div class="wrap"><p><a href="' . esc_url( admin_url( 'admin.php?page=rescue-requests' ) ) . '">&larr; All rescue requests</a></p>';
    echo '<h1>' . esc_html( $p->post_title ) . '</h1>';
    if ( isset( $msgs[ $done ] ) ) { echo '<div class="notice notice-success is-dismissible"><p>' . esc_html( $msgs[ $done ] ) . '</p></div>'; }
    echo '<table class="widefat striped" style="max-width:52rem"><caption class="screen-reader-text">What the rescue sent</caption><tbody>';
    foreach ( $rows as $k => $v ) { echo '<tr><th scope="row" style="width:12rem">' . esc_html( $k ) . '</th><td>' . $v . '</td></tr>'; }
    echo '</tbody></table>';
    echo '<p class="description">Links are what the rescue typed. Check them before you open them.</p>';

    $form = function ( $inner ) use ( $id ) {
        return '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '" style="display:inline">'
            . '<input type="hidden" name="action" value="arr_request"><input type="hidden" name="request" value="' . (int) $id . '">'
            . wp_nonce_field( 'arr_' . $id, '_wpnonce', true, false ) . $inner . '</form>';
    };
    echo '<h2>Decide</h2><p>';
    foreach ( array( 'approved' => 'Approve', 'declined' => 'Decline', 'new' => 'Mark as new' ) as $k => $label ) {
        if ( $k === $st ) { continue; }
        echo $form( '<input type="hidden" name="do" value="' . $k . '"><button class="button' . ( $k === 'approved' ? ' button-primary' : '' ) . '">' . esc_html( $label ) . '</button> ' );
    }
    echo '</p><p class="description">Approving doesn\'t email the rescue or add them to the game. Write to them yourself, and add them to the Pet Game with the draft below.</p>';

    echo '<h2><label for="arr-notes">Your notes</label></h2>' . $form( '<input type="hidden" name="do" value="notes">'
        . '<textarea id="arr-notes" name="volta_notes" rows="4" class="large-text" style="max-width:52rem">' . esc_textarea( (string) get_post_meta( $id, '_arr_notes', true ) ) . '</textarea>'
        . '<p><button class="button">Save notes</button></p>' );

    echo '<h2><label for="arr-json">rescue.json draft</label></h2>'
       . '<p class="description">A start for the rescue\'s file in the Pet Game (arcade/pets/rescues/&lt;id&gt;/rescue.json). Colors are guessed; check them, add the logo file and the animals list.</p>'
       . '<textarea id="arr-json" readonly rows="18" class="large-text code" style="max-width:52rem">' . esc_textarea( arr_rescue_json( $d ) ) . '</textarea>';

    echo '<h2>Delete</h2>' . $form( '<input type="hidden" name="do" value="delete"><button class="button button-link-delete" onclick="return confirm(\'Delete this request for good?\')">Delete this request</button>' );
    echo '</div>';
}

/** The rescue.json the Pet Game reads, filled in from a request. */
function arr_rescue_json( $d ) {
    $name = (string) ( $d['name'] ?? '' );
    $short = trim( preg_replace( '/\s+(animal\s+)?(rescue|shelter|society)( inc\.?)?$/i', '', $name ) ) ?: $name;
    preg_match_all( '/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/i', (string) ( $d['colors'] ?? '' ), $m );
    $hex = array_map( 'strtolower', $m[0] );
    $src = (string) ( $d['source'] ?? '' ); $pl = (string) ( $d['pets_link'] ?? '' );
    $species = array();
    foreach ( (array) ( $d['species'] ?? array() ) as $s ) { if ( $s === 'cats' ) { $species[] = 'cat'; } elseif ( $s === 'dogs' ) { $species[] = 'dog'; } }
    $j = array(
        'id' => sanitize_title( $name ),
        'name' => $name,
        'shortName' => $short,
        'arcadeTitle' => $short . ' Arcade',
        'tagline' => '',
        'location' => (string) ( $d['city'] ?? '' ),
        'logo' => '',
        'logoAlt' => $name . ' logo',
        'colors' => array( 'primary' => $hex[0] ?? '#2f6fb3', 'accent' => $hex[1] ?? '#f2b134', 'background' => '#14122b', 'surface' => '#fbf7ee', 'text' => '#1b1b1b' ),
        'links' => array(
            'website' => (string) ( $d['website'] ?? '' ),
            'adopt' => (string) ( ( $d['adopt'] ?? '' ) ?: ( $src === 'site' ? $pl : '' ) ),
            'apply' => '', 'foster' => '',
            'donate' => (string) ( $d['donate'] ?? '' ),
            'happyTails' => '',
            'petfinder' => $src === 'petfinder' ? $pl : '',
            'wagtopia' => $src === 'wagtopia' ? $pl : '',
        ),
        'species' => $species ?: array( 'cat', 'dog' ),
        'pets' => array( 'source' => 'csv', 'url' => 'pets.csv' ),
        'photoCredit' => 'Photos: ' . $name,
        'credit' => true,
    );
    return wp_json_encode( $j, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE );
}
