<?php
/**
 * Read-only endpoints the arcade loads: /wp-json/rescue-arcade/v1/rescue and /pets.
 * They hold only what the rescue shows the public anyway: its name, logo, colors, links,
 * and its published animals.
 */

defined( 'ABSPATH' ) || exit;

add_action( 'rest_api_init', function () {
	register_rest_route( 'rescue-arcade/v1', '/rescue', array(
		'methods'             => 'GET',
		'callback'            => 'vra_rest_rescue',
		'permission_callback' => '__return_true',
	) );
	register_rest_route( 'rescue-arcade/v1', '/pets', array(
		'methods'             => 'GET',
		'callback'            => 'vra_rest_pets',
		'permission_callback' => '__return_true',
	) );
} );

/** The REST address as a path on this site (works with or without pretty permalinks). */
function vra_rest_path( $route = '' ) {
	$url  = rest_url( 'rescue-arcade/v1/' . $route );
	$path = wp_make_link_relative( $url );
	return '' === $path ? '/' : $path;
}

function vra_rescue_config() {
	$s    = vra_get();
	$logo = $s['logo_id'] ? wp_get_attachment_image_url( $s['logo_id'], 'medium' ) : '';
	$config = array(
		'id'           => 'site',
		'name'         => $s['name'],
		'shortName'    => $s['short_name'] ? $s['short_name'] : $s['name'],
		'arcadeTitle'  => vra_title( $s ),
		'tagline'      => $s['tagline'],
		'location'     => $s['location'],
		'logo'         => $logo ? $logo : '',
		'logoAlt'      => $s['logo_alt'] ? $s['logo_alt'] : trim( $s['name'] . ' logo' ),
		'icon'         => (string) get_site_icon_url( 192 ),
		'colors'       => $s['colors'],
		'links'        => (object) $s['links'],
		'species'      => $s['species'],
		'pets'         => array( 'source' => 'json', 'url' => vra_rest_path( 'pets' ) ),
		'photoCredit'  => $s['photo_credit'],
		'credit'       => (bool) $s['credit'],
		'share'        => $s['share'] ? apply_filters( 'vra_share_site', VRA_SHARE_SITE ) : '',
	);

	/**
	 * What the games know about the rescue. A site can add to it, for example links.prizes:
	 * the page where visitors trade the paw points they win by playing.
	 *
	 * @param array $config The rescue's details.
	 */
	return apply_filters( 'vra_rescue_config', $config );
}

function vra_rest_rescue() {
	$r = rest_ensure_response( vra_rescue_config() );
	$r->header( 'Cache-Control', 'no-cache' );
	return $r;
}

function vra_rest_pets() {
	$r = rest_ensure_response( vra_pets() );
	$r->header( 'Cache-Control', 'no-cache' );
	return $r;
}
