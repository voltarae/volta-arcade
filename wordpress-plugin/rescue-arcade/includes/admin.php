<?php
/**
 * The Rescue Arcade settings page (its own menu, under the dashboard's Settings area).
 */

defined( 'ABSPATH' ) || exit;

add_action( 'admin_init', function () {
	register_setting( 'vra', 'vra_settings', array(
		'type'              => 'array',
		'sanitize_callback' => 'vra_sanitize',
		'default'           => vra_defaults(),
	) );
} );

add_action( 'admin_menu', function () {
	$hook = add_menu_page(
		__( 'Rescue Arcade', 'rescue-arcade' ),
		__( 'Rescue Arcade', 'rescue-arcade' ),
		'manage_options',
		'rescue-arcade',
		'vra_settings_page',
		'dashicons-pets',
		58
	);
	add_action( 'admin_print_scripts-' . $hook, function () {
		wp_enqueue_media();
		wp_enqueue_script( 'rescue-arcade-admin', VRA_URL . 'assets/admin.js', array( 'jquery' ), VRA_VERSION, true );
	} );
} );

function vra_field_name( $key, $sub = null ) {
	return 'vra_settings[' . $key . ']' . ( null === $sub ? '' : '[' . $sub . ']' );
}

function vra_text_row( $s, $key, $label, $help = '', $type = 'text' ) {
	$id = 'vra-' . str_replace( '_', '-', $key );
	printf(
		'<tr><th scope="row"><label for="%1$s">%2$s</label></th><td><input type="%5$s" class="regular-text" id="%1$s" name="%3$s" value="%4$s"%6$s>%7$s</td></tr>',
		esc_attr( $id ),
		esc_html( $label ),
		esc_attr( vra_field_name( $key ) ),
		esc_attr( $s[ $key ] ),
		esc_attr( $type ),
		$help ? ' aria-describedby="' . esc_attr( $id ) . '-help"' : '',
		$help ? '<p class="description" id="' . esc_attr( $id ) . '-help">' . esc_html( $help ) . '</p>' : ''
	);
}

