<?php
/* Sets up the throwaway WordPress for the arcade accounts tests (run by run.sh, from the command line). */
if ( PHP_SAPI !== 'cli' ) { exit; }
define( 'WP_INSTALLING', true );
$_SERVER['HTTP_HOST'] = parse_url( getenv( 'SITE' ), PHP_URL_HOST ) . ':' . parse_url( getenv( 'SITE' ), PHP_URL_PORT );
require getenv( 'WP_ROOT' ) . '/wp-load.php';
require_once ABSPATH . 'wp-admin/includes/upgrade.php';
wp_install( 'Volta\'s Arcade test', 'volta', 'volta@example.com', true, '', 'volta-pass-1' );
update_option( 'permalink_structure', '/%postname%/' );
update_option( 'arc_turnstile', array( 'site' => 'test-site-key', 'secret' => 'test-secret' ) );
echo "WordPress ready\n";
