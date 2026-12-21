<?php
/**
 * Users → Arcade users: every arcade player in one list, with WordPress's own user tools
 * (edit, send a password reset, delete) plus the arcade's own (take off the boards, clear scores).
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }

add_action( 'admin_menu', function () {
    add_users_page( 'Arcade users', 'Arcade users', 'list_users', 'arcade-users', 'arc_users_page' );
} );

/* the arcade's own actions: take a player off the boards (or back on), clear their scores */
add_action( 'admin_post_arc_user', function () {
    $uid = isset( $_REQUEST['user'] ) ? (int) $_REQUEST['user'] : 0;
    $do = isset( $_REQUEST['do'] ) ? (string) $_REQUEST['do'] : '';
    if ( ! $uid || ! current_user_can( 'edit_user', $uid ) ) { wp_die( 'You can\'t change this player.', 403 ); }
    check_admin_referer( 'arc_user_' . $do . '_' . $uid );
    $done = '';
    if ( $do === 'hide' ) { update_user_meta( $uid, 'arc_hide', 'admin' ); $done = 'hidden'; }
    elseif ( $do === 'show' ) { delete_user_meta( $uid, 'arc_hide' ); $done = 'shown'; }
    elseif ( $do === 'clear' ) { arc_forget_scores( $uid ); $done = 'cleared'; }
    wp_safe_redirect( add_query_arg( array( 'page' => 'arcade-users', 'arc_done' => $done, 's' => isset( $_REQUEST['s'] ) ? sanitize_text_field( wp_unslash( $_REQUEST['s'] ) ) : '' ), admin_url( 'users.php' ) ) );
    exit;
} );

function arc_user_action_url( $uid, $do ) {
    return add_query_arg( array( 'action' => 'arc_user', 'do' => $do, 'user' => $uid, '_wpnonce' => wp_create_nonce( 'arc_user_' . $do . '_' . $uid ) ), admin_url( 'admin-post.php' ) );
}

function arc_users_page() {
    if ( ! current_user_can( 'list_users' ) ) { return; }
    $s = isset( $_GET['s'] ) ? sanitize_text_field( wp_unslash( $_GET['s'] ) ) : '';
    $paged = max( 1, (int) ( $_GET['paged'] ?? 1 ) ); $per = 50;
    $q = new WP_User_Query( array( 'role' => 'arcade_player', 'number' => $per, 'paged' => $paged, 'orderby' => 'registered', 'order' => 'DESC',
        'search' => $s ? '*' . $s . '*' : '', 'search_columns' => array( 'user_login', 'user_email', 'display_name' ), 'count_total' => true ) );
    $total = (int) $q->get_total(); $users = $q->get_results();
    $bulk = wp_create_nonce( 'bulk-users' );
    $msgs = array( 'hidden' => 'That player is off the high-score boards. Their scores still save.', 'shown' => 'That player is back on the high-score boards.', 'cleared' => 'That player\'s scores are cleared.' );
    $done = isset( $_GET['arc_done'] ) ? (string) $_GET['arc_done'] : '';

    echo '<div class="wrap"><h1 class="wp-heading-inline">Arcade users</h1> <a class="page-title-action" href="' . esc_url( admin_url( 'user-new.php' ) ) . '">Add an arcade user</a><hr class="wp-header-end">';
    if ( isset( $msgs[ $done ] ) ) { echo '<div class="notice notice-success is-dismissible"><p>' . esc_html( $msgs[ $done ] ) . '</p></div>'; }
    echo '<p>Players who made a free account on the arcade. They log in on the arcade\'s own pages and never see this dashboard. '
       . 'To add one by hand, use <b>Add an arcade user</b> and pick the role <b>Arcade Player</b>. '
       . 'Sign-ups and the robot check are in <a href="' . esc_url( admin_url( 'options-general.php?page=arcade' ) ) . '">Settings → Arcade</a>.</p>';
    echo '<form method="get"><input type="hidden" name="page" value="arcade-users"><p class="search-box"><label class="screen-reader-text" for="arc-s">Search arcade users</label>'
       . '<input type="search" id="arc-s" name="s" value="' . esc_attr( $s ) . '"> <button class="button">Search arcade users</button></p></form>';
    echo '<p>' . esc_html( sprintf( _n( '%s arcade user', '%s arcade users', $total ), number_format_i18n( $total ) ) ) . '</p>';
    echo '<table class="wp-list-table widefat fixed striped"><thead><tr><th scope="col">Player name</th><th scope="col">Email</th><th scope="col">Joined</th><th scope="col">Plan</th><th scope="col">Saved scores</th><th scope="col">On the boards</th><th scope="col">Manage</th></tr></thead><tbody>';
    if ( ! $users ) { echo '<tr><td colspan="7">' . ( $s ? 'No arcade users match that search.' : 'No arcade users yet. They\'ll show here once people sign up.' ) . '</td></tr>'; }
    foreach ( $users as $u ) {
        $hide = get_user_meta( $u->ID, 'arc_hide', true );
        $board = ! $hide ? 'Yes' : ( $hide === 'admin' ? 'No (you took them off)' : 'No (their choice)' );
        $links = array();
        if ( current_user_can( 'edit_user', $u->ID ) ) {
            $links[] = '<a href="' . esc_url( get_edit_user_link( $u->ID ) ) . '">Edit<span class="screen-reader-text"> ' . esc_html( $u->display_name ) . '</span></a>';
            $links[] = '<a href="' . esc_url( add_query_arg( array( 'action' => 'resetpassword', 'users' => $u->ID, '_wpnonce' => $bulk ), admin_url( 'users.php' ) ) ) . '">Send password reset<span class="screen-reader-text"> to ' . esc_html( $u->display_name ) . '</span></a>';
            $links[] = $hide === 'admin'
                ? '<a href="' . esc_url( arc_user_action_url( $u->ID, 'show' ) ) . '">Put back on the boards<span class="screen-reader-text"> ' . esc_html( $u->display_name ) . '</span></a>'
                : ( ! $hide ? '<a href="' . esc_url( arc_user_action_url( $u->ID, 'hide' ) ) . '">Take off the boards<span class="screen-reader-text"> ' . esc_html( $u->display_name ) . '</span></a>' : '' );
            $links[] = '<a href="' . esc_url( arc_user_action_url( $u->ID, 'clear' ) ) . '" onclick="return confirm(\'Clear all of this player\\\'s saved scores?\')">Clear scores<span class="screen-reader-text"> for ' . esc_html( $u->display_name ) . '</span></a>';
        }
        if ( current_user_can( 'delete_user', $u->ID ) ) {
            $links[] = '<a class="submitdelete" href="' . esc_url( add_query_arg( array( 'action' => 'delete', 'user' => $u->ID, '_wpnonce' => $bulk ), admin_url( 'users.php' ) ) ) . '">Delete<span class="screen-reader-text"> ' . esc_html( $u->display_name ) . '</span></a>';
        }
        echo '<tr><td><strong>' . esc_html( $u->display_name ) . '</strong></td><td><a href="mailto:' . esc_attr( $u->user_email ) . '">' . esc_html( $u->user_email ) . '</a></td>'
           . '<td>' . esc_html( mysql2date( get_option( 'date_format' ), $u->user_registered ) ) . '</td><td>' . esc_html( arc_plan_label( $u->ID ) ) . '</td><td>' . intval( arc_score_count( $u->ID ) ) . '</td><td>' . esc_html( $board ) . '</td>'
           . '<td>' . implode( ' | ', array_filter( $links ) ) . '</td></tr>';
    }
    echo '</tbody></table>';
    $pages = (int) ceil( $total / $per );
    if ( $pages > 1 ) {
        echo '<nav class="tablenav" aria-label="Arcade users pages"><div class="tablenav-pages">' . paginate_links( array( 'base' => add_query_arg( 'paged', '%#%' ), 'format' => '', 'current' => $paged, 'total' => $pages ) ) . '</div></nav>';
    }
    echo '</div>';
}

