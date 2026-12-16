<?php
/**
 * Plans: every arcade account is on a plan, so a paid plan can be turned on later without touching anyone's account.
 *
 * Today everyone is on Free, and every game is free to play. The idea for later is Duolingo's: the games stay free,
 * and a paid plan gives more room and extras (for now, more Raeomatic skies). Each account keeps its plan in
 * user meta:
 *   arc_plan        the plan's id ("free", "plus")
 *   arc_plan_until  when a paid plan ends (a Unix time), or 0 for no end; once it's past, the account counts as Free
 *   arc_plan_how    how it was set ("sign-up", "admin", later "stripe")
 *   arc_plan_log    the last 20 changes, newest last
 *
 * To open a paid plan later: set 'live' => true for it below, and give it a way to pay (Stripe Checkout, as
 * voltarae.com's sign-ups do) whose webhook calls arc_set_plan( $uid, 'plus', $until, 'stripe' ). Nothing else
 * has to change: limits are read through arc_plan_limit(), and the account page, the API and Users → Arcade users
 * already show the plan.
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }

const ARC_PLAN_DEFAULT = 'free';
const ARC_PLANS_V = '1';

/** Every plan: name, whether it can be had yet, and its limits. Add or change one with the arc_plans filter. */
function arc_plans() {
    return apply_filters( 'arc_plans', array(
        'free' => array( 'name' => 'Free', 'live' => true,  'starmaticSkies' => 12 ),
        'plus' => array( 'name' => 'Plus', 'live' => false, 'starmaticSkies' => 50 ),
    ) );
}
/** The plan this account is on now: its id. A paid plan that has ended counts as Free. */
function arc_plan( $uid = 0 ) {
    $uid = $uid ? (int) $uid : get_current_user_id();
    $all = arc_plans();
    $p = (string) get_user_meta( $uid, 'arc_plan', true );
    if ( ! isset( $all[ $p ] ) ) { return ARC_PLAN_DEFAULT; }
    $until = (int) get_user_meta( $uid, 'arc_plan_until', true );
    return ( $until && $until < time() ) ? ARC_PLAN_DEFAULT : $p;
}
/** The plan as the API and the account page show it. */
function arc_plan_info( $uid = 0 ) {
    $uid = $uid ? (int) $uid : get_current_user_id();
    $all = arc_plans(); $id = arc_plan( $uid );
    $until = $id === ARC_PLAN_DEFAULT ? 0 : (int) get_user_meta( $uid, 'arc_plan_until', true );
    return array( 'id' => $id, 'name' => (string) $all[ $id ]['name'], 'until' => $until, 'paid' => $id !== ARC_PLAN_DEFAULT );
}
/** One limit of this account's plan, like 'starmaticSkies'. */
function arc_plan_limit( $uid, $what, $fallback = 0 ) {
    $all = arc_plans(); $plan = $all[ arc_plan( $uid ) ];
    return isset( $plan[ $what ] ) ? (int) $plan[ $what ] : (int) $fallback;
}
/** Put an account on a plan. $until: when it ends (0: no end). Returns false for a plan that doesn't exist. */
function arc_set_plan( $uid, $plan, $until = 0, $how = '' ) {
    $all = arc_plans();
    if ( ! isset( $all[ $plan ] ) || ! get_userdata( $uid ) ) { return false; }
    $until = $plan === ARC_PLAN_DEFAULT ? 0 : max( 0, (int) $until );
    update_user_meta( $uid, 'arc_plan', $plan );
    update_user_meta( $uid, 'arc_plan_until', $until );
    update_user_meta( $uid, 'arc_plan_how', sanitize_key( $how ) );
    $log = get_user_meta( $uid, 'arc_plan_log', true ); $log = is_array( $log ) ? $log : array();
    $log[] = array( 'plan' => $plan, 'until' => $until, 'how' => sanitize_key( $how ), 'at' => time() );
    update_user_meta( $uid, 'arc_plan_log', array_slice( $log, -20 ) );
    return true;
}

