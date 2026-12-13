<?php
/**
 * Saved scores and the arcade high-score boards.
 *
 * One row per player, game and board: their best score, how many times they've played and their last score.
 * A "board" splits one game into separate lists, like one rescue's Rescue Run or one quiz topic.
 * Only games in the list below (filter: arcade_games) can save scores, and only up to each game's highest possible score.
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }

const ARC_DB_V = '1';

function arc_table() { global $wpdb; return $wpdb->prefix . 'arcade_scores'; }

add_action( 'init', function () {
    if ( wp_installing() || get_option( 'arc_db_v' ) === ARC_DB_V ) { return; }
    global $wpdb;
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    $t = arc_table(); $c = $wpdb->get_charset_collate();
    dbDelta( "CREATE TABLE $t (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  user_id bigint(20) unsigned NOT NULL,
  game varchar(64) NOT NULL,
  board varchar(80) NOT NULL DEFAULT '',
  best bigint(20) NOT NULL DEFAULT 0,
  best_at datetime NOT NULL,
  best_extra text NULL,
  last_score bigint(20) NOT NULL DEFAULT 0,
  last_at datetime NOT NULL,
  plays int(10) unsigned NOT NULL DEFAULT 0,
  PRIMARY KEY  (id),
  UNIQUE KEY player_game (user_id,game,board),
  KEY game_board (game,board,best)
) $c;" );
    update_option( 'arc_db_v', ARC_DB_V );
}, 6 );

/**
 * The games that keep scores. name: shown on the account page. max: the highest score a real game can reach.
 * low: true when a lower score is better (like a time).
 */
function arc_games() {
    $games = array(
        'pets-rescue-run' => array( 'name' => 'Rescue Run (Pet Game maze)', 'max' => 5000000 ),
        'pets-quiz'       => array( 'name' => 'Paws & Facts quiz', 'max' => 100000 ),
        'pets-school'     => array( 'name' => 'Foster School quiz', 'max' => 100000 ),
        'pets-whoswho'    => array( 'name' => 'Who\'s who (rescue flash cards)', 'max' => 1000000 ),
        // The plant games (arcade/plants/). Their boards are split by plant deck.
        'plants-pollinator-maze'      => array( 'name' => 'Pollinator Maze', 'max' => 10000000 ),
        'plants-right-plant'          => array( 'name' => 'Right Plant, Right Place', 'max' => 10000000 ),
        'plants-guess-the-guests'     => array( 'name' => 'Guess the Guests', 'max' => 10000000 ),
        'plants-study-flip'           => array( 'name' => 'Study Flip', 'max' => 10000000 ),
        'plants-name-that-plant'      => array( 'name' => 'Name That Plant', 'max' => 10000000 ),
        'plants-sci-name-match'       => array( 'name' => 'Sci-Name Match', 'max' => 10000000 ),
        'plants-feature-quiz'         => array( 'name' => 'Feature Quiz', 'max' => 10000000 ),
        'plants-what-blooms-next'     => array( 'name' => 'What Blooms Next', 'max' => 10000000 ),
        'plants-odd-one-out'          => array( 'name' => 'Odd One Out', 'max' => 10000000 ),
        'plants-pollinator-cards'     => array( 'name' => 'Pollinator Flash Cards', 'max' => 10000000 ),
        'plants-name-that-pollinator' => array( 'name' => 'Name That Pollinator', 'max' => 10000000 ),
    );
    return apply_filters( 'arcade_games', $games );
}
/** How a score reads, where the game sent one (like "9/10 (90%)"); otherwise the number. */
function arc_disp( $extra_json, $score ) {
    $x = $extra_json ? json_decode( $extra_json, true ) : null;
    return ( is_array( $x ) && isset( $x['disp'] ) && is_string( $x['disp'] ) && $x['disp'] !== '' ) ? $x['disp'] : number_format_i18n( (int) $score );
}
function arc_clean_board( $b ) { return substr( preg_replace( '/[^a-z0-9:_-]/', '', strtolower( (string) $b ) ), 0, 80 ); }
function arc_low( $game ) { $g = arc_games(); return ! empty( $g[ $game ]['low'] ); }

