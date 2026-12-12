#!/usr/bin/env bash
# Tests for the arcade accounts (wp/mu-plugins): a throwaway WordPress on SQLite (no MySQL needed) with the
# arcade's files beside it, as on arcade.voltarae.com, served by PHP's own web server and driven with fetch.
# Usage: tests/accounts/run.sh
#   WP_SRC      a WordPress folder to copy (otherwise the latest WordPress is downloaded from wordpress.org)
#   SQLITE_SRC  a copy of the SQLite Database Integration plugin folder (otherwise downloaded from GitHub)
#   KEEP=1      keep the test site afterwards
set -u
HERE=$(cd "$(dirname "$0")" && pwd); ROOT=$(cd "$HERE/../.." && pwd)
[ -d "$HERE/node_modules/jsdom" ] || (cd "$HERE" && npm install --no-audit --no-fund --silent) || { echo "Couldn't install jsdom"; exit 1; }
export PORT=${PORT:-8891} WORK=$(mktemp -d)
export WP_ROOT="$WORK/wp" SITE="http://127.0.0.1:$PORT"
trap 'kill ${PHP_PID:-} 2>/dev/null; [ -n "${KEEP:-}" ] && echo "kept $WORK" || rm -rf "$WORK"' EXIT

# WordPress and the SQLite drop-in
if [ -n "${WP_SRC:-}" ]; then cp -r "$WP_SRC" "$WP_ROOT"
else curl -sSfL https://wordpress.org/latest.tar.gz | tar xz -C "$WORK" && mv "$WORK/wordpress" "$WP_ROOT" || { echo "Couldn't download WordPress"; exit 1; }; fi
SQ="$WP_ROOT/wp-content/plugins/sqlite-database-integration"
mkdir -p "$WP_ROOT/wp-content/plugins" "$WP_ROOT/wp-content/database" "$WP_ROOT/wp-content/mu-plugins"
if [ -n "${SQLITE_SRC:-}" ]; then cp -rL "$SQLITE_SRC" "$SQ"
else
  curl -sSfL -o "$WORK/sq.zip" https://github.com/WordPress/sqlite-database-integration/archive/refs/tags/v2.1.16.zip || { echo "Couldn't download the SQLite plugin"; exit 1; }
  mkdir -p "$WORK/sq" && (cd "$WORK/sq" && unzip -q ../sq.zip) && mv "$WORK"/sq/*/ "$SQ"
fi
sed -e "s#{SQLITE_IMPLEMENTATION_FOLDER_PATH}#$SQ#" -e "s#{SQLITE_PLUGIN}#sqlite-database-integration/load.php#" "$SQ/db.copy" > "$WP_ROOT/wp-content/db.php"
salt() { head -c 24 /dev/urandom | base64 | tr -d '/+='; }
cat > "$WP_ROOT/wp-config.php" <<PHP
<?php
define( 'DB_NAME', 'wp' ); define( 'DB_USER', 'wp' ); define( 'DB_PASSWORD', 'wp' ); define( 'DB_HOST', 'localhost' );
define( 'DB_CHARSET', 'utf8' ); define( 'DB_COLLATE', '' );
define( 'DB_DIR', '$WP_ROOT/wp-content/database/' ); define( 'DB_FILE', '.ht.sqlite' );
define( 'AUTH_KEY', '$(salt)' ); define( 'SECURE_AUTH_KEY', '$(salt)' ); define( 'LOGGED_IN_KEY', '$(salt)' ); define( 'NONCE_KEY', '$(salt)' );
define( 'AUTH_SALT', '$(salt)' ); define( 'SECURE_AUTH_SALT', '$(salt)' ); define( 'LOGGED_IN_SALT', '$(salt)' ); define( 'NONCE_SALT', '$(salt)' );
define( 'WP_HOME', '$SITE' ); define( 'WP_SITEURL', '$SITE' );
define( 'WP_DEBUG', true ); define( 'WP_DEBUG_DISPLAY', false ); define( 'WP_DEBUG_LOG', '$WORK/debug.log' );
define( 'DISABLE_WP_CRON', true ); define( 'AUTOMATIC_UPDATER_DISABLED', true ); define( 'WP_HTTP_BLOCK_EXTERNAL', true ); define( 'WP_ACCESSIBLE_HOSTS', '127.0.0.1' );
define( 'ARC_TEST_MAIL', true ); define( 'ARC_TURNSTILE_API', '$SITE/turnstile-mock/' );
\$table_prefix = 'wp_';
if ( ! defined( 'ABSPATH' ) ) { define( 'ABSPATH', __DIR__ . '/' ); }
require_once ABSPATH . 'wp-settings.php';
PHP

# the arcade beside WordPress, and the accounts code, as the deploy puts them on the server
cp -r "$ROOT/arcade/." "$WP_ROOT/"
cp -r "$ROOT/wp/mu-plugins/." "$WP_ROOT/wp-content/mu-plugins/"
cp "$HERE/router.php" "$WP_ROOT/router.php"
# test site only: emails aren't sent, they're kept as files (the sign-up code)
cat > "$WP_ROOT/wp-content/mu-plugins/test-mail.php" <<'PHP'
<?php add_filter( 'pre_wp_mail', function ( $r, $a ) { $d = WP_CONTENT_DIR . '/test-mail'; @mkdir( $d );
    file_put_contents( $d . '/' . sanitize_file_name( is_array( $a['to'] ) ? $a['to'][0] : $a['to'] ) . '.txt', $a['subject'] . "\n\n" . $a['message'] ); return true; }, 10, 2 );
PHP

php "$HERE/setup.php" || { echo "WordPress setup failed"; exit 1; }
curl -s -o /dev/null "$SITE/" && { echo "Something is already using port $PORT. Stop it, or run with PORT=another number."; exit 1; }
PHP_CLI_SERVER_WORKERS=4 php -S "127.0.0.1:$PORT" -t "$WP_ROOT" "$WP_ROOT/router.php" >"$WORK/php.log" 2>&1 &
PHP_PID=$!
for i in $(seq 50); do curl -s -o /dev/null "$SITE/" && break; sleep 0.2; done

node --test --test-concurrency=1 "$HERE"/*.test.mjs; fail=$?
if [ -s "$WORK/debug.log" ]; then
  notices=$(grep -iv "deprecated\|sendmail" "$WORK/debug.log" | grep -i "arcade-accounts" | head -20)
  [ -n "$notices" ] && { echo "── PHP notices from the arcade accounts code"; echo "$notices"; fail=1; }
fi
[ $fail = 0 ] && echo "All arcade accounts tests passed." || echo "Some arcade accounts tests FAILED."
exit $fail