/* A new account starts on Free, marked. */
add_action( 'user_register', function ( $uid ) {
    if ( ! get_user_meta( $uid, 'arc_plan', true ) ) { arc_set_plan( $uid, ARC_PLAN_DEFAULT, 0, 'sign-up' ); }
} );
/* Accounts made before plans existed get Free once. */
add_action( 'init', function () {
    if ( wp_installing() || get_option( 'arc_plans_v' ) === ARC_PLANS_V ) { return; }
    foreach ( get_users( array( 'role__in' => array( 'arcade_player', 'administrator' ), 'fields' => 'ID' ) ) as $uid ) {
        if ( ! get_user_meta( $uid, 'arc_plan', true ) ) { arc_set_plan( (int) $uid, ARC_PLAN_DEFAULT, 0, 'start' ); }
    }
    update_option( 'arc_plans_v', ARC_PLANS_V );
}, 6 );

/* "Download my data" includes the plan. */
add_filter( 'arc_export', function ( $out, $uid ) {
    $out['plan'] = arc_plan_info( $uid );
    return $out;
}, 5, 2 );

/* ------------------------------------------------------------------ */
/* where the plan shows                                                */
/* ------------------------------------------------------------------ */

/** "Free", or "Plus until 3 March 2027". */
function arc_plan_label( $uid ) {
    $p = arc_plan_info( $uid );
    return $p['until'] ? sprintf( '%s until %s', $p['name'], wp_date( get_option( 'date_format' ), $p['until'] ) ) : $p['name'];
}
/** The player's account page: which plan they're on. Paid plans aren't offered yet, so nothing to buy here. */
function arc_plan_html( $uid ) {
    $p = arc_plan_info( $uid );
    $what = $p['paid'] ? 'Thanks for supporting the arcade.' : 'Every game is free to play.';
    return '<p class="hint" id="plan">Your plan: <b>' . esc_html( arc_plan_label( $uid ) ) . '</b>. ' . esc_html( $what ) . '</p>';
}
/** The plan picker on a player's Edit screen (Users → Arcade users → Edit). */
function arc_plan_select( $uid ) {
    $now = arc_plan( $uid ); $until = (int) get_user_meta( $uid, 'arc_plan_until', true );
    $out = '<select id="arc-plan" name="arc_plan">';
    foreach ( arc_plans() as $id => $p ) {
        $out .= '<option value="' . esc_attr( $id ) . '"' . selected( $now, $id, false ) . '>' . esc_html( $p['name'] . ( $p['live'] ? '' : ' (not offered yet)' ) ) . '</option>';
    }
    $out .= '</select> <label>until <input type="date" name="arc_plan_until" value="' . esc_attr( $until && $now !== ARC_PLAN_DEFAULT ? wp_date( 'Y-m-d', $until ) : '' ) . '"></label>';
    $how = (string) get_user_meta( $uid, 'arc_plan_how', true );
    return $out . '<p class="description">Leave the date empty for no end. ' . ( $how ? 'Last set by: ' . esc_html( $how ) . '.' : '' ) . ' Everyone is on Free until a paid plan opens.</p>';
}
function arc_plan_save_from_profile( $uid ) {
    if ( ! isset( $_POST['arc_plan'] ) ) { return; }
    $plan = sanitize_key( wp_unslash( $_POST['arc_plan'] ) );
    $date = sanitize_text_field( wp_unslash( $_POST['arc_plan_until'] ?? '' ) );
    $until = preg_match( '/^\d{4}-\d{2}-\d{2}$/', $date ) ? (int) strtotime( $date . ' 23:59:59 ' . wp_timezone_string() ) : 0;
    if ( $plan === arc_plan( $uid ) && $until === (int) get_user_meta( $uid, 'arc_plan_until', true ) ) { return; }
    arc_set_plan( $uid, $plan, $until, 'admin' );
}