/** Save one finished game. Returns the player's best, whether it's new, and their place on the board. */
function arc_save_score( $uid, $game, $board, $score, $extra = array() ) {
    global $wpdb; $t = arc_table(); $now = current_time( 'mysql', true );
    $low = arc_low( $game );
    $row = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM $t WHERE user_id=%d AND game=%s AND board=%s", $uid, $game, $board ) );
    $extra = $extra ? wp_json_encode( $extra ) : null;
    if ( ! $row ) {
        $wpdb->insert( $t, array( 'user_id' => $uid, 'game' => $game, 'board' => $board, 'best' => $score, 'best_at' => $now, 'best_extra' => $extra,
            'last_score' => $score, 'last_at' => $now, 'plays' => 1 ) );
        $best = $score; $isBest = true;
    } else {
        $isBest = $low ? $score < (int) $row->best : $score > (int) $row->best;
        $set = array( 'last_score' => $score, 'last_at' => $now, 'plays' => (int) $row->plays + 1 );
        if ( $isBest ) { $set += array( 'best' => $score, 'best_at' => $now, 'best_extra' => $extra ); }
        $wpdb->update( $t, $set, array( 'id' => $row->id ) );
        $best = $isBest ? $score : (int) $row->best;
        if ( ! $isBest ) { $extra = $row->best_extra; }
    }
    return array( 'best' => $best, 'bestDisp' => arc_disp( $extra, $best ), 'newBest' => $isBest, 'rank' => arc_rank( $uid, $game, $board, $best ) );
}

