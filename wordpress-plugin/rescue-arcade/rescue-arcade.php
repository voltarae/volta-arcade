<?php
/**
 * Plugin Name:       Rescue Arcade
 * Plugin URI:        https://github.com/voltarae/volta-arcade
 * Description:       A 16-bit, accessible arcade for animal rescues: flash cards of your adoptable and adopted animals, a maze game, a pet-care quiz and a photo-to-pixel-art builder, plus a printable flyer for each animal. Set it up under Rescue Arcade, then place it with the [rescue_arcade] shortcode.
 * Version:           1.4.6
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * Author:            Volta Rae
 * Author URI:        https://voltarae.com
 * License:           AGPL-3.0-or-later
 * License URI:       https://www.gnu.org/licenses/agpl-3.0.html
 * Text Domain:       rescue-arcade
 *
 * Rescue Arcade, a WordPress plugin. Copyright (C) 2026 Volta Rae.
 * This program is free software: you can redistribute it and/or modify it under the terms of the
 * GNU Affero General Public License as published by the Free Software Foundation, either version 3
 * of the License, or (at your option) any later version. See LICENSE.
 */

defined( 'ABSPATH' ) || exit;

define( 'VRA_VERSION', '1.4.6' );
define( 'VRA_FILE', __FILE__ );
define( 'VRA_DIR', plugin_dir_path( __FILE__ ) );
define( 'VRA_URL', plugin_dir_url( __FILE__ ) );

require_once VRA_DIR . 'includes/options.php';
require_once VRA_DIR . 'includes/pets.php';
require_once VRA_DIR . 'includes/rest.php';
require_once VRA_DIR . 'includes/shortcode.php';
require_once VRA_DIR . 'includes/flyer.php';
if ( is_admin() ) {
	require_once VRA_DIR . 'includes/admin.php';
}

register_activation_hook( __FILE__, 'vra_activate' );
function vra_activate() {
	if ( false === get_option( 'vra_settings', false ) ) {
		add_option( 'vra_settings', vra_defaults(), '', false );
	}
}

add_filter( 'plugin_action_links_' . plugin_basename( __FILE__ ), function ( $links ) {
	array_unshift( $links, '<a href="' . esc_url( admin_url( 'admin.php?page=rescue-arcade' ) ) . '">' . esc_html__( 'Set up', 'rescue-arcade' ) . '</a>' );
	return $links;
} );