function vra_settings_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	$s        = vra_get();
	$types    = vra_post_type_choices();
	$keys     = vra_meta_keys( $s['post_type'] );
	$pets     = vra_pets();
	$counts   = array( 'adoptable' => 0, 'pending' => 0, 'adopted' => 0 );
	foreach ( $pets as $p ) {
		$st = strtolower( (string) ( $p['status'] ?? $p['Status'] ?? '' ) );
		if ( preg_match( '/adopted|happy ?tail|placed|forever home|went home/', $st ) ) {
			$counts['adopted']++;
		} elseif ( preg_match( '/pending|on hold|hold|reserved|application/', $st ) ) {
			$counts['pending']++;
		} else {
			$counts['adoptable']++;
		}
	}
	$color_names = array(
		'primary'    => __( 'Main color (buttons and headings)', 'rescue-arcade' ),
		'accent'     => __( 'Accent (highlights and focus rings)', 'rescue-arcade' ),
		'background' => __( 'Arcade background', 'rescue-arcade' ),
		'surface'    => __( 'Panels and cards', 'rescue-arcade' ),
		'text'       => __( 'Text on panels', 'rescue-arcade' ),
	);
	$link_names = array(
		'website'    => __( 'Website', 'rescue-arcade' ),
		'adopt'      => __( 'Adopt page', 'rescue-arcade' ),
		'apply'      => __( 'Adoption application', 'rescue-arcade' ),
		'foster'     => __( 'Foster page', 'rescue-arcade' ),
		'donate'     => __( 'Donate page', 'rescue-arcade' ),
		'happyTails' => __( 'Happy Tails (adopted animals) page', 'rescue-arcade' ),
		'petfinder'  => __( 'Petfinder page', 'rescue-arcade' ),
		'wagtopia'   => __( 'Wagtopia page', 'rescue-arcade' ),
	);
	$field_names = array(
		'status'  => __( 'Adoption status', 'rescue-arcade' ),
		'species' => __( 'Species (cat or dog)', 'rescue-arcade' ),
		'breed'   => __( 'Breed', 'rescue-arcade' ),
		'sex'     => __( 'Sex', 'rescue-arcade' ),
		'age'     => __( 'Age', 'rescue-arcade' ),
		'size'    => __( 'Size', 'rescue-arcade' ),
	);
	$logo_url = $s['logo_id'] ? wp_get_attachment_image_url( $s['logo_id'], 'medium' ) : '';
	?>
	<div class="wrap">
		<h1><?php esc_html_e( 'Rescue Arcade', 'rescue-arcade' ); ?></h1>
		<p><?php esc_html_e( 'Set up your rescue’s arcade here, then put it on any page with the shortcode below. Visitors play it right on your site. Nothing is sent anywhere else, unless you turn on sharing below.', 'rescue-arcade' ); ?></p>
		<?php settings_errors(); ?>

		<h2><?php esc_html_e( 'Put it on a page', 'rescue-arcade' ); ?></h2>
		<p><?php esc_html_e( 'Add a Shortcode block (or paste it in the Classic Editor) with one of these:', 'rescue-arcade' ); ?></p>
		<ul style="list-style:disc;margin-left:2em">
			<li><code>[rescue_arcade]</code> <?php esc_html_e( 'the whole arcade, with every game', 'rescue-arcade' ); ?></li>
			<li><code>[rescue_arcade game="cards"]</code> <?php esc_html_e( 'Pet Card Shop: collectible cards of adoptable animals', 'rescue-arcade' ); ?></li>
			<li><code>[rescue_arcade game="happy-tails"]</code> <?php esc_html_e( 'Happy Tails cards of adopted animals', 'rescue-arcade' ); ?></li>
			<li><code>[rescue_arcade game="maze"]</code> <?php esc_html_e( 'Rescue Run, the maze game', 'rescue-arcade' ); ?></li>
			<li><code>[rescue_arcade game="quiz"]</code> <?php esc_html_e( 'Paws & Facts, the pet facts game show', 'rescue-arcade' ); ?></li>
			<li><code>[rescue_arcade game="builder"]</code> <?php esc_html_e( 'Pixel Studio, make a pixel pet from a starter or a photo', 'rescue-arcade' ); ?></li>
			<li><code>[rescue_arcade game="foster"]</code> <?php esc_html_e( 'Virtual Foster Pet, a pet that lives at its own link', 'rescue-arcade' ); ?></li>
		</ul>
		<p><a class="button" href="<?php echo esc_url( vra_app_url( 'home', false ) ); ?>" target="_blank" rel="noopener"><?php esc_html_e( 'Preview the arcade', 'rescue-arcade' ); ?><span class="screen-reader-text"> <?php esc_html_e( '(opens in a new tab)', 'rescue-arcade' ); ?></span></a></p>

		<form method="post" action="options.php">
			<?php settings_fields( 'vra' ); ?>

			<h2><?php esc_html_e( 'Your rescue', 'rescue-arcade' ); ?></h2>
			<table class="form-table" role="presentation">
				<?php
				vra_text_row( $s, 'name', __( 'Rescue name', 'rescue-arcade' ) );
				vra_text_row( $s, 'short_name', __( 'Short name', 'rescue-arcade' ), __( 'Used where space is tight, like “Sandy & the Crew”.', 'rescue-arcade' ) );
				vra_text_row( $s, 'arcade_title', __( 'Arcade title', 'rescue-arcade' ) );
				vra_text_row( $s, 'tagline', __( 'Welcome line', 'rescue-arcade' ) );
				vra_text_row( $s, 'location', __( 'City', 'rescue-arcade' ) );
				?>
				<tr>
					<th scope="row"><?php esc_html_e( 'Animals you place', 'rescue-arcade' ); ?></th>
					<td><fieldset><legend class="screen-reader-text"><?php esc_html_e( 'Animals you place', 'rescue-arcade' ); ?></legend>
						<?php foreach ( array( 'cat' => __( 'Cats', 'rescue-arcade' ), 'dog' => __( 'Dogs', 'rescue-arcade' ) ) as $sp => $lbl ) : ?>
							<label style="margin-right:1.5em"><input type="checkbox" name="<?php echo esc_attr( vra_field_name( 'species' ) ); ?>[]" value="<?php echo esc_attr( $sp ); ?>" <?php checked( in_array( $sp, $s['species'], true ) ); ?>> <?php echo esc_html( $lbl ); ?></label>
						<?php endforeach; ?>
						<p class="description"><?php esc_html_e( 'The maze lets players be these animals, and the quiz asks about them.', 'rescue-arcade' ); ?></p>
					</fieldset></td>
				</tr>
			</table>

			<h2><?php esc_html_e( 'Logo and colors', 'rescue-arcade' ); ?></h2>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row"><?php esc_html_e( 'Logo', 'rescue-arcade' ); ?></th>
					<td>
						<input type="hidden" id="vra-logo-id" name="<?php echo esc_attr( vra_field_name( 'logo_id' ) ); ?>" value="<?php echo esc_attr( $s['logo_id'] ); ?>">
						<img id="vra-logo-preview" src="<?php echo esc_url( $logo_url ); ?>" alt="<?php echo esc_attr( $s['logo_alt'] ); ?>" style="max-width:160px;max-height:160px;display:block;margin-bottom:8px" <?php echo $logo_url ? '' : 'hidden'; ?>>
						<button type="button" class="button" id="vra-logo-pick" data-title="<?php esc_attr_e( 'Choose the rescue’s logo', 'rescue-arcade' ); ?>" data-button="<?php esc_attr_e( 'Use this logo', 'rescue-arcade' ); ?>"><?php esc_html_e( 'Choose logo', 'rescue-arcade' ); ?></button>
						<button type="button" class="button-link" id="vra-logo-remove" <?php echo $logo_url ? '' : 'hidden'; ?>><?php esc_html_e( 'Remove logo', 'rescue-arcade' ); ?></button>
					</td>
				</tr>
				<?php vra_text_row( $s, 'logo_alt', __( 'Logo description', 'rescue-arcade' ), __( 'What screen readers say for the logo, like “Sandy & the Crew Animal Rescue logo”.', 'rescue-arcade' ) ); ?>
				<?php foreach ( $color_names as $c => $lbl ) : ?>
					<tr>
						<th scope="row"><label for="vra-color-<?php echo esc_attr( $c ); ?>"><?php echo esc_html( $lbl ); ?></label></th>
						<td class="vra-color">
							<input type="color" id="vra-color-<?php echo esc_attr( $c ); ?>" value="<?php echo esc_attr( $s['colors'][ $c ] ); ?>" aria-describedby="vra-colors-help">
							<input type="text" class="small-text" style="width:7em" name="<?php echo esc_attr( vra_field_name( 'colors', $c ) ); ?>" value="<?php echo esc_attr( $s['colors'][ $c ] ); ?>" pattern="#[0-9a-fA-F]{6}" aria-label="<?php echo esc_attr( sprintf( /* translators: %s: color name */ __( '%s, hex code', 'rescue-arcade' ), $lbl ) ); ?>">
						</td>
					</tr>
				<?php endforeach; ?>
				<tr><th scope="row"></th><td><p class="description" id="vra-colors-help"><?php esc_html_e( 'The arcade keeps all text readable: if a color pairing is too faint, it darkens or lightens the text for you.', 'rescue-arcade' ); ?></p></td></tr>
			</table>

			<h2><?php esc_html_e( 'Links', 'rescue-arcade' ); ?></h2>
			<p><?php esc_html_e( 'Shown on animal cards and at the end of games, so players can adopt, foster or give. Leave any blank to hide it.', 'rescue-arcade' ); ?></p>
			<table class="form-table" role="presentation">
				<?php foreach ( $link_names as $l => $lbl ) : ?>
					<tr><th scope="row"><label for="vra-link-<?php echo esc_attr( $l ); ?>"><?php echo esc_html( $lbl ); ?></label></th>
					<td><input type="url" class="regular-text" id="vra-link-<?php echo esc_attr( $l ); ?>" name="<?php echo esc_attr( vra_field_name( 'links', $l ) ); ?>" value="<?php echo esc_attr( $s['links'][ $l ] ?? '' ); ?>"></td></tr>
				<?php endforeach; ?>
			</table>

			<h2><?php esc_html_e( 'Animals', 'rescue-arcade' ); ?></h2>
			<p><?php echo esc_html( sprintf(
				/* translators: 1: total, 2: adoptable, 3: pending, 4: adopted */
				__( 'The arcade has %1$d animals right now: %2$d adoptable, %3$d adoption pending and %4$d adopted.', 'rescue-arcade' ),
				count( $pets ), $counts['adoptable'], $counts['pending'], $counts['adopted']
			) ); ?></p>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row"><?php esc_html_e( 'Where they come from', 'rescue-arcade' ); ?></th>
					<td><fieldset><legend class="screen-reader-text"><?php esc_html_e( 'Where the animals come from', 'rescue-arcade' ); ?></legend>
						<label><input type="radio" name="<?php echo esc_attr( vra_field_name( 'source' ) ); ?>" value="posts" <?php checked( 'posts', $s['source'] ); ?>> <?php esc_html_e( 'Animal posts on this site', 'rescue-arcade' ); ?></label><br>
						<label><input type="radio" name="<?php echo esc_attr( vra_field_name( 'source' ) ); ?>" value="list" <?php checked( 'list', $s['source'] ); ?>> <?php esc_html_e( 'A list I paste in (CSV or JSON)', 'rescue-arcade' ); ?></label>
					</fieldset></td>
				</tr>
			</table>

			<div class="vra-source" id="vra-source-posts" <?php echo 'posts' === $s['source'] ? '' : 'hidden'; ?>>
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><label for="vra-post-type"><?php esc_html_e( 'Kind of post', 'rescue-arcade' ); ?></label></th>
						<td><select id="vra-post-type" name="<?php echo esc_attr( vra_field_name( 'post_type' ) ); ?>">
							<option value=""><?php esc_html_e( '— Choose —', 'rescue-arcade' ); ?></option>
							<?php foreach ( $types as $t ) : $obj = get_post_type_object( $t ); ?>
								<option value="<?php echo esc_attr( $t ); ?>" <?php selected( $t, $s['post_type'] ); ?>><?php echo esc_html( $obj ? $obj->labels->name : $t ); ?></option>
							<?php endforeach; ?>
						</select>
						<p class="description"><?php esc_html_e( 'Each published post is one animal: its title is the name, its featured image the photo, its excerpt the short line, and the card links to the post.', 'rescue-arcade' ); ?></p></td>
					</tr>
					<?php foreach ( $field_names as $f => $lbl ) :
						$cur   = $s['fields'][ $f ] ?? '';
						$guess = $cur ? '' : vra_guess_field( $keys, $f );
						?>
						<tr>
							<th scope="row"><label for="vra-field-<?php echo esc_attr( $f ); ?>"><?php echo esc_html( $lbl ); ?></label></th>
							<td><select id="vra-field-<?php echo esc_attr( $f ); ?>" name="<?php echo esc_attr( vra_field_name( 'fields', $f ) ); ?>">
								<option value=""><?php esc_html_e( '— None —', 'rescue-arcade' ); ?></option>
								<?php
								$opts = $keys;
								if ( $cur && ! in_array( $cur, $opts, true ) ) {
									$opts[] = $cur;
								}
								foreach ( $opts as $k ) :
									?>
									<option value="<?php echo esc_attr( $k ); ?>" <?php selected( $k, $cur ? $cur : $guess ); ?>><?php echo esc_html( $k ); ?></option>
								<?php endforeach; ?>
							</select>
							<?php if ( $guess ) : ?><span class="description"><?php esc_html_e( 'A guess, already in use. Save to keep it.', 'rescue-arcade' ); ?></span><?php endif; ?></td>
						</tr>
					<?php endforeach; ?>
					<tr><th scope="row"></th><td><p class="description"><?php esc_html_e( 'The custom field on each animal post that holds this. Pick the kind of post and save first to see its fields. With no status field, every animal counts as adoptable.', 'rescue-arcade' ); ?></p></td></tr>
					<?php
					vra_text_row( $s, 'adopted_values', __( 'Status words that mean adopted', 'rescue-arcade' ), __( 'Comma-separated, for example: Adopted, Home. “Adopted”, “Happy Tails” and “Placed” already count.', 'rescue-arcade' ) );
					vra_text_row( $s, 'pending_values', __( 'Status words that mean pending', 'rescue-arcade' ), __( 'Comma-separated. “Pending”, “On hold” and “Reserved” already count.', 'rescue-arcade' ) );
					?>
					<tr>
						<th scope="row"><label for="vra-tagline-from"><?php esc_html_e( 'Short line on each card', 'rescue-arcade' ); ?></label></th>
						<td><select id="vra-tagline-from" name="<?php echo esc_attr( vra_field_name( 'tagline_from' ) ); ?>">
							<option value="excerpt" <?php selected( 'excerpt', $s['tagline_from'] ); ?>><?php esc_html_e( 'The post’s excerpt (its first words)', 'rescue-arcade' ); ?></option>
							<option value="none" <?php selected( 'none', $s['tagline_from'] ); ?>><?php esc_html_e( 'None', 'rescue-arcade' ); ?></option>
						</select></td>
					</tr>
				</table>
			</div>

			<div class="vra-source" id="vra-source-list" <?php echo 'list' === $s['source'] ? '' : 'hidden'; ?>>
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><label for="vra-list-text"><?php esc_html_e( 'Animal list', 'rescue-arcade' ); ?></label></th>
						<td><textarea id="vra-list-text" class="large-text code" rows="12" name="<?php echo esc_attr( vra_field_name( 'list_text' ) ); ?>" aria-describedby="vra-list-help"><?php echo esc_textarea( $s['list_text'] ); ?></textarea>
						<p class="description" id="vra-list-help"><?php esc_html_e( 'Paste a CSV export from Wagtopia, Petstablished or Petfinder, or a spreadsheet with a header row: Name, Species, Sex, Age, Size, Status, Tagline, Photo URL, Profile URL. Or paste the pets.json that Rescue Setup makes.', 'rescue-arcade' ); ?></p></td>
					</tr>
				</table>
			</div>

			<h2 id="vra-flyers"><?php esc_html_e( 'Flyers', 'rescue-arcade' ); ?></h2>
			<p><?php
				printf(
					/* translators: %s: link to the list of flyers */
					esc_html__( 'Every animal has a one-page flyer to print, in your logo and colors. These details go at the bottom. Leave any blank to hide it. %s', 'rescue-arcade' ),
					'<a href="' . esc_url( admin_url( 'admin.php?page=rescue-arcade-flyers' ) ) . '">' . esc_html__( 'See the flyers', 'rescue-arcade' ) . '</a>'
				);
			?></p>
			<table class="form-table" role="presentation">
				<?php
				vra_text_row( $s, 'phone', __( 'Phone', 'rescue-arcade' ), __( 'Shown as “Call or text”.', 'rescue-arcade' ) );
				vra_text_row( $s, 'email', __( 'Email', 'rescue-arcade' ), '', 'email' );
				vra_text_row( $s, 'address', __( 'Address', 'rescue-arcade' ) );
				vra_text_row( $s, 'hours', __( 'Hours', 'rescue-arcade' ), __( 'For example: Open Saturday and Sunday, 10 to 4', 'rescue-arcade' ) );
				?>
			</table>

			<h2 id="vra-share"><?php esc_html_e( 'Sharing', 'rescue-arcade' ); ?></h2>
			<table class="form-table" role="presentation">
				<tr><th scope="row"><?php esc_html_e( 'Pixel pets', 'rescue-arcade' ); ?></th>
				<td><label><input type="checkbox" name="<?php echo esc_attr( vra_field_name( 'share' ) ); ?>" value="1" aria-describedby="vra-share-help" <?php checked( 1, (int) $s['share'] ); ?>> <?php esc_html_e( 'Visitors can share the pets they make in Pixel Studio to Volta’s Arcade (arcade.voltarae.com)', 'rescue-arcade' ); ?></label>
				<p class="description" id="vra-share-help"><?php esc_html_e( 'Only the picture is sent, never a name. Volta checks each one before it shows. Volta’s Arcade also has to know your site, so ask Volta before you turn this on.', 'rescue-arcade' ); ?></p></td></tr>
			</table>

			<h2><?php esc_html_e( 'Credits', 'rescue-arcade' ); ?></h2>
			<table class="form-table" role="presentation">
				<?php vra_text_row( $s, 'photo_credit', __( 'Photo credit', 'rescue-arcade' ), __( 'Shown at the foot of the arcade, like “Photos: Sandy & the Crew Animal Rescue”.', 'rescue-arcade' ) ); ?>
				<tr><th scope="row"><?php esc_html_e( 'Made by', 'rescue-arcade' ); ?></th>
				<td><label><input type="checkbox" name="<?php echo esc_attr( vra_field_name( 'credit' ) ); ?>" value="1" <?php checked( 1, (int) $s['credit'] ); ?>> <?php esc_html_e( 'Show “Rescue Arcade by Volta Rae” at the foot of the arcade', 'rescue-arcade' ); ?></label></td></tr>
			</table>

			<?php submit_button(); ?>
		</form>
	</div>
	<?php
}
