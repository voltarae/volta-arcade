<?php
/**
 * The arcade's account pages, in the arcade's own 16-bit look:
 *   log in, sign up, account, log out and privacy, at /login/ … (pretty permalinks) or /index.php?arcade=login …
 * and the little session answer the games read: /index.php?arcade=session.
 * WordPress's own log-in screens (forgot password, new password) get the same look.
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }

const ARC_PAGES = array( 'login', 'join', 'account', 'logout', 'privacy', 'session' );

/** Which arcade page this request is for, or ''. */
function arc_requested_page() {
    if ( isset( $_GET['arcade'] ) ) { $p = (string) $_GET['arcade']; return in_array( $p, ARC_PAGES, true ) ? $p : ''; }
    if ( ! get_option( 'permalink_structure' ) ) { return ''; }
    $path = (string) parse_url( isset( $_SERVER['REQUEST_URI'] ) ? $_SERVER['REQUEST_URI'] : '/', PHP_URL_PATH );
    $base = rtrim( (string) parse_url( home_url( '/' ), PHP_URL_PATH ), '/' );
    if ( $base && strpos( $path, $base ) === 0 ) { $path = substr( $path, strlen( $base ) ); }
    $p = trim( $path, '/' );
    return in_array( $p, ARC_PAGES, true ) && $p !== 'session' ? $p : '';
}

add_action( 'init', function () {
    $page = arc_requested_page();
    if ( ! $page ) { return; }
    nocache_headers();
    header( 'X-Frame-Options: DENY' );
    header( 'Referrer-Policy: same-origin' );
    switch ( $page ) {
        case 'session': arc_session_json(); break;
        case 'login':   arc_page_login(); break;
        case 'join':    arc_page_join(); break;
        case 'account': arc_page_account(); break;
        case 'logout':  arc_page_logout(); break;
        case 'privacy': arc_page_privacy(); break;
    }
    exit;
}, 1 );

/* ------------------------------------------------------------------ */
/* what the games read                                                 */
/* ------------------------------------------------------------------ */

function arc_session_json() {
    header( 'Content-Type: application/json; charset=utf-8' );
    header( 'Cache-Control: no-store' );
    $here = isset( $_GET['next'] ) ? wp_validate_redirect( wp_unslash( (string) $_GET['next'] ), '' ) : '';
    $nx = $here ? array( 'next' => $here ) : array();
    $out = array( 'wp' => 1, 'in' => false, 'api' => arc_api_base(), 'boards' => arc_settings()['boards'] === '1',
        'links' => array( 'login' => arc_url( 'login', $nx ), 'join' => arc_url( 'join', $nx ), 'account' => arc_url( 'account' ), 'privacy' => arc_url( 'privacy' ) ) );
    if ( is_user_logged_in() && arc_can() ) {
        $u = wp_get_current_user();
        $out['in'] = true;
        $out['name'] = $u->display_name;
        $out['onBoards'] = ! get_user_meta( $u->ID, 'arc_hide', true );
        $out['nonce'] = wp_create_nonce( 'wp_rest' );
        $out['links']['logout'] = arc_url( 'logout', array( '_wpnonce' => wp_create_nonce( 'arc_logout' ) ) + $nx );
    }
    echo wp_json_encode( $out );
}

/* ------------------------------------------------------------------ */
/* the look                                                            */
/* ------------------------------------------------------------------ */

