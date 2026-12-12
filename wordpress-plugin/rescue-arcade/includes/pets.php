<?php
/**
 * The animal list the arcade shows: either the site's own animal posts, or a pasted list.
 * Plain values only; the arcade itself works out species, status and the rest.
 */

defined( 'ABSPATH' ) || exit;

const VRA_MAX_PETS = 500;

function vra_pets() {
	$cached = get_transient( 'vra_pets' );
	if ( is_array( $cached ) ) {
		return $cached;
	}
	$s    = vra_get();
	$pets = ( 'posts' === $s['source'] && $s['post_type'] ) ? vra_pets_from_posts( $s ) : vra_parse_list( $s['list_text'] );
	$pets = array_slice( is_array( $pets ) ? $pets : array(), 0, VRA_MAX_PETS );
	set_transient( 'vra_pets', $pets, 10 * MINUTE_IN_SECONDS );
	return $pets;
}

// A changed animal post shows in the arcade right away.
add_action( 'save_post', function ( $post_id, $post ) {
	$s = vra_get();
	if ( $post && $post->post_type === $s['post_type'] ) {
		delete_transient( 'vra_pets' );
	}
}, 10, 2 );
add_action( 'deleted_post', function () { delete_transient( 'vra_pets' ); } );

/** Comma-separated words, lowercased, for matching field values. */
function vra_words( $text ) {
	return array_values( array_filter( array_map( function ( $w ) {
		return strtolower( trim( $w ) );
	}, explode( ',', (string) $text ) ) ) );
}

/** One custom field as plain text (arrays become "a, b"). */
function vra_field( $post_id, $key ) {
	if ( ! $key ) {
		return '';
	}
	$v = get_post_meta( $post_id, $key, true );
	if ( is_array( $v ) ) {
		$v = implode( ', ', array_filter( array_map( function ( $x ) {
			return is_scalar( $x ) ? (string) $x : '';
		}, $v ) ) );
	}
	return is_scalar( $v ) ? trim( wp_strip_all_tags( (string) $v ) ) : '';
}

function vra_text( $html ) {
	return trim( html_entity_decode( wp_strip_all_tags( (string) $html ), ENT_QUOTES, 'UTF-8' ) );
}

function vra_pets_from_posts( $s ) {
	$posts = get_posts( array(
		'post_type'        => $s['post_type'],
		'post_status'      => 'publish',     // only what visitors can already see
		'numberposts'      => VRA_MAX_PETS,
		'orderby'          => 'date',
		'order'            => 'DESC',
		'suppress_filters' => false,
	) );
	$adopted = vra_words( $s['adopted_values'] );
	$pending = vra_words( $s['pending_values'] );
	$f       = $s['fields'];
	// Until the settings page is saved, use the field each detail most likely lives in.
	$keys = null;
	foreach ( VRA_FIELDS as $what ) {
		if ( ! array_key_exists( $what, $f ) ) {
			$keys       = null === $keys ? vra_meta_keys( $s['post_type'] ) : $keys;
			$f[ $what ] = vra_guess_field( $keys, $what );
		}
	}
	// A post type named for one kind of animal ("dog", "cats") says what they all are.
	$type_species = '';
	if ( preg_match( '/^(cat|dog)s?$/', $s['post_type'], $m ) ) {
		$type_species = $m[1];
	}
	$out = array();
	foreach ( $posts as $p ) {
		$status = vra_field( $p->ID, $f['status'] ?? '' );
		$low    = strtolower( $status );
		if ( $low && in_array( $low, $adopted, true ) ) {
			$status = 'adopted';
		} elseif ( $low && in_array( $low, $pending, true ) ) {
			$status = 'pending';
		}
		$thumb = get_post_thumbnail_id( $p );
		$pet   = array(
			'id'         => $p->post_name ? $p->post_name : 'pet-' . $p->ID,
			'name'       => vra_text( get_the_title( $p ) ),
			'species'    => vra_field( $p->ID, $f['species'] ?? '' ),
			'breed'      => vra_field( $p->ID, $f['breed'] ?? '' ),
			'sex'        => vra_field( $p->ID, $f['sex'] ?? '' ),
			'age'        => vra_field( $p->ID, $f['age'] ?? '' ),
			'size'       => vra_field( $p->ID, $f['size'] ?? '' ),
			'status'     => $status,
			'tagline'    => 'none' === $s['tagline_from'] ? '' : wp_trim_words( vra_text( get_the_excerpt( $p ) ), 22, '…' ),
			'photo'      => $thumb ? (string) wp_get_attachment_image_url( $thumb, 'medium_large' ) : '',
			'photoAlt'   => $thumb ? vra_text( get_post_meta( $thumb, '_wp_attachment_image_alt', true ) ) : '',
			'profileUrl' => (string) get_permalink( $p ),
		);
		if ( '' === $pet['species'] && $type_species ) {
			$pet['species'] = $type_species;
		}
		if ( '' === $pet['species'] && 1 === count( $s['species'] ) ) {
			$pet['species'] = $s['species'][0];
		}
		$out[] = array_filter( $pet, function ( $v ) { return '' !== $v; } );
	}
	return $out;
}

