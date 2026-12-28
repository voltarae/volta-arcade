<?php
/**
 * Printable flyers: one letter-size sheet for each animal, with a QR code to its page.
 *
 *   /?vra_flyer=biscuit   one animal
 *   /?vra_flyers=all      every animal still looking for a home, one sheet each
 *
 * They show only what the arcade already shows the public. A theme or plugin can change what a flyer
 * says with the vra_flyer filter, and add fonts or styles with the vra_flyer_head action.
 */

defined( 'ABSPATH' ) || exit;

require_once VRA_DIR . 'includes/flyer-art.php';

/** Address of one animal's flyer. */
function vra_flyer_url( $id ) {
	return add_query_arg( 'vra_flyer', rawurlencode( $id ), home_url( '/' ) );
}

/** One detail of a listed animal. Pasted lists name their columns in many ways, as in shared/arcade.js. */
function vra_pick( $row, $key ) {
	$names = array(
		'id'         => array( 'id', 'animal id', 'pet id', 'animalid', 'slug' ),
		'name'       => array( 'name', 'animal name', 'pet name', 'animalname', 'title' ),
		'breed'      => array( 'breed', 'primary breed', 'breeds', 'breed name' ),
		'sex'        => array( 'sex', 'gender' ),
		'age'        => array( 'age', 'age group', 'age text' ),
		'size'       => array( 'size', 'size group' ),
		'status'     => array( 'status', 'adoption status', 'availability', 'state' ),
		'tagline'    => array( 'tagline', 'personality', 'traits', 'short description', 'summary' ),
		'story'      => array( 'story', 'description', 'bio', 'about', 'notes', 'happy tail' ),
		'photo'      => array( 'photo', 'photo url', 'image', 'image url', 'picture', 'primary photo', 'photo 1', 'photourl' ),
		'photoAlt'   => array( 'photoalt' ),
		'profileUrl' => array( 'profileurl', 'profile url', 'profile', 'url', 'link', 'page' ),
		'health'     => array( 'health', 'medical', 'fixed', 'vaccinated' ),
		'goodWith'   => array( 'goodwith', 'good with', 'compatibility' ),
		'fee'        => array( 'fee', 'adoption fee', 'price' ),
		'photo2'     => array( 'photo 2', 'photo2', 'image 2', 'second photo' ),
		'photo3'     => array( 'photo 3', 'photo3', 'image 3', 'third photo' ),
		'photo4'     => array( 'photo 4', 'photo4', 'image 4' ),
	);
	if ( isset( $row[ $key ] ) && '' !== $row[ $key ] ) {
		return (string) $row[ $key ];
	}
	foreach ( $row as $k => $v ) {
		if ( '' !== $v && in_array( trim( str_replace( '_', ' ', strtolower( $k ) ) ), $names[ $key ], true ) ) {
			return (string) $v;
		}
	}
	return '';
}

/** adoptable, pending or adopted, from whatever words the rescue uses. */
function vra_status( $text ) {
	$text = strtolower( (string) $text );
	if ( preg_match( '/adopted|happy ?tail|placed|forever home|went home/', $text ) ) {
		return 'adopted';
	}
	return preg_match( '/pending|on hold|hold|reserved|application/', $text ) ? 'pending' : 'adoptable';
}

