<?php
/**
 * The flyer sheets. Needs $flyers, a list of finished flyers.
 */

defined( 'ABSPATH' ) || exit;

$vra_c     = vra_get()['colors'];
$vra_vars  = sprintf(
	'--main:%s;--on-main:%s;--p1:%s;--p2:%s;--p3:%s;--p4:%s',
	$vra_c['primary'],
	vra_readable( '#ffffff', $vra_c['primary'] ),
	vra_readable( $vra_c['primary'], '#ffffff' ),
	vra_readable( $vra_c['accent'], '#ffffff' ),
	vra_readable( $vra_c['background'], '#ffffff' ),
	$vra_c['accent']
);
$vra_first = reset( $flyers );
$vra_one   = 1 === count( $flyers );
$vra_title = $vra_one
	/* translators: %s: animal's name */
	? sprintf( __( 'Flyer for %s', 'rescue-arcade' ), $vra_first['name'] )
	/* translators: %d: number of flyers */
	: sprintf( __( '%d flyers', 'rescue-arcade' ), count( $flyers ) );
?><!doctype html>
<html <?php language_attributes(); ?> style="<?php echo esc_attr( $vra_vars ); ?>">
<head>
<meta charset="<?php bloginfo( 'charset' ); ?>">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title><?php echo esc_html( $vra_title ); ?></title>
<link rel="stylesheet" href="<?php echo esc_url( VRA_URL . 'assets/flyer.css?ver=' . VRA_VERSION ); ?>">
<?php do_action( 'vra_flyer_head' ); ?>
</head>
<body>
<nav class="tools" aria-label="<?php esc_attr_e( 'Flyer', 'rescue-arcade' ); ?>">
	<button type="button" id="print"><?php esc_html_e( 'Print or save as PDF', 'rescue-arcade' ); ?></button>
	<?php if ( $vra_one ) : ?>
		<?php /* translators: %s: animal's name */ ?>
		<a href="<?php echo esc_url( $vra_first['url'] ); ?>"><?php echo esc_html( sprintf( __( 'See %s’s page', 'rescue-arcade' ), $vra_first['name'] ) ); ?></a>
	<?php endif; ?>
</nav>
<?php vra_flyer_shapes(); ?>
<main>
<?php foreach ( $flyers as $f ) : ?>
<div class="sheet">
<article class="flyer<?php echo $f['photo'] ? '' : ' flyer--nopic'; ?>">
	<div class="flyer__head">
		<?php vra_flyer_band(); ?>
		<?php if ( $f['logo'] ) : ?>
			<img src="<?php echo esc_url( $f['logo'] ); ?>" alt="<?php echo esc_attr( $f['rescue'] ); ?>">
		<?php else : ?>
			<strong><?php echo esc_html( $f['rescue'] ); ?></strong>
		<?php endif; ?>
	</div>
	<div class="top">
		<?php if ( $f['photo'] ) : ?>
			<div class="pic"><img src="<?php echo esc_url( $f['photo'] ); ?>" alt="<?php echo esc_attr( $f['photo_alt'] ? $f['photo_alt'] : $f['name'] ); ?>"></div>
		<?php endif; ?>
		<div>
			<p class="heading"><?php echo esc_html( $f['heading'] ); ?></p>
			<h1<?php echo mb_strlen( $f['name'] ) > 9 ? ' class="long"' : ''; ?>><?php echo esc_html( $f['name'] ); ?></h1>
			<?php if ( $f['line'] ) : ?>
				<p class="line"><?php echo esc_html( $f['line'] ); ?></p>
			<?php endif; ?>
			<?php if ( $f['details'] ) : ?>
				<dl>
					<?php foreach ( $f['details'] as $vra_k => $vra_t ) : ?>
						<div><dt><?php echo esc_html( $vra_k ); ?></dt><dd><?php echo esc_html( $vra_t ); ?></dd></div>
					<?php endforeach; ?>
				</dl>
			<?php endif; ?>
			<?php if ( $f['good'] || $f['not_good'] ) : ?>
				<ul>
					<?php foreach ( $f['good'] as $vra_t ) : ?>
						<li><?php echo esc_html( $vra_t ); ?></li>
					<?php endforeach; ?>
					<?php foreach ( $f['not_good'] as $vra_t ) : ?>
						<li class="no"><?php echo esc_html( $vra_t ); ?></li>
					<?php endforeach; ?>
				</ul>
			<?php endif; ?>
		</div>
	</div>
	<?php if ( $f['photos'] ) : ?>
		<div class="more">
			<?php foreach ( array_slice( $f['photos'], 0, 4 ) as $vra_p ) : ?>
				<div class="pic"><img src="<?php echo esc_url( $vra_p['src'] ); ?>" alt="<?php echo esc_attr( $vra_p['alt'] ? $vra_p['alt'] : $f['name'] ); ?>"></div>
			<?php endforeach; ?>
		</div>
	<?php endif; ?>
	<p class="story"><?php echo esc_html( $f['story'] ); ?></p>
	<div class="flyer__foot">
		<div class="qr" data-url="<?php echo esc_url( $f['url'] ); ?>"></div>
		<div class="contact">
			<?php /* translators: %s: animal's name */ ?>
			<p class="scan"><?php echo esc_html( sprintf( __( 'Scan to meet %s', 'rescue-arcade' ), $f['name'] ) ); ?></p>
			<?php if ( $f['phone'] ) : ?>
				<?php /* translators: %s: phone number */ ?>
				<p class="call"><?php echo esc_html( sprintf( __( 'Call or text %s', 'rescue-arcade' ), $f['phone'] ) ); ?></p>
			<?php endif; ?>
			<?php foreach ( array( 'email', 'website' ) as $vra_k ) : ?>
				<?php if ( $f[ $vra_k ] ) : ?>
					<p><?php echo esc_html( $f[ $vra_k ] ); ?></p>
				<?php endif; ?>
			<?php endforeach; ?>
		</div>
		<?php if ( $f['address'] || $f['hours'] || $f['notes'] ) : ?>
			<div class="visit">
				<?php if ( $f['address'] || $f['hours'] ) : ?>
					<p><strong><?php echo esc_html( $f['rescue'] ); ?></strong></p>
				<?php endif; ?>
				<?php foreach ( array_filter( array_merge( array( $f['address'], $f['hours'] ), $f['notes'] ) ) as $vra_t ) : ?>
					<p><?php echo esc_html( $vra_t ); ?></p>
				<?php endforeach; ?>
			</div>
		<?php endif; ?>
	</div>
	<?php vra_flyer_row(); ?>
</article>
</div>
<?php endforeach; ?>
</main>
<script src="<?php echo esc_url( VRA_URL . 'assets/qrcode.min.js?ver=' . VRA_VERSION ); ?>"></script>
<script src="<?php echo esc_url( VRA_URL . 'assets/flyer.js?ver=' . VRA_VERSION ); ?>"></script>
</body>
</html>
