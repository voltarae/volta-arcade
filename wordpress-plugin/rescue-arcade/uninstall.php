<?php
// Removes the plugin's settings when it is deleted from Plugins. Your posts and animals are not touched.
defined( 'WP_UNINSTALL_PLUGIN' ) || exit;
delete_option( 'vra_settings' );
delete_transient( 'vra_pets' );