/** Every animal's flyer details, by id. */
function vra_flyers() {
	$s     = vra_get();
	$posts = 'posts' === $s['source'] && $s['post_type'];
	$logo  = $s['logo_id'] ? wp_get_attachment_image_url( $s['logo_id'], 'medium_large' ) : '';
	$words = array(
		'adoptable' => __( 'Adopt me', 'rescue-arcade' ),
		'pending'   => __( 'Adoption pending', 'rescue-arcade' ),
		'adopted'   => __( 'Adopted', 'rescue-arcade' ),
	);
	$out   = array();
	foreach ( vra_pets() as $i => $row ) {
		$name = vra_pick( $row, 'name' );
		$name = '' === $name ? sprintf( /* translators: %d: number in the list */ __( 'Pet %d', 'rescue-arcade' ), $i + 1 ) : $name;
		$id   = sanitize_title( vra_pick( $row, 'id' ) );
		$id   = $id ? $id : sanitize_title( $name );
		$id   = $id ? $id : 'pet-' . ( $i + 1 );
		while ( isset( $out[ $id ] ) ) {
			$id .= '-' . ( $i + 1 );
		}
		$status = vra_status( vra_pick( $row, 'status' ) );
		$url    = vra_pick( $row, 'profileUrl' );
		$url    = preg_match( '#^https?://#i', $url ) ? esc_url_raw( $url, array( 'http', 'https' ) ) : '';
		$photos = array();
		foreach ( array( 'photo', 'photo2', 'photo3', 'photo4' ) as $key ) {
			$src      = vra_pick( $row, $key );
			$photos[] = preg_match( '#^(https?://|/)#i', $src ) ? esc_url_raw( $src, array( 'http', 'https' ) ) : '';
		}
		$photo = array_shift( $photos );
		$ticks  = array_filter( array( vra_pick( $row, 'goodWith' ), vra_pick( $row, 'health' ) ) );
		$out[ $id ] = array(
			'id'       => $id,
			'post_id'  => 0,
			'name'     => $name,
			'status'   => $status,
			'heading'  => $words[ $status ],
			'details'  => array_filter(             // only what the rescue filled in
				array(
					__( 'Age', 'rescue-arcade' )   => vra_pick( $row, 'age' ),
					__( 'Sex', 'rescue-arcade' )   => ucfirst( vra_pick( $row, 'sex' ) ),
					__( 'Breed', 'rescue-arcade' ) => ucfirst( vra_pick( $row, 'breed' ) ),
					__( 'Size', 'rescue-arcade' )  => ucfirst( vra_pick( $row, 'size' ) ),
				)
			),
			'line'     => vra_pick( $row, 'tagline' ),
			'story'    => vra_pick( $row, 'story' ),
			'good'     => array_values( $ticks ),   // printed with a tick
			'not_good' => array(),                  // printed with a dash
			'photo'    => $photo,
			'photo_alt' => vra_pick( $row, 'photoAlt' ),
			'photos'   => array_map( function ( $src ) { return array( 'src' => $src, 'alt' => '' ); }, array_values( array_filter( $photos ) ) ),
			'url'      => $url ? $url : ( $s['links']['adopt'] ?? $s['links']['website'] ?? home_url( '/' ) ),
			'logo'     => $logo ? $logo : '',
			'rescue'   => $s['name'],
			'phone'    => $s['phone'],
			'email'    => $s['email'],
			'address'  => $s['address'],
			'hours'    => $s['hours'],
			'website'  => preg_replace( '#^https?://|/+$#i', '', $s['links']['website'] ?? home_url() ),
			'fee'      => vra_pick( $row, 'fee' ),
			'notes'    => array(),                  // more lines beside the address
		);
		// Only this site's own animal posts have an id that is a post's address.
		$post = $posts ? get_page_by_path( $id, OBJECT, $s['post_type'] ) : null;
		if ( $post && 'publish' === $post->post_status ) {
			$out[ $id ]['post_id'] = $post->ID;
		}
	}
	return $out;
}

/** The parts that need a post: its story, a sharper photo, and anything the site adds. */
function vra_flyer_finish( $f ) {
	$post = $f['post_id'] ? get_post( $f['post_id'] ) : null;
	if ( $post && ! post_password_required( $post ) ) {
		$html       = preg_replace( '/<!--.*?-->|<(script|style)\b.*?<\/\1>/is', '', strip_shortcodes( $post->post_content ) );
		$f['story'] = vra_text( preg_replace( '#</(p|li|h[1-6]|div)>|<br\s*/?>#i', ' ', $html ) );
		$f['photo'] = has_post_thumbnail( $post ) ? (string) get_the_post_thumbnail_url( $post, 'large' ) : $f['photo'];
		$f['photos'] = $f['photos'] ? $f['photos'] : vra_flyer_photos( $post, $f['photo'] );
	}
	$f['story'] = trim( preg_replace( '/\s+/u', ' ', $f['story'] ) );
	// A short line taken from the start of the story would only say the same thing twice.
	$start = rtrim( preg_replace( '/\s+/u', ' ', $f['line'] ), '….' );
	if ( '' !== $start && 0 === strpos( $f['story'], $start ) ) {
		if ( '…' === mb_substr( $f['line'], -1 ) ) {
			$f['line'] = '';
		} else {
			$f['story'] = ltrim( substr( $f['story'], strlen( $start ) ), ' .' );
		}
	}
	$f = (array) apply_filters( 'vra_flyer', $f, $post );
	if ( '' !== (string) $f['fee'] ) {
		$f['details'][ __( 'Adoption fee', 'rescue-arcade' ) ] = $f['fee'];
	}
	return $f;
}

