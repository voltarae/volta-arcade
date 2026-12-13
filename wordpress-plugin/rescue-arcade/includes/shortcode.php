<?php
/**
 * [rescue_arcade] puts the arcade on a page, in a frame that grows to fit it.
 *
 *   [rescue_arcade]                    the arcade home with every game
 *   [rescue_arcade game="cards"]       Pet Card Shop: collectible cards of adoptable animals
 *   [rescue_arcade game="happy-tails"] Happy Tails cards of adopted animals
 *   [rescue_arcade game="maze"]        Rescue Run, the maze game
 *   [rescue_arcade game="quiz"]        Paws & Facts, the pet facts game show
 *   [rescue_arcade game="school"]      Foster School, the pet care quiz
 *   [rescue_arcade game="builder"]     Pixel Studio (photo to 16-bit portrait)
 *   [rescue_arcade game="foster"]      Foster Home, the pet care game
 *   height="700"                       starting height in pixels, before the arcade measures itself
 */

defined( 'ABSPATH' ) || exit;

const VRA_GAMES = array(
	'home'        => array( 'index.html', array(), 'Arcade' ),
	'cards'       => array( 'rescues.html', array( 'deck' => 'adoptable' ), 'Pet Card Shop' ),
	'happy-tails' => array( 'rescues.html', array( 'deck' => 'adopted' ), 'Happy Tails cards' ),
	'maze'        => array( 'maze.html', array(), 'Rescue Run maze game' ),
	'quiz'        => array( 'quiz.html', array(), 'Paws & Facts quiz' ),
	'school'      => array( 'school.html', array(), 'Foster School quiz' ),
	'builder'     => array( 'builder.html', array(), 'Pixel Studio' ),
	'foster'      => array( 'foster.html', array(), 'Foster Home care game' ),
);

/** Address of an arcade page inside the plugin, set to read this site's rescue. */
function vra_app_url( $game = 'home', $embed = true ) {
	$g     = VRA_GAMES[ $game ] ?? VRA_GAMES['home'];
	$query = array_merge( $g[1], array(
		'rescue' => 'site',
		'api'    => vra_rest_path(),
		'v'      => VRA_VERSION,
	) );
	if ( $embed ) {
		$query['embed'] = '1';
	}
	return VRA_URL . 'app/' . $g[0] . '?' . http_build_query( $query, '', '&', PHP_QUERY_RFC3986 );
}

add_shortcode( 'rescue_arcade', function ( $atts ) {
	$a      = shortcode_atts( array( 'game' => 'home', 'height' => '760' ), $atts, 'rescue_arcade' );
	$game   = array_key_exists( $a['game'], VRA_GAMES ) ? $a['game'] : 'home';
	$height = max( 320, min( 4000, absint( $a['height'] ) ) );
	$s      = vra_get();
	$title  = 'home' === $game ? vra_title( $s ) : vra_title( $s ) . ': ' . VRA_GAMES[ $game ][2];

	wp_enqueue_script( 'rescue-arcade-frame', VRA_URL . 'assets/frame.js', array(), VRA_VERSION, true );
	wp_enqueue_style( 'rescue-arcade-frame', VRA_URL . 'assets/frame.css', array(), VRA_VERSION );

	return sprintf(
		'<div class="vra-arcade"><iframe class="vra-frame" src="%1$s" title="%2$s" style="height:%3$dpx" loading="lazy" allow="fullscreen"></iframe>'
		. '<p class="vra-open"><a href="%4$s" target="_blank" rel="noopener">%5$s<span class="screen-reader-text"> %6$s</span></a></p></div>',
		esc_url( vra_app_url( $game ) ),
		esc_attr( $title ),
		$height,
		esc_url( vra_app_url( $game, false ) ),
		esc_html__( 'Open the arcade full screen', 'rescue-arcade' ),
		esc_html__( '(opens in a new tab)', 'rescue-arcade' )
	);
} );
