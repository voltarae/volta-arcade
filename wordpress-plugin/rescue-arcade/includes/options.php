<?php
/**
 * Settings: defaults, reading and cleaning what the settings page saves.
 * Everything lives in one option, vra_settings.
 */

defined( 'ABSPATH' ) || exit;

const VRA_COLORS = array( 'primary', 'accent', 'background', 'surface', 'text' );
const VRA_LINKS  = array( 'website', 'adopt', 'apply', 'foster', 'donate', 'happyTails', 'petfinder', 'wagtopia' );
// Where visitors' pixel pets go when a rescue turns sharing on.
const VRA_SHARE_SITE = 'https://arcade.voltarae.com';
const VRA_FIELDS = array( 'status', 'species', 'breed', 'sex', 'age', 'size' );

function vra_defaults() {
	$name = wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES );
	return array(
		'name'           => $name,
		'short_name'     => $name,
		'arcade_title'   => $name ? $name . ' Arcade' : 'Rescue Arcade',
		'tagline'        => 'Play games, meet our animals, learn to care for pets.',
		'location'       => '',
		'logo_id'        => 0,
		'logo_alt'       => '',
		'colors'         => array(
			'primary'    => '#2f6fb3',
			'accent'     => '#f2b134',
			'background' => '#14122b',
			'surface'    => '#fbf7ee',
			'text'       => '#1b1b1b',
		),
		'links'          => array( 'website' => home_url( '/' ) ),
		'species'        => array( 'cat', 'dog' ),
		'source'         => post_type_exists( 'dog' ) ? 'posts' : 'list',
		'post_type'      => post_type_exists( 'dog' ) ? 'dog' : '',
		'fields'         => array(),       // which custom field holds status, sex, age… for each animal post
		'adopted_values' => '',            // field values that mean adopted (besides the usual words)
		'pending_values' => '',
		'tagline_from'   => 'excerpt',     // excerpt | none
		'list_text'      => '',            // pasted CSV or JSON, for the "list" source
		'phone'          => '',            // phone to hours are printed on the flyers
		'email'          => '',
		'address'        => '',
		'hours'          => '',
		'photo_credit'   => '',
		'credit'         => 1,
		'share'          => 0,             // visitors can send their pixel pets to Volta's Arcade
	);
}

/** The arcade's title: the one set, or the rescue's name + " Arcade". */
function vra_title( $s ) {
	if ( $s['arcade_title'] ) {
		return $s['arcade_title'];
	}
	return $s['name'] ? $s['name'] . ' Arcade' : 'Rescue Arcade';
}

function vra_get() {
	$saved = get_option( 'vra_settings', array() );
	$d     = vra_defaults();
	$s     = is_array( $saved ) ? array_merge( $d, $saved ) : $d;
	foreach ( array( 'colors', 'links', 'fields' ) as $k ) {
		$s[ $k ] = array_merge( (array) $d[ $k ], is_array( $s[ $k ] ) ? $s[ $k ] : array() );
	}
	return $s;
}

/** A custom field name: letters, numbers, _ - : and . only. */
function vra_clean_key( $k ) {
	return substr( preg_replace( '/[^A-Za-z0-9_\-:.]/', '', (string) $k ), 0, 120 );
}

function vra_sanitize( $in ) {
	$d   = vra_defaults();
	$in  = is_array( $in ) ? wp_unslash( $in ) : array();
	$out = array();

	foreach ( array( 'name', 'short_name', 'arcade_title', 'location', 'logo_alt', 'phone', 'address', 'hours', 'photo_credit' ) as $k ) {
		$out[ $k ] = sanitize_text_field( $in[ $k ] ?? '' );
	}
	$out['tagline'] = sanitize_text_field( $in['tagline'] ?? '' );
	$out['email']   = sanitize_email( $in['email'] ?? '' );
	$out['logo_id'] = absint( $in['logo_id'] ?? 0 );
	if ( $out['logo_id'] && ! wp_attachment_is_image( $out['logo_id'] ) ) {
		$out['logo_id'] = 0;
	}

	$out['colors'] = array();
	foreach ( VRA_COLORS as $c ) {
		$v                   = sanitize_hex_color( $in['colors'][ $c ] ?? '' );
		$out['colors'][ $c ] = $v ? strtolower( $v ) : $d['colors'][ $c ];
	}

	$out['links'] = array();
	foreach ( VRA_LINKS as $l ) {
		$v = trim( (string) ( $in['links'][ $l ] ?? '' ) );
		$v = $v ? esc_url_raw( $v, array( 'http', 'https', 'mailto' ) ) : '';
		if ( $v ) {
			$out['links'][ $l ] = $v;
		}
	}

	$species        = array_values( array_intersect( array( 'cat', 'dog' ), (array) ( $in['species'] ?? array() ) ) );
	$out['species'] = $species ? $species : array( 'cat', 'dog' );

	$out['source']    = in_array( $in['source'] ?? '', array( 'posts', 'list' ), true ) ? $in['source'] : 'list';
	$pt               = sanitize_key( $in['post_type'] ?? '' );
	$out['post_type'] = ( $pt && in_array( $pt, vra_post_type_choices(), true ) ) ? $pt : '';

	$out['fields'] = array();
	foreach ( VRA_FIELDS as $f ) {
		$out['fields'][ $f ] = vra_clean_key( $in['fields'][ $f ] ?? '' );
	}
	$out['adopted_values'] = sanitize_text_field( $in['adopted_values'] ?? '' );
	$out['pending_values'] = sanitize_text_field( $in['pending_values'] ?? '' );
	$out['tagline_from']   = ( $in['tagline_from'] ?? '' ) === 'none' ? 'none' : 'excerpt';
	$out['credit']         = empty( $in['credit'] ) ? 0 : 1;
	$out['share']          = empty( $in['share'] ) ? 0 : 1;

	// The pasted list is never shown as HTML: it is read into plain values for the arcade.
	$list = (string) ( $in['list_text'] ?? '' );
	if ( strlen( $list ) > 1048576 ) {
		add_settings_error( 'vra_settings', 'vra_list_big', __( 'The animal list is over 1 MB, so it was not saved. Try a shorter list or fewer columns.', 'rescue-arcade' ) );
		$list = (string) ( vra_get()['list_text'] ?? '' );
	}
	$out['list_text'] = wp_check_invalid_utf8( $list );
	if ( 'list' === $out['source'] && '' !== trim( $out['list_text'] ) && ! vra_parse_list( $out['list_text'] ) ) {
		add_settings_error( 'vra_settings', 'vra_list_bad', __( 'The animal list could not be read. Paste a CSV with a header row (Name, Species, Status…) or the pets.json from Rescue Setup.', 'rescue-arcade' ) );
	}
	if ( 'posts' === $out['source'] && ! $out['post_type'] ) {
		add_settings_error( 'vra_settings', 'vra_no_type', __( 'Pick the kind of post that holds your animals, or switch to a pasted list.', 'rescue-arcade' ) );
	}

	delete_transient( 'vra_pets' );
	return $out;
}

/** Public post types that could hold animals (not pages, media or menus). */
function vra_post_type_choices() {
	$types = get_post_types( array( 'public' => true ), 'names' );
	unset( $types['attachment'], $types['page'] );
	return array_values( $types );
}