/** The other pictures in an animal's post, which its page already shows. */
function vra_flyer_photos( $post, $first ) {
	$name = function ( $src ) { return preg_replace( '/-(\d+x\d+|scaled)(?=\.\w+$)/', '', strtok( $src, '?' ) ); };
	$out  = array();
	preg_match_all( '/<img\b[^>]*>/i', do_blocks( $post->post_content ), $tags );
	foreach ( $tags[0] as $tag ) {
		preg_match( '/\bsrc=["\']([^"\']+)/i', $tag, $src );
		preg_match( '/\balt=["\']([^"\']*)/i', $tag, $alt );
		$src = isset( $src[1] ) ? html_entity_decode( $src[1] ) : '';
		if ( preg_match( '#^(https?://|/)#i', $src ) && $name( $src ) !== $name( $first ) ) {
			$out[ $name( $src ) ] = array( 'src' => esc_url_raw( $src, array( 'http', 'https' ) ), 'alt' => html_entity_decode( $alt[1] ?? '', ENT_QUOTES ) );
		}
	}
	return array_values( $out );
}

/* ---------- Colors ---------- */

function vra_luminance( $hex ) {
	$sum = 0;
	foreach ( array( 0.2126, 0.7152, 0.0722 ) as $i => $w ) {
		$c    = hexdec( substr( $hex, 1 + 2 * $i, 2 ) ) / 255;
		$sum += $w * ( $c <= 0.03928 ? $c / 12.92 : pow( ( $c + 0.055 ) / 1.055, 2.4 ) );
	}
	return $sum;
}

/** The color, moved toward black or white until it can be read on the background. */
function vra_readable( $hex, $on ) {
	$bg   = vra_luminance( $on );
	$to   = $bg > 0.18 ? 0 : 255;
	$rgb  = array_map( 'hexdec', str_split( substr( $hex, 1 ), 2 ) );
	for ( $t = 0; $t <= 1; $t += 0.05 ) {
		$try = '#';
		foreach ( $rgb as $c ) {
			$try .= sprintf( '%02x', (int) round( $c + ( $to - $c ) * $t ) );
		}
		$l = vra_luminance( $try );
		if ( ( max( $l, $bg ) + 0.05 ) / ( min( $l, $bg ) + 0.05 ) >= 4.5 ) {
			return $try;
		}
	}
	return $to ? '#ffffff' : '#000000';
}

/* ---------- The page ---------- */

add_action( 'template_redirect', function () {
	// phpcs:disable WordPress.Security.NonceVerification -- read-only, and only shows public details.
	$one = isset( $_GET['vra_flyer'] ) && is_string( $_GET['vra_flyer'] ) ? sanitize_title( wp_unslash( $_GET['vra_flyer'] ) ) : '';
	$all = isset( $_GET['vra_flyers'] );
	// phpcs:enable
	if ( '' === $one && ! $all ) {
		return;
	}
	$flyers = vra_flyers();
	if ( $all ) {
		$flyers = array_filter( $flyers, function ( $f ) { return 'adoptable' === $f['status']; } );
	} else {
		$flyers = isset( $flyers[ $one ] ) ? array( $flyers[ $one ] ) : array();
	}
	if ( ! $flyers ) {
		wp_die( esc_html__( 'There is no flyer here. The animal may have been taken off the site.', 'rescue-arcade' ), esc_html__( 'Flyer not found', 'rescue-arcade' ), array( 'response' => 404, 'back_link' => true ) );
	}
	$flyers = array_map( 'vra_flyer_finish', $flyers );
	status_header( 200 );
	require VRA_DIR . 'includes/flyer-page.php';
	exit;
}, 1 );