/**
 * A pasted list: JSON (an array of animals, or {"pets": [...]}) or CSV with a header row.
 * Returns plain rows keyed by the header, or null when it can't be read.
 */
function vra_parse_list( $text ) {
	$text = trim( (string) $text );
	if ( '' === $text ) {
		return array();
	}
	$text = preg_replace( '/^\xEF\xBB\xBF/', '', $text );
	if ( '[' === $text[0] || '{' === $text[0] ) {
		$data = json_decode( $text, true );
		if ( is_array( $data ) && isset( $data['pets'] ) && is_array( $data['pets'] ) ) {
			$data = $data['pets'];
		}
		if ( ! is_array( $data ) || array_keys( $data ) !== range( 0, count( $data ) - 1 ) ) {
			return null;
		}
		return array_values( array_filter( array_map( 'vra_plain_row', array_slice( $data, 0, VRA_MAX_PETS ) ) ) );
	}
	$fh = fopen( 'php://temp', 'r+' );
	fwrite( $fh, $text );
	rewind( $fh );
	$head = fgetcsv( $fh, 0, ',', '"', '\\' );
	if ( ! $head || count( $head ) < 1 ) {
		fclose( $fh );
		return null;
	}
	$head = array_map( function ( $h ) { return trim( (string) $h ); }, $head );
	$rows = array();
	while ( count( $rows ) < VRA_MAX_PETS && ( $r = fgetcsv( $fh, 0, ',', '"', '\\' ) ) !== false ) {
		if ( array( null ) === $r ) {
			continue;   // blank line
		}
		$row = array();
		foreach ( $head as $i => $h ) {
			if ( '' !== $h && isset( $r[ $i ] ) ) {
				$row[ $h ] = $r[ $i ];
			}
		}
		$row = vra_plain_row( $row );
		if ( $row ) {
			$rows[] = $row;
		}
	}
	fclose( $fh );
	return $rows;
}

/** Keep only short plain-text values (no nested data, no markup). */
function vra_plain_row( $row ) {
	if ( ! is_array( $row ) ) {
		return null;
	}
	$out = array();
	foreach ( $row as $k => $v ) {
		if ( ! is_scalar( $v ) || is_bool( $v ) ) {
			continue;
		}
		$k = substr( trim( wp_strip_all_tags( (string) $k ) ), 0, 60 );
		$v = trim( wp_strip_all_tags( (string) $v ) );
		if ( '' !== $k && '' !== $v ) {
			$out[ $k ] = mb_substr( $v, 0, 2000 );
		}
	}
	return $out ? $out : null;
}

/** Custom field names used by a post type, for the settings page's drop-downs. */
function vra_meta_keys( $post_type ) {
	global $wpdb;
	if ( ! $post_type ) {
		return array();
	}
	$keys = $wpdb->get_col( $wpdb->prepare(
		"SELECT DISTINCT pm.meta_key FROM {$wpdb->postmeta} pm
		 INNER JOIN {$wpdb->posts} p ON p.ID = pm.post_id
		 WHERE p.post_type = %s ORDER BY pm.meta_key LIMIT 300",
		$post_type
	) );
	return array_values( array_filter( (array) $keys, function ( $k ) {
		return ! preg_match( '/^(_edit_|_thumbnail_id$|_wp_|_aioseo|_yoast|_oembed|_encloseme|_pingme|_elementor|_et_|rank_math)/', $k );
	} ) );
}

/** Best guess at which field holds what, from the field names. */
function vra_guess_field( $keys, $what ) {
	$words = array(
		'status'  => array( 'adoption_status', 'adopt_status', 'status', 'adopted', 'availability', 'available' ),
		'species' => array( 'species', 'animal_type', 'type' ),
		'breed'   => array( 'breed' ),
		'sex'     => array( 'sex', 'gender' ),
		'age'     => array( 'age', 'birthday', 'birth' ),
		'size'    => array( 'size', 'weight' ),
	);
	foreach ( $words[ $what ] ?? array() as $w ) {
		foreach ( $keys as $k ) {
			if ( false !== stripos( ltrim( $k, '_' ), $w ) ) {
				return $k;
			}
		}
	}
	return '';
}