function arc_css() {
    $font = esc_url( home_url( '/fonts/press-start-2p-latin-400-normal.woff2' ) );
    return '@font-face{font-family:"Press Start 2P";src:url(' . $font . ') format("woff2");font-display:swap}
:root{--pixel:"Press Start 2P",ui-monospace,monospace;--text:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;--night:#120d33;--ink:#f6f1ff;--muted:#c9c0ea;--panel:#1d1650;--line:#5b4fb3;--focus:#ffe066;--good:#7dffb0;--bad:#ffb4b4}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;font:1.05rem/1.6 var(--text);color:var(--ink);background:linear-gradient(180deg,#0a0724 0%,#120d33 45%,#2a1a5e 100%) fixed}
a{color:var(--focus)}a:hover{color:#fff}
:focus-visible{outline:4px solid var(--focus);outline-offset:3px}
.skip{position:absolute;left:-999px}.skip:focus{left:1rem;top:1rem;background:var(--focus);color:#14101c;padding:.5rem 1rem;z-index:9}
.top{padding:1.25rem 1rem;text-align:center}
.top a.home{font-family:var(--pixel);font-size:clamp(.9rem,3.5vw,1.3rem);color:var(--focus);text-decoration:none;text-shadow:3px 3px 0 #000}
main{max-width:34rem;margin:0 auto;padding:0 1rem 3rem}
main.wide{max-width:46rem}
.card{background:var(--panel);border:4px solid var(--line);box-shadow:6px 6px 0 #000;padding:1.25rem 1.25rem 1.5rem;margin:0 0 1.5rem}
h1{font-family:var(--pixel);font-size:1.15rem;line-height:1.6;margin:0 0 1rem;color:#fff}
h2{font-family:var(--pixel);font-size:.85rem;line-height:1.7;margin:1.5rem 0 .75rem;color:var(--focus)}
label{display:block;font-weight:700;margin:.9rem 0 .3rem}
input[type=text],input[type=email],input[type=password],input[type=number]{width:100%;font:inherit;padding:.65rem .75rem;border:3px solid #000;background:#fff;color:#111;border-radius:0}
.hint{color:var(--muted);font-size:.95rem;margin:.3rem 0 0}
.check{display:flex;gap:.6rem;align-items:flex-start;font-weight:400}.check input{width:1.4rem;height:1.4rem;margin-top:.15rem}
button,.btn{display:inline-block;font:inherit;font-weight:700;padding:.7rem 1.2rem;margin:1.1rem .5rem 0 0;border:3px solid #000;background:#fff;color:#14101c;cursor:pointer;text-decoration:none;box-shadow:4px 4px 0 #000}
button.go,.btn.go{background:var(--focus)}
button.danger{background:#ffd6d6}
button:disabled{opacity:.6;cursor:wait}
.msg{padding:.75rem 1rem;border:3px solid #000;margin:0 0 1rem;font-weight:700}
.msg.bad{background:var(--bad);color:#2a0000}.msg.good{background:var(--good);color:#002a12}
.msg:empty{display:none}
.hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
fieldset{border:0;margin:0;padding:0}legend{font-weight:700;margin:.9rem 0 .3rem;padding:0}
select{width:100%;font:inherit;padding:.65rem .75rem;border:3px solid #000;background:#fff;color:#111;border-radius:0}
.row{display:grid;grid-template-columns:3fr 2fr;gap:.6rem}.row label{margin-top:0;font-weight:400}
.kid{text-align:center}
table{width:100%;border-collapse:collapse;margin:.5rem 0}th,td{text-align:left;padding:.45rem .5rem;border-bottom:2px solid var(--line)}td.n,th.n{text-align:right}
.links{text-align:center;color:var(--muted)}
footer{text-align:center;color:var(--muted);font-size:.9rem;padding:0 1rem 2rem}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important;scroll-behavior:auto!important}}';
}

function arc_shell( $title, $body, $wide = false ) {
    header( 'Content-Type: text/html; charset=utf-8' );
    echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
       . '<meta name="robots" content="noindex"><meta name="theme-color" content="#120d33"><title>' . esc_html( $title ) . ' · Volta\'s Arcade</title>'
       . '<style>' . arc_css() . '</style></head><body>'
       . '<a class="skip" href="#main">Skip to the form</a>'
       . '<header class="top"><a class="home" href="' . esc_url( arc_home() ) . '">★ Volta\'s Arcade</a></header>'
       . '<main id="main" tabindex="-1"' . ( $wide ? ' class="wide"' : '' ) . '>' . $body . '</main>'
       . '<footer><a href="' . esc_url( arc_home() ) . '">Back to the arcade</a> · <a href="' . esc_url( arc_url( 'privacy' ) ) . '">Privacy</a></footer>'
       . '</body></html>';
}

/* ------------------------------------------------------------------ */
/* log in                                                              */
/* ------------------------------------------------------------------ */

function arc_page_login() {
    if ( is_user_logged_in() ) { wp_safe_redirect( arc_next() ); return; }
    $err = '';
    if ( ( $_SERVER['REQUEST_METHOD'] ?? '' ) === 'POST' ) {
        if ( ! isset( $_POST['_arcnonce'] ) || ! wp_verify_nonce( $_POST['_arcnonce'], 'arc_login' ) ) {
            $err = 'That form ran out. Try again.';
        } elseif ( ! arc_limit( 'login-' . arc_ip(), 20, 15 * MINUTE_IN_SECONDS ) ) {
            $err = 'Too many tries. Wait 15 minutes, or reset your password.';
        } else {
            $user = wp_signon( array( 'user_login' => wp_unslash( (string) ( $_POST['log'] ?? '' ) ), 'user_password' => (string) ( $_POST['pwd'] ?? '' ), 'remember' => ! empty( $_POST['rememberme'] ) ), is_ssl() );
            if ( is_wp_error( $user ) ) {
                $err = 'That email and password don\'t match an account.';
            } else {
                wp_safe_redirect( arc_next() ); return;
            }
        }
    }
    $next = arc_next();
    $joined = arc_settings()['open'] === '1';
    $body = '<div class="card"><h1>Log in</h1>'
        . '<p>Log in to save your scores and see them on the arcade high-score boards.</p>'
        . '<div class="msg bad" role="alert" id="err">' . esc_html( $err ) . '</div>'
        . '<form method="post" action="' . esc_url( arc_url( 'login' ) ) . '">'
        . wp_nonce_field( 'arc_login', '_arcnonce', false, false )
        . '<input type="hidden" name="next" value="' . esc_attr( $next ) . '">'
        . '<label for="log">Email</label><input type="email" id="log" name="log" autocomplete="username" required value="' . esc_attr( wp_unslash( (string) ( $_POST['log'] ?? '' ) ) ) . '">'
        . '<label for="pwd">Password</label><input type="password" id="pwd" name="pwd" autocomplete="current-password" required>'
        . '<label class="check"><input type="checkbox" name="rememberme" value="1" checked> Keep me logged in on this device</label>'
        . '<button class="go" type="submit">Log in</button></form>'
        . '<p class="hint"><a href="' . esc_url( wp_lostpassword_url( $next ) ) . '">Forgot your password?</a></p></div>'
        . ( $joined ? '<p class="links">New here? <a href="' . esc_url( arc_url( 'join', array( 'next' => $next ) ) ) . '">Make a free arcade account</a>.</p>' : '' );
    arc_shell( 'Log in', $body );
}

function arc_page_logout() {
    if ( is_user_logged_in() ) {
        if ( ! isset( $_GET['_wpnonce'] ) || ! wp_verify_nonce( $_GET['_wpnonce'], 'arc_logout' ) ) {
            arc_shell( 'Log out', '<div class="card"><h1>Log out?</h1><p><a class="btn go" href="' . esc_url( arc_url( 'logout', array( '_wpnonce' => wp_create_nonce( 'arc_logout' ) ) ) ) . '">Log out</a></p></div>' );
            return;
        }
        wp_logout();
    }
    wp_safe_redirect( arc_next( arc_home() ) );
}

/* ------------------------------------------------------------------ */
/* sign up                                                             */
/* ------------------------------------------------------------------ */

function arc_page_join() {
    if ( is_user_logged_in() ) { wp_safe_redirect( arc_next() ); return; }
    if ( arc_settings()['open'] !== '1' ) {
        arc_shell( 'Sign up', '<div class="card"><h1>Sign-ups are closed</h1><p>New arcade accounts are paused for now. You can still play every game; scores save on this device.</p></div>' );
        return;
    }
    $keys = arc_turnstile();
    $cfg = array( 'api' => arc_api_base(), 'next' => arc_next(), 'login' => arc_url( 'login', array( 'next' => arc_next() ) ) );
    $months = array( 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December' );
    $mo = '<option value="">Month</option>'; foreach ( $months as $i => $m ) { $mo .= '<option value="' . ( $i + 1 ) . '">' . $m . '</option>'; }
    $yr = '<option value="">Year</option>'; for ( $y = (int) gmdate( 'Y' ); $y >= (int) gmdate( 'Y' ) - 100; $y-- ) { $yr .= '<option>' . $y . '</option>'; }
    $body = '<div class="card" id="join"><h1>Make an arcade account</h1>'
        . '<p>It\'s free. Your scores save to your account, and your best ones can go on the arcade high-score boards.</p>'
        . '<div class="msg" role="status" aria-live="polite" id="msg"></div>'
        . '<form id="step0" novalidate><fieldset><legend>When were you born?</legend>'
        . '<div class="row"><div><label for="bm">Month</label><select id="bm" required>' . $mo . '</select></div>'
        . '<div><label for="by">Year</label><select id="by" required>' . $yr . '</select></div></div></fieldset>'
        . '<p class="hint">We ask everyone. Your birth month and year aren\'t kept.</p>'
        . '<button class="go" type="submit">Next</button></form>'
        . '<form id="step1" hidden novalidate>'
        . '<label for="name">Player name</label><input type="text" id="name" maxlength="24" autocomplete="nickname" required aria-describedby="name-hint">'
        . '<p class="hint" id="name-hint">Shown on the high-score boards. A nickname is great.</p>'
        . '<label for="email">Email</label><input type="email" id="email" autocomplete="email" required aria-describedby="email-hint">'
        . '<p class="hint" id="email-hint">We\'ll send a 6-digit code to check it. It\'s never shown to anyone.</p>'
        . '<div class="hp" aria-hidden="true"><label for="website">Leave this empty</label><input type="text" id="website" tabindex="-1" autocomplete="off"></div>'
        . ( $keys ? '<div class="cf-turnstile" data-sitekey="' . esc_attr( $keys['site'] ) . '" data-action="arcade_signup" data-theme="dark"></div>' : '' )
        . '<button class="go" type="submit">Send my code</button></form>'
        . '<form id="step2" hidden novalidate>'
        . '<p id="sent" tabindex="-1"></p>'
        . '<label for="code">6-digit code</label><input type="text" id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required>'
        . '<label for="pass">Choose a password</label><input type="password" id="pass" autocomplete="new-password" minlength="8" required aria-describedby="pass-hint">'
        . '<p class="hint" id="pass-hint">At least 8 characters.</p>'
        . '<button class="go" type="submit">Make my account</button> <button type="button" id="again">Start over</button></form></div>'
        . '<div class="card kid" id="kid" tabindex="-1" hidden><h1>Keep playing!</h1><p>Arcade accounts are for players 13 and older for now.</p>'
        . '<p>You can still play every game. Your scores save on this device.</p><p><a class="btn go" href="' . esc_url( arc_home() ) . '">Back to the arcade</a></p></div>'
        . '<p class="links" id="have">Already have an account? <a href="' . esc_url( $cfg['login'] ) . '">Log in</a>.</p>'
        . ( $keys ? '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>' : '' )
        . '<script>(function(){var C=' . wp_json_encode( $cfg ) . ',t0=Date.now(),pass="",pending="",KID="arcade-u13",$=function(i){return document.getElementById(i)};'
        . 'function say(m,k){var e=$("msg");e.className="msg "+(k||"");e.textContent=m;}'
        . 'function api(p,b){return fetch(C.api+p.replace(/^\//,""),{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j&&j.message||"Something went wrong. Try again.");return j;});});}'
        . 'function busy(f,on){Array.prototype.forEach.call(f.querySelectorAll("button"),function(b){b.disabled=on;});}'
        . 'function kid(){$("join").hidden=true;$("have").hidden=true;$("kid").hidden=false;$("kid").focus();}'
        . 'try{if(+localStorage.getItem(KID)>Date.now()-864e5)kid();}catch(_){}'
        . '$("step0").addEventListener("submit",function(e){e.preventDefault();var f=e.target,m=$("bm").value,y=$("by").value;'
        . 'if(!m){say("Pick your birth month.","bad");$("bm").focus();return;}if(!y){say("Pick your birth year.","bad");$("by").focus();return;}'
        . 'busy(f,true);say("");api("join/age",{month:+m,year:+y}).then(function(j){if(j.kid){try{localStorage.setItem(KID,String(Date.now()));}catch(_){}kid();return;}'
        . 'pass=j.agePass;f.hidden=true;$("step1").hidden=false;$("name").focus();}).catch(function(x){say(x.message,"bad");}).then(function(){busy(f,false);});});'
        . '$("step1").addEventListener("submit",function(e){e.preventDefault();var f=e.target,n=$("name").value.trim(),m=$("email").value.trim();'
        . 'if(!n){say("Add a player name.","bad");$("name").focus();return;}if(!/^\S+@\S+\.\S+$/.test(m)){say("Add your email address.","bad");$("email").focus();return;}'
        . 'var cap=(f.querySelector("[name=cf-turnstile-response]")||{}).value||"";busy(f,true);say("Sending your code…");'
        . 'api("join/start",{agePass:pass,name:n,email:m,website:$("website").value,took:Date.now()-t0,captcha:cap}).then(function(j){pending=j.pending;f.hidden=true;$("step2").hidden=false;say("");'
        . '$("sent").textContent="We sent a 6-digit code to "+j.email+". It can take a minute; check your spam folder too.";$("code").focus();})'
        . '.catch(function(x){say(x.message,"bad");if(window.turnstile)try{turnstile.reset();}catch(_){}}).then(function(){busy(f,false);});});'
        . '$("step2").addEventListener("submit",function(e){e.preventDefault();var f=e.target;if($("pass").value.length<8){say("Make your password at least 8 characters.","bad");$("pass").focus();return;}'
        . 'busy(f,true);say("Making your account…");api("join/finish",{pending:pending,code:$("code").value,password:$("pass").value,next:C.next}).then(function(j){say("Your account is ready! Taking you back…","good");location.href=j.next;})'
        . '.catch(function(x){say(x.message,"bad");busy(f,false);});});'
        . '$("again").addEventListener("click",function(){pending="";$("step2").hidden=true;$("step1").hidden=false;say("");$("name").focus();});})();</script>';
    arc_shell( 'Sign up', $body );
}

/* ------------------------------------------------------------------ */
/* account                                                             */
/* ------------------------------------------------------------------ */

function arc_page_account() {
    if ( ! is_user_logged_in() ) { wp_safe_redirect( arc_url( 'login', array( 'next' => arc_url( 'account' ) ) ) ); return; }
    if ( ! arc_can() ) {
        arc_shell( 'Account', '<div class="card"><h1>Not an arcade account</h1><p>This WordPress account can\'t play with saved scores. <a href="' . esc_url( admin_url() ) . '">Go to the dashboard</a>.</p></div>' );
        return;
    }
    $u = wp_get_current_user();
    $cfg = array( 'api' => arc_api_base(), 'nonce' => wp_create_nonce( 'wp_rest' ), 'home' => arc_home(), 'playerOnly' => arc_player_only( $u->ID ) );
    $scores = arc_my_scores( $u->ID );
    $rows = '';
    foreach ( $scores as $s ) {
        $rows .= '<tr><td>' . esc_html( $s['gameName'] ) . ( $s['board'] ? '<br><span class="hint">' . esc_html( str_replace( array( ':', '-' ), array( ' · ', ' ' ), $s['board'] ) ) . '</span>' : '' ) . '</td>'
              . '<td class="n">' . esc_html( $s['bestDisp'] ) . '</td><td class="n">' . intval( $s['plays'] ) . '</td></tr>';
    }
    $scoreHtml = $rows ? '<table><caption class="hint" style="text-align:left">Your best score in each game</caption><thead><tr><th scope="col">Game</th><th scope="col" class="n">Best</th><th scope="col" class="n">Games played</th></tr></thead><tbody>' . $rows . '</tbody></table>'
        : '<p>No saved scores yet. <a href="' . esc_url( arc_home() ) . '">Pick a game</a> and play while you\'re logged in.</p>';
    $onBoards = ! get_user_meta( $u->ID, 'arc_hide', true );
    $adminHid = get_user_meta( $u->ID, 'arc_hide', true ) === 'admin';
    $body = '<div class="card"><h1>Hi, ' . esc_html( $u->display_name ) . '!</h1>'
        . '<div class="msg" role="status" aria-live="polite" id="msg"></div>'
        . arc_plan_html( $u->ID )
        . '<h2>Your scores</h2>' . $scoreHtml
        . '<h2>Player name</h2><form id="f-name"><label for="name">Shown on the high-score boards</label><input type="text" id="name" maxlength="24" value="' . esc_attr( $u->display_name ) . '">'
        . '<label class="check"><input type="checkbox" id="boards"' . checked( $onBoards, true, false ) . ( $adminHid ? ' disabled' : '' ) . '> Show my best scores on the arcade high-score boards</label>'
        . ( $adminHid ? '<p class="hint">The arcade has taken your name off the boards. Your scores still save to your account.</p>' : '' )
        . '<button class="go" type="submit">Save</button></form>'
        . '<h2>Email and password</h2><form id="f-sec"><label for="email">Email</label><input type="email" id="email" autocomplete="email" value="' . esc_attr( $u->user_email ) . '">'
        . '<label for="newpass">New password</label><input type="password" id="newpass" autocomplete="new-password" minlength="8" aria-describedby="np-hint"><p class="hint" id="np-hint">Leave it empty to keep your password.</p>'
        . '<label for="cur">Current password</label><input type="password" id="cur" autocomplete="current-password" required aria-describedby="cur-hint"><p class="hint" id="cur-hint">Needed to change your email or password.</p>'
        . '<button class="go" type="submit">Save changes</button></form>'
        . apply_filters( 'arc_account_sections', '', $u )   // starmatic.php adds the player's Raeomatic skies and devices
        . '<h2>Your data</h2><p><button type="button" id="export">Download my data</button></p>'
        . '<form id="f-del"><p>' . ( $cfg['playerOnly'] ? 'Delete your account, all your scores and your Raeomatic skies for good.' : 'Delete all your saved scores for good.' ) . '</p>'
        . '<label for="delpass">Your password</label><input type="password" id="delpass" autocomplete="current-password" required>'
        . '<button class="danger" type="submit">' . ( $cfg['playerOnly'] ? 'Delete my account' : 'Delete my scores' ) . '</button></form>'
        . '<p><a class="btn" href="' . esc_url( arc_url( 'logout', array( '_wpnonce' => wp_create_nonce( 'arc_logout' ) ) ) ) . '">Log out</a> <a class="btn" href="' . esc_url( arc_home() ) . '">Back to the arcade</a></p></div>'
        . '<script>(function(){var C=' . wp_json_encode( $cfg ) . ',$=function(i){return document.getElementById(i)};'
        . 'function say(m,k){var e=$("msg");e.className="msg "+(k||"");e.textContent=m;if(m)e.scrollIntoView({block:"nearest"});}'
        . 'function api(m,p,b){return fetch(C.api+p,{method:m,credentials:"same-origin",headers:{"Content-Type":"application/json","X-WP-Nonce":C.nonce},body:b?JSON.stringify(b):undefined}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j&&j.message||"Something went wrong. Try again.");return j;});});}'
        . '$("f-name").addEventListener("submit",function(e){e.preventDefault();var b={name:$("name").value};if(!$("boards").disabled)b.onBoards=$("boards").checked;api("POST","me",b).then(function(j){$("name").value=j.name;say("Saved.","good");}).catch(function(x){say(x.message,"bad");});});'
        . '$("f-sec").addEventListener("submit",function(e){e.preventDefault();api("POST","me",{email:$("email").value,password:$("newpass").value||undefined,current:$("cur").value}).then(function(){$("cur").value="";$("newpass").value="";say("Saved.","good");}).catch(function(x){say(x.message,"bad");});});'
        . '$("export").addEventListener("click",function(){api("GET","me/export").then(function(j){var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(j,null,2)],{type:"application/json"}));a.download="volta-arcade-my-data.json";document.body.appendChild(a);a.click();a.remove();say("Your data file is downloading.","good");}).catch(function(x){say(x.message,"bad");});});'
        . '$("f-del").addEventListener("submit",function(e){e.preventDefault();if(!confirm(C.playerOnly?"Delete your arcade account and all your scores? This can\'t be undone.":"Delete all your saved scores? This can\'t be undone."))return;'
        . 'api("DELETE","me",{current:$("delpass").value}).then(function(j){if(j.deleted==="account"){location.href=C.home;}else{say("Your scores are deleted.","good");setTimeout(function(){location.reload();},800);}}).catch(function(x){say(x.message,"bad");});});'
        . '})();</script>';
    arc_shell( 'Your account', $body, true );
}

/* ------------------------------------------------------------------ */
/* privacy                                                             */
/* ------------------------------------------------------------------ */

function arc_page_privacy() {
    $ts = arc_turnstile() ? '<li>The sign-up page uses Cloudflare Turnstile to check that you\'re a person. Cloudflare sees your visit to that page.</li>' : '';
    $body = '<div class="card"><h1>Privacy</h1>'
        . '<p>You can play every game in Volta\'s Arcade without an account. Without one, your scores stay in your own browser.</p>'
        . '<h2>With an arcade account</h2><ul>'
        . '<li>We keep your email, your player name, your password (scrambled, never readable) and your saved scores.</li>'
        . '<li>If you connect Raeomatic, we keep your skies (your goal, galaxies, classes, study log, snacks, pictures you add and your star bot) and the last 15 versions of each, so you can open them on any device. Each device you connect gets its own pass. We keep only a scrambled copy of it, with the kind of device and when it was last used, and you can sign any device out from your account page.</li>'
        . '<li>We note which plan your account is on. Every account is on the free plan for now.</li>'
        . '<li>Your player name and your best scores show on the arcade high-score boards, unless you turn that off on your account page.</li>'
        . '<li>Your email is only used to send you a sign-up code or a password reset. It\'s never shown or shared.</li>'
        . '<li>A log-in cookie keeps you logged in. The arcade has no ads and no trackers.</li>' . $ts
        . '<li>Accounts are for people 13 and older. Sign-up asks for your birth month and year to check; they aren\'t kept. Players under 13 play without an account.</li></ul>'
        . '<h2>If you ask to add your rescue</h2><p>The <a href="' . esc_url( arr_url() ) . '">Add your rescue</a> page sends what you type to Volta: your rescue\'s details and the name and email of the person to write to. '
        . 'It\'s kept privately and only used to set your rescue up in the arcade and write to you about it. Ask Volta any time to delete it.</p>'
        . '<h2>If you share a pixel pet</h2><p>We get the pixel picture, which look it started from and which rescue\'s site it was made on. We don\'t ask for a name, an email or a message. '
        . 'Volta looks at each picture before anyone else can see it. To keep robots out, we count how many pets come from one internet address in an hour, using a scrambled copy of the address that isn\'t kept with the picture.</p>'
        . '<h2>Your choices</h2><p>On <a href="' . esc_url( arc_url( 'account' ) ) . '">your account page</a> you can change your name, take your scores off the boards, download everything we keep, or delete your account and scores for good.</p>'
        . '<p>Questions? Write to Volta through <a href="https://voltarae.com/">voltarae.com</a>.</p></div>';
    arc_shell( 'Privacy', $body );
}

/* ------------------------------------------------------------------ */
/* WordPress's own log-in screens, in the arcade look                  */
/* ------------------------------------------------------------------ */

add_action( 'login_enqueue_scripts', function () {
    echo '<style>' . arc_css() . '
body.login{background:linear-gradient(180deg,#0a0724 0%,#120d33 45%,#2a1a5e 100%) fixed;color:var(--ink)}
.login h1 a{background:none!important;width:auto!important;height:auto!important;text-indent:0!important;font-family:var(--pixel);font-size:1.1rem;color:var(--focus)!important;text-shadow:3px 3px 0 #000}
.login form{background:var(--panel)!important;border:4px solid var(--line)!important;box-shadow:6px 6px 0 #000!important;color:var(--ink)}
.login label{color:var(--ink)}
.login .message,.login .notice,.login #login_error{border:3px solid #000!important;color:#14101c}
.login #nav a,.login #backtoblog a,.privacy-policy-page-link a{color:var(--focus)!important}
.wp-core-ui .button-primary{background:var(--focus)!important;border:3px solid #000!important;color:#14101c!important;box-shadow:4px 4px 0 #000!important;border-radius:0!important;text-shadow:none!important}
.language-switcher{display:none}</style>';
} );
add_filter( 'login_headerurl', 'arc_home' );
add_filter( 'login_headertext', function () { return '★ Volta\'s Arcade'; } );
add_filter( 'login_site_html_link', function () { return '<a href="' . esc_url( arc_home() ) . '">&larr; Back to the arcade</a>'; } );
/* WordPress's own emails come from the arcade, not "WordPress". */
add_filter( 'wp_mail_from_name', function ( $n ) { return $n === 'WordPress' ? 'Volta\'s Arcade' : $n; } );
add_filter( 'retrieve_password_title', function () { return 'Reset your Volta\'s Arcade password'; } );