/** The player's place on the board (1 is the top), counting only players shown on the boards. */
function arc_rank( $uid, $game, $board, $best ) {
    global $wpdb; $t = arc_table();
    $cmp = arc_low( $game ) ? '<' : '>';
    $hidden = arc_hidden_ids();
    $not = $hidden ? ' AND user_id NOT IN (' . implode( ',', array_map( 'intval', $hidden ) ) . ')' : '';
    if ( in_array( (int) $uid, $hidden, true ) ) { return null; }
    return 1 + (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM $t WHERE game=%s AND board=%s AND best $cmp %d$not", $game, $board, $best ) );
}

/** Players kept off the public boards: by their own choice, or hidden by an administrator. */
function arc_hidden_ids() {
    static $ids = null;
    if ( $ids === null ) { $ids = array_map( 'intval', get_users( array( 'meta_key' => 'arc_hide', 'fields' => 'ID' ) ) ); }
    return $ids;
}

/** The top of a board: player names and best scores. */
function arc_board( $game, $board, $limit = 10 ) {
    global $wpdb; $t = arc_table();
    $order = arc_low( $game ) ? 'ASC' : 'DESC';
    $hidden = arc_hidden_ids();
    $not = $hidden ? ' AND s.user_id NOT IN (' . implode( ',', array_map( 'intval', $hidden ) ) . ')' : '';
    $rows = $wpdb->get_results( $wpdb->prepare(
        "SELECT s.user_id, s.best, s.best_at, s.best_extra, u.display_name FROM $t s JOIN {$wpdb->users} u ON u.ID = s.user_id
         WHERE s.game=%s AND s.board=%s$not ORDER BY s.best $order, s.best_at ASC LIMIT %d", $game, $board, $limit ) );
    $me = get_current_user_id(); $out = array(); $i = 0;
    foreach ( $rows as $r ) {
        $out[] = array( 'rank' => ++$i, 'name' => $r->display_name, 'score' => (int) $r->best, 'disp' => arc_disp( $r->best_extra, $r->best ), 'when' => mysql2date( 'Y-m-d', $r->best_at ), 'me' => (int) $r->user_id === $me );
    }
    return $out;
}

/** Every score this player has saved. */
function arc_my_scores( $uid ) {
    global $wpdb; $t = arc_table(); $games = arc_games();
    $rows = $wpdb->get_results( $wpdb->prepare( "SELECT game, board, best, best_at, best_extra, plays, last_score, last_at FROM $t WHERE user_id=%d ORDER BY last_at DESC", $uid ) );
    return array_map( function ( $r ) use ( $games ) {
        return array( 'game' => $r->game, 'gameName' => isset( $games[ $r->game ] ) ? $games[ $r->game ]['name'] : $r->game, 'board' => $r->board,
            'best' => (int) $r->best, 'bestDisp' => arc_disp( $r->best_extra, $r->best ), 'bestAt' => mysql2date( 'c', $r->best_at, false ), 'plays' => (int) $r->plays,
            'last' => (int) $r->last_score, 'lastAt' => mysql2date( 'c', $r->last_at, false ) );
    }, $rows );
}
function arc_forget_scores( $uid ) { global $wpdb; $wpdb->delete( arc_table(), array( 'user_id' => (int) $uid ) ); }
function arc_score_count( $uid ) { global $wpdb; $t = arc_table(); return (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM $t WHERE user_id=%d", $uid ) ); }

/* A deleted account's scores go with it, however it was deleted. */
add_action( 'delete_user', 'arc_forget_scores' );
add_action( 'wpmu_delete_user', 'arc_forget_scores' );

add_action( 'rest_api_init', function () {
    $ns = 'arcade/v1';
    register_rest_route( $ns, '/scores', array(
        'methods' => 'POST',
        'permission_callback' => function () {
            if ( ! is_user_logged_in() ) { return arc_err( 'arc_out', 'Log in to save scores.', 401 ); }
            return arc_can() ? true : arc_err( 'arc_no', 'This account isn\'t an arcade account.', 403 );
        },
        'callback' => function ( WP_REST_Request $r ) {
            $uid = get_current_user_id(); $games = arc_games();
            $game = (string) $r->get_param( 'game' );
            if ( ! isset( $games[ $game ] ) ) { return arc_err( 'arc_game', 'That game doesn\'t keep scores.', 400 ); }
            $board = arc_clean_board( $r->get_param( 'board' ) );
            $score = $r->get_param( 'score' );
            if ( ! is_numeric( $score ) || (int) $score != $score || $score < 0 || $score > $games[ $game ]['max'] ) { return arc_err( 'arc_score', 'That score can\'t be saved.', 400 ); }
            if ( ! arc_limit( 'score-' . $uid, 120, HOUR_IN_SECONDS ) ) { return arc_err( 'arc_slow', 'That\'s a lot of games! Scores will save again in a little while.', 429 ); }
            $extra = $r->get_param( 'extra' ); $clean = array();
            if ( is_array( $extra ) ) {
                foreach ( array_slice( $extra, 0, 6, true ) as $k => $v ) {
                    if ( is_scalar( $v ) ) { $clean[ substr( sanitize_key( $k ), 0, 24 ) ] = is_string( $v ) ? substr( sanitize_text_field( $v ), 0, 60 ) : $v; }
                }
            }
            return arc_save_score( $uid, $game, $board, (int) $score, $clean );
        },
    ) );
    register_rest_route( $ns, '/scores', array(
        'methods' => 'GET',
        'permission_callback' => '__return_true',
        'callback' => function ( WP_REST_Request $r ) {
            $games = arc_games(); $game = (string) $r->get_param( 'game' );
            if ( ! isset( $games[ $game ] ) ) { return arc_err( 'arc_game', 'That game doesn\'t keep scores.', 400 ); }
            if ( arc_settings()['boards'] !== '1' ) { return array( 'off' => true, 'scores' => array() ); }
            $limit = max( 1, min( 25, (int) ( $r->get_param( 'limit' ) ?: 10 ) ) );
            $res = rest_ensure_response( array( 'game' => $game, 'board' => arc_clean_board( $r->get_param( 'board' ) ),
                'scores' => arc_board( $game, arc_clean_board( $r->get_param( 'board' ) ), $limit ) ) );
            $res->header( 'Cache-Control', 'no-store' );
            return $res;
        },
    ) );
    register_rest_route( $ns, '/me/scores', array(
        'methods' => 'DELETE',
        'permission_callback' => function () { return is_user_logged_in() && arc_can() ? true : arc_err( 'arc_out', 'Log in to your arcade account.', 401 ); },
        'callback' => function () { arc_forget_scores( get_current_user_id() ); return array( 'ok' => true ); },
    ) );
} );