/* ---------- Where staff find them ---------- */

add_filter( 'post_row_actions', function ( $actions, $post ) {
	$s = vra_get();
	if ( 'posts' === $s['source'] && $post->post_type === $s['post_type'] && 'publish' === $post->post_status && $post->post_name ) {
		$actions['vra_flyer'] = '<a href="' . esc_url( vra_flyer_url( $post->post_name ) ) . '" target="_blank" rel="noopener">' . esc_html__( 'Flyer', 'rescue-arcade' ) . '</a>';
	}
	return $actions;
}, 10, 2 );

add_action( 'admin_menu', function () {
	add_submenu_page( 'rescue-arcade', __( 'Flyers', 'rescue-arcade' ), __( 'Flyers', 'rescue-arcade' ), 'edit_posts', 'rescue-arcade-flyers', 'vra_flyers_page' );
}, 20 );

function vra_flyers_page() {
	$flyers = vra_flyers();
	$ready  = count( array_filter( $flyers, function ( $f ) { return 'adoptable' === $f['status']; } ) );
	$new    = '<span class="screen-reader-text"> ' . esc_html__( '(opens in a new tab)', 'rescue-arcade' ) . '</span>';
	?>
	<div class="wrap">
		<h1><?php esc_html_e( 'Flyers', 'rescue-arcade' ); ?></h1>
		<p><?php esc_html_e( 'Each animal has a one-page flyer to print or save as a PDF. The QR code on it opens the animal’s page.', 'rescue-arcade' ); ?>
		<?php if ( current_user_can( 'manage_options' ) ) : ?>
			<a href="<?php echo esc_url( admin_url( 'admin.php?page=rescue-arcade#vra-flyers' ) ); ?>"><?php esc_html_e( 'Change the phone number and address', 'rescue-arcade' ); ?></a>
		<?php endif; ?></p>
		<?php if ( $ready > 1 ) : ?>
			<p><a class="button button-primary" href="<?php echo esc_url( home_url( '/?vra_flyers=all' ) ); ?>" target="_blank" rel="noopener"><?php echo esc_html( sprintf( /* translators: %d: number of animals */ __( 'Print all %d adoptable animals', 'rescue-arcade' ), $ready ) ) . $new; // phpcs:ignore WordPress.Security.EscapeOutput ?></a></p>
		<?php endif; ?>
		<?php if ( ! $flyers ) : ?>
			<p><?php esc_html_e( 'The arcade has no animals yet. Choose where they come from under Rescue Arcade.', 'rescue-arcade' ); ?></p>
		<?php else : ?>
			<table class="widefat striped" style="max-width:760px">
				<thead><tr><th scope="col"><?php esc_html_e( 'Name', 'rescue-arcade' ); ?></th><th scope="col"><?php esc_html_e( 'Status', 'rescue-arcade' ); ?></th><th scope="col"><?php esc_html_e( 'Flyer', 'rescue-arcade' ); ?></th></tr></thead>
				<tbody>
				<?php foreach ( $flyers as $id => $f ) : ?>
					<tr>
						<th scope="row"><?php echo esc_html( $f['name'] ); ?></th>
						<td><?php echo esc_html( 'adoptable' === $f['status'] ? __( 'Adoptable', 'rescue-arcade' ) : $f['heading'] ); ?></td>
						<td><a href="<?php echo esc_url( vra_flyer_url( $id ) ); ?>" target="_blank" rel="noopener"><?php echo esc_html( sprintf( /* translators: %s: animal's name */ __( 'Open %s’s flyer', 'rescue-arcade' ), $f['name'] ) ) . $new; // phpcs:ignore WordPress.Security.EscapeOutput ?></a></td>
					</tr>
				<?php endforeach; ?>
				</tbody>
			</table>
		<?php endif; ?>
	</div>
	<?php
}
