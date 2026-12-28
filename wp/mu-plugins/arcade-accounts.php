<?php
/**
 * Plugin Name: Volta's Arcade accounts
 * Description: Arcade users (log in, sign up, account), saved scores and high-score boards for every game on arcade.voltarae.com, Raeomatic skies and Virtual Foster Pets saved to arcade accounts, and each account's plan (everyone on Free for now). Users → Arcade users manages the players. Rescue requests holds rescues asking to join the Pet Game. Shared pets holds the pixel pets visitors send, until Volta approves them.
 * Author: Volta Rae
 * Author URI: https://voltarae.com
 * License: AGPL-3.0-or-later
 *
 * A "must-use" plugin: WordPress loads every .php file in wp-content/mu-plugins/ by itself, so there is
 * nothing to activate. The code is in the arcade-accounts/ folder beside this file. The GitHub workflow
 * "Deploy to DreamHost" puts both here from the repo's wp/mu-plugins/ folder.
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }
if ( defined( 'ARC_LOADED' ) ) { return; }
define( 'ARC_LOADED', true );
define( 'ARC_DIR', __DIR__ . '/arcade-accounts' );

require_once ARC_DIR . '/core.php';
require_once ARC_DIR . '/plans.php';
require_once ARC_DIR . '/scores.php';
require_once ARC_DIR . '/starmatic.php';
require_once ARC_DIR . '/pages.php';
require_once ARC_DIR . '/admin.php';
require_once ARC_DIR . '/requests.php';
require_once ARC_DIR . '/pets.php';
require_once ARC_DIR . '/shared-pets.php';