/* On WordPress's own Users list: a quick way to see only arcade players, and their saved-score count. */
add_filter( 'manage_users_columns', function ( $c ) { $c['arc_scores'] = 'Arcade scores'; return $c; } );
add_filter( 'manage_users_custom_column', function ( $out, $col, $uid ) { return $col === 'arc_scores' ? (string) arc_score_count( $uid ) : $out; }, 10, 3 );

/* On a player's Edit screen: the arcade part of their account. */
function arc_profile_section( $user ) {
    if ( ! user_can( $user->ID, 'arcade_play' ) || ! current_user_can( 'edit_user', $user->ID ) ) { return; }
    $hide = get_user_meta( $user->ID, 'arc_hide', true );
    wp_nonce_field( 'arc_profile', '_arcprofile' );
    echo '<h2>Volta\'s Arcade</h2><table class="form-table" role="presentation">'
       . '<tr><th><label for="arc-plan">Plan</label></th><td>' . arc_plan_select( $user->ID ) . '</td></tr>'
       . '<tr><th>Saved scores</th><td>' . intval( arc_score_count( $user->ID ) ) . '</td></tr>'
       . '<tr><th>High-score boards</th><td><label><input type="checkbox" name="arc_hide_admin" value="1"' . checked( $hide === 'admin', true, false ) . '> Take this player off the high-score boards</label>'
       . ( $hide === 'self' ? '<p class="description">The player chose to stay off the boards.</p>' : '' ) . '</td></tr></table>';
}
add_action( 'edit_user_profile', 'arc_profile_section' );
add_action( 'show_user_profile', 'arc_profile_section' );
function arc_profile_save( $uid ) {
    if ( ! isset( $_POST['_arcprofile'] ) || ! wp_verify_nonce( $_POST['_arcprofile'], 'arc_profile' ) || ! current_user_can( 'edit_user', $uid ) ) { return; }
    $hide = get_user_meta( $uid, 'arc_hide', true );
    arc_plan_save_from_profile( $uid );
    if ( ! empty( $_POST['arc_hide_admin'] ) ) { update_user_meta( $uid, 'arc_hide', 'admin' ); }
    elseif ( $hide === 'admin' ) { delete_user_meta( $uid, 'arc_hide' ); }
}
add_action( 'edit_user_profile_update', 'arc_profile_save' );
add_action( 'personal_options_update', 'arc_profile_save' );
