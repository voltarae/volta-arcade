<?php
// php -S router, set up like the DreamHost server: real files as they are, the front page is index.html,
// everything else through WordPress (as its .htaccess does).
$path = parse_url( $_SERVER['REQUEST_URI'], PHP_URL_PATH );
$file = __DIR__ . $path;
// a stand-in for Cloudflare Turnstile's check: only "person" (sign-up page) and "person-rescue" (Add your rescue page) pass
if ( strpos( $path, '/turnstile-mock/' ) === 0 ) { header( 'Content-Type: application/json' ); $t = $_POST['response'] ?? '';
    echo json_encode( array( 'success' => $t === 'person' || $t === 'person-rescue', 'action' => $t === 'person-rescue' ? 'arcade_rescue' : 'arcade_signup' ) ); return; }
// "/" is index.html, unless the test asks for a server that prefers index.php (then WordPress must still show the arcade)
if ( $path === '/' && empty( $_SERVER['HTTP_X_TEST_INDEX_PHP'] ) && empty( $_SERVER['QUERY_STRING'] ) ) { header( 'Content-Type: text/html; charset=utf-8' ); readfile( __DIR__ . '/index.html' ); return; }
if ( $path !== '/' && is_file( $file ) && substr( $file, -4 ) !== '.php' ) { return false; }
if ( $path !== '/' && is_dir( $file ) && is_file( rtrim( $file, '/' ) . '/index.html' ) ) { header( 'Content-Type: text/html; charset=utf-8' ); readfile( rtrim( $file, '/' ) . '/index.html' ); return; }
if ( is_file( $file ) && substr( $file, -4 ) === '.php' ) { chdir( dirname( $file ) ); require $file; return; }
if ( $path !== '/' && is_dir( $file ) && is_file( rtrim( $file, '/' ) . '/index.php' ) ) { chdir( $file ); require rtrim( $file, '/' ) . '/index.php'; return; }
chdir( __DIR__ );
require __DIR__ . '/index.php';
