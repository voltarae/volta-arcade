# Rescue Arcade

A 16-bit, fully accessible arcade for animal rescues, built from the same ideas as the Flannel Bush Gardens arcade. Flash cards of the rescue's adoptable and adopted animals, a maze game, a pet facts game show, a pet-care quiz and a photo-to-pixel-art builder, all in the rescue's own name, logo and colors.

The first rescue is **Sandy & the Crew Animal Rescue** (Pomona, CA). It lives at **arcade.voltarae.com/pets/**, as the Pet Game in [Volta's Arcade](arcade/hub/README.md), the front page of **arcade.voltarae.com** where all of Volta Rae's games stand in their own 16-bit cabinets.

There are two ways to use it, and both are free under the GNU AGPL (see [License](#license)):

1. **[As a WordPress plugin](#use-it-as-a-wordpress-plugin)** on the rescue's own WordPress site. It reads the animals straight from the site's animal posts, or from a pasted list.
2. **[As a standalone website](#use-it-as-a-standalone-website)**: plain files you clone or download from GitHub and put on any web host, GitHub Pages included.

## Use it as a WordPress plugin

1. Get **rescue-arcade.zip**: from this repository's **Releases** page, or from the latest **Build the WordPress plugin** run under **Actions** (its *rescue-arcade-plugin* download, which GitHub gives you zipped once more: unzip that one first). To build it yourself, run `python3 tools/build_plugin.py` and use `dist/rescue-arcade.zip`. A new release is made by pushing a version tag like `v1.0.0` that matches the plugin's version.
2. In WordPress: **Plugins → Add New Plugin → Upload Plugin**, choose the zip, then **Install Now** and **Activate**.
3. Open **Rescue Arcade** in the dashboard menu and fill it in:
   - **Your rescue**: name, short name, arcade title, welcome line, city, and whether you place cats, dogs or both.
   - **Logo and colors**: pick the logo from the Media Library and describe it for screen readers. Colors are checked as the arcade loads, so text always stays readable.
   - **Links**: adopt, apply, foster, donate, Happy Tails and so on, shown on animal cards and after games.
   - **Animals**: either *animal posts on this site* (pick the kind of post, like Dogs, and which custom field holds the status, sex, age and so on; the page guesses them for you) or *a list I paste in* (a CSV export from Wagtopia, Petstablished or Petfinder, or the `pets.json` that Rescue Setup makes). The page shows how many animals it found and how many are adoptable, pending and adopted.
4. Put the arcade on any page with a **Shortcode** block:

| Shortcode | Shows |
|---|---|
| `[rescue_arcade]` | the whole arcade, with every game |
| `[rescue_arcade game="cards"]` | Pet Card Shop: collectible cards of adoptable animals |
| `[rescue_arcade game="happy-tails"]` | Happy Tails cards of adopted animals |
| `[rescue_arcade game="maze"]` | Rescue Run, the maze game |
| `[rescue_arcade game="quiz"]` | Paws & Facts, the pet facts game show |
| `[rescue_arcade game="builder"]` | Pixel Studio, make a pixel pet from a starter or a photo |
| `[rescue_arcade game="foster"]` | Virtual Foster Pet, a pet that lives at its own link |

Each animal also has a **printable flyer**: one letter-size page in the rescue's logo and colors, with the photo, details, contact details and a QR code to the animal's page. Find them under **Rescue Arcade → Flyers** (one at a time, or every adoptable animal at once) and beside each animal in the posts list. The phone, email, address and hours on them are in the settings. A theme can change what a flyer says with the `vra_flyer` filter, and its fonts with the `vra_flyer_head` action.

Add `height="900"` to change the starting height; the frame then grows to fit the arcade by itself. Under it, a link opens the arcade full screen.

How it works: the plugin carries the arcade's pages in its `app/` folder and shows them in a frame on the page. They read the rescue's settings and animals from two read-only addresses on the same site, `/wp-json/rescue-arcade/v1/rescue` and `/pets`, which hold only what the rescue already shows the public: its name, logo, colors, links and **published** animal posts (drafts and private posts never show). Nothing is sent to any other site, unless the rescue turns on **Sharing** in the settings (off at first; see [Shared pets](#shared-pets)). A changed animal post shows in the arcade right away; otherwise the list is kept for 10 minutes. Deleting the plugin removes its settings.

## Use it as a standalone website

1. Clone or download this repository (**Code → Download ZIP** on GitHub).
2. Add your rescue: open `arcade/pets/setup.html` in a browser (from a web address, see step 4), fill it in, press **Preview** to try the whole arcade on that device, then download `rescue.json`, `pets.json` and the logo. Put them in a new folder `arcade/pets/rescues/<your-rescue-id>/` (or copy `arcade/pets/rescues/_template/` and edit it by hand).
3. Pick your rescue: open any page with `?rescue=<your-rescue-id>`, or make it the default by changing `DEFAULT_RESCUE` in `arcade/pets/shared/arcade.js`.
4. Put the `arcade/pets/` folder on any web host; it has everything the Rescue Arcade needs. (The whole `arcade/` folder is Volta's Arcade, with the Rescue Arcade inside it as the Pet Game.) There is no build step. The pages have to be opened from a web address, not straight from a folder on your computer; to try them on your computer, run `python3 -m http.server` in `arcade/pets/` and open http://localhost:8000.
   - **GitHub Pages**: in your copy of the repository, **Settings → Pages → Deploy from a branch → main / (root)**. The address ends in `/arcade/`, and the root page sends visitors there; the Rescue Arcade is at `/arcade/pets/`.
   - **DreamHost or any host with SFTP**: see [Hosting](#hosting) for the workflow that keeps arcade.voltarae.com in step with GitHub.

## The games

These pages are in `arcade/pets/`.

| Page | What it is |
|---|---|
| `index.html` | **The street**: a 16-bit street in the rescue’s colors with a shop for each game, and an adoption center whose windows show the adoptable pets (tap one to meet them) |
| `rescues.html` | **Pet Card Shop**: collectible trading cards made from the rescue’s animal list, with traits taken from each pet’s own description, a binder to fill, and a “Who’s who?” matching game. Adopted pets are shiny **Happy Tails** cards. `?deck=adoptable` (includes adoption pending), `?deck=adopted`, `?view=binder` |
| `maze.html` | **Rescue Run**: play as an adoptable pet and race home through five neighborhoods, each with a short story, then a “meet me” screen with the real pet’s card. Find every treat, then reach the forever home. Animal control takes a life and sends you back to the start; the thief takes half the points you’ve earned that level and drops you somewhere else in the maze. A golden collar lets you chase both off. Bonus rounds after chapter 5 |
| `quiz.html` | **Paws & Facts**: the pet facts game show, hosted by an adoptable pet. 10 or 20 of 123 questions on cats, dogs, rescue and fostering, with streak bonuses, two “sniff out a wrong answer” helps per show, and a Fact Book that keeps every fact you’ve answered right on this device. Each answer has an explanation and a link to its source (ASPCA, Shelter Animals Count, AVMA, Cornell Feline Health Center, CDC, FDA, PBS NOVA) |
| `builder.html` | **Pixel Studio**: start from a detailed cat or dog at 64 or 128 pixels (`shared/starters/`), or from a photo (erase, then six ready-made looks), then recolor each part, dress the pet up and draw on it by mouse, touch or keyboard (`shared/studio.js`). “Fine-tune” keeps every slider: colors, brightness, contrast, color strength, color shift, outline, dither, and every color editable. Saves to a pet on this device or downloads a PNG |
| `foster.html` | **Virtual Foster Pet**: a see-through purple keychain virtual pet (or solid purple, in Settings) that fosters a real adoptable animal. Its 8 menu icons work by tap, by keyboard, or with the Select, OK and Back buttons like a classic pocket pet. Its needs (food, water, fun, rest, clean) change through the real day, it makes messes, it sleeps when you turn the lights out, and one real day is one foster month. Monthly heartworm and flea and tick prevention and a yearly check-up with core vaccines come due on a schedule, and the vet explains each one with a sourced fact. Seven games tie play to care and learning: Fact Time (sourced facts from every quiz topic, picked for what the pet needs most), Fetch or Wand Chase (a power meter, or pick the power yourself), Toy Search (say a toy’s name and help the pet find it, so it learns toy words), Tricks (repeat a routine of cues), Bath Time or Brushing (the right tool for each spot), Puzzle Feeder (find kibble with hot, warm and cold sniffs) and Agility (the right cue at each obstacle, with a dog course and a cat course). Each game ends with a sourced “Did you know?” fact. The pet lives at a bookmarkable link (`foster.html?pet=…`), with a moving link to take it to another device, a Relaxed pace and a Pet sitter pause. Once it has 8 hearts of trust, 2 foster months and current vet care you can hold adoption day, and if the real pet is adopted, that happens by itself. Either way it gets a page in the **Memory Book**. On arcade.voltarae.com, a player who is logged in to the arcade keeps every foster pet and Memory Book page in their arcade account too, so the same pet opens on any device (an adopted pet stays adopted everywhere). It can also go on a phone's **Home Screen** (Share, then Add to Home Screen): it opens full screen with its own purple pet icon, like an app. Log in once there to bring the pet over. `?speed=60` runs time 60 times faster for trying it out |
| `setup.html` | **Rescue Setup** (standalone only): name, logo, colors with a readability check, links and the animal list (import a CSV or JSON export, change statuses). Preview, then download the files |

Pick the rescue with `?rescue=` and its folder name, for example `index.html?rescue=sandy-and-the-crew`. The last rescue that loaded is remembered on that device. With no rescue, `sandy-and-the-crew` is used (`DEFAULT_RESCUE` in `shared/arcade.js`).

## Adding a rescue (standalone)

How a rescue gets in: on arcade.voltarae.com a rescue asks on the **Add your rescue** page (`/add-your-rescue/`,
see below). Volta reads the request in the WordPress dashboard under **Rescue requests**, and once it's approved the
rescue gets its own folder here, made with these steps. A rescue's animals don't update by themselves in the standalone
arcade: its `pets.json` or `pets.csv` is a copy. (On a rescue's own WordPress, the plugin reads its animals live.)

1. Open `pets/setup.html`, fill it in and press **Preview** to try the whole arcade (`?rescue=local`, kept only on that device).
2. Download `rescue.json`, `pets.json` and the logo.
3. Make a folder `pets/rescues/<id>/` with those files (copy `pets/rescues/_template/` to start by hand).
4. Open `pets/index.html?rescue=<id>`.

### rescue.json

```json
{
  "id": "my-rescue",
  "name": "My Rescue",
  "shortName": "My Rescue",
  "arcadeTitle": "My Rescue Arcade",
  "tagline": "Welcome line on the home page",
  "location": "City, ST",
  "logo": "logo.png",
  "logoAlt": "My Rescue logo",
  "colors": { "primary": "#1d5f7a", "accent": "#f2b134", "background": "#1a1630", "surface": "#fff8ec", "text": "#1b1b1b" },
  "links": { "website": "", "adopt": "", "apply": "", "foster": "", "donate": "", "happyTails": "", "petfinder": "", "wagtopia": "", "email": "", "phone": "" },
  "species": ["cat", "dog"],
  "pets": { "source": "json", "url": "pets.json" },
  "credit": true
}
```

- With no `logo`, the header shows the rescue’s initials in a pixel badge.
- Colors are checked for contrast as pages load: text on each color becomes black or white, and text that’s too faint is darkened, so a brand color can never make a page hard to read.
- `pets` can point at a CSV instead: `{ "source": "csv", "url": "pets.csv" }`, or at any web address that allows it.
- `"credit": false` hides “Arcade by Volta Rae” in the footer.

### The animal list

`pets.json` is a list of animals; a CSV works the same way with one animal per row. Column names are flexible, so exports from Wagtopia, Petstablished, Petfinder or a Google Sheet work if their columns are close to these:

| Field | Also accepts | Notes |
|---|---|---|
| `name` | Animal Name, Pet Name | required |
| `species` | Type, Animal Type | cat, dog or other |
| `status` | Adoption Status, Availability | Adopted / Adoption pending / anything else counts as adoptable |
| `breed`, `sex`, `age`, `size` | Gender, Age Group, Size Group | |
| `tagline` | Personality, Summary | one line |
| `story` | Description, Bio | |
| `photo` | Photo URL, Image, Primary Photo | web address or a file in the folder |
| `profileUrl` | Profile URL, Link | the animal’s page on the rescue’s site |
| `bondedWith` | Bonded With | |
| `coat` | Coat Color, Color | a hex color for the maze sprite, like `#a86b3c` |
| `sprite` | Pixel Portrait | a pixel portrait PNG from the builder, for everyone to see |

## Accessibility

- Every game works with a keyboard alone, with a screen reader, and by touch. Nothing needs a mouse or a quick hand: Rescue Run has a turn-by-turn mode where nothing moves until you move, a speed setting, a “look around” key (L) that describes where everything is, and spoken warnings when animal control or the thief is close.
- Settings (⚙ in the header) are saved on the device and work in every game: reduce motion, high contrast, easy-read headings, bigger text, sound, speed, turn-by-turn, move descriptions and letters on maze characters (Y, A, T).
- Reduced motion turns on by itself when the device asks for it, and so does high contrast.
- Right and wrong answers are shown with words and symbols as well as color. Every sound also shows on screen or is announced.
- Photos have descriptions; pixel portraits get one written from their colors that can be edited.
- Pages never block zooming, and text is built without `innerHTML`, so names from an animal list can’t break a page.

## Files

```
arcade/                 arcade.voltarae.com (everything here but tests/ folders is uploaded)
  index.html            Volta's Arcade, the front page: a cabinet for every game
  hub/                  its sprites, games list, script and look (see hub/README.md)
  fonts/                the title, heading and cabinet fonts, each with its SIL Open Font License
  shared/player.js      arcade accounts in every game: the account bar, saved scores, the high-score boards
  rescues.html  maze.html  quiz.html  builder.html  setup.html
                        forward old links to the same page in pets/
  pets/                 the Rescue Arcade (the Pet Game), at arcade.voltarae.com/pets/
    index.html  rescues.html  maze.html  quiz.html  builder.html  foster.html  setup.html
    shared/arcade.js    rescue loading, branding, settings, sounds, scores, saved portraits
    shared/arcade.css   the 16-bit look
    shared/pixel.js     photo → pixel art
    shared/sprites.js   pixel drawings: cat, dog, animal control, thief, home, treat, toy, collar
    shared/maze-core.js maze making and how the chasers move
    shared/facts.js     quiz questions and their sources
    shared/street.js    the lobby street and the game scenes
    shared/vpet-core.js Virtual Foster Pet rules (needs, vet schedule, games, Memory Book)
    shared/vpet.js      the Virtual Foster Pet page
    shared/icons.js     Font Awesome Free icons as inline SVG (made by tools/make_icons.js)
    fonts/              its own copy of Press Start 2P
    rescues/<id>/       one folder per rescue
    tests/              node --test arcade/pets/tests/*.test.js
tests/hub/              node --test tests/hub/*.test.js (Volta's Arcade)
tests/accounts/         tests/accounts/run.sh (a throwaway WordPress on SQLite, for the arcade accounts)
wp/mu-plugins/          the arcade accounts, uploaded to wp-content/mu-plugins/ on arcade.voltarae.com
  arcade-accounts.php   loads the rest (a must-use plugin: on as soon as it's there, nothing to switch on)
  arcade-accounts/      core.php (the Arcade Player role, Settings → Arcade, sign-up and the account API),
                        pages.php (log in, sign up, account, privacy), scores.php (saved scores and boards),
                        admin.php (Users → Arcade users), requests.php (Add your rescue, Rescue requests),
                        shared-pets.php (pixel pets visitors share, approved by Volta first)
wordpress-plugin/rescue-arcade/
  rescue-arcade.php     the plugin
  includes/             settings, the settings page, animals, the two read-only addresses, the shortcode,
                        the printable flyers
  assets/               the settings page's script, the frame that grows to fit the arcade, and the flyers' styles and scripts
tools/build_plugin.py   builds dist/rescue-arcade.zip (the plugin plus the pages in arcade/pets/, as app/)
tools/deploy.py         the DreamHost upload
.github/workflows/      Deploy to DreamHost; Build the WordPress plugin; Volta's Arcade checks; Arcade accounts checks
index.html              sends visitors to arcade/ (for GitHub Pages)
LICENSE  NOTICE.md      GNU AGPL v3 or later, and what it doesn't cover
```

Settings and saved portraits stay in the browser on each device. Scores do too, and on arcade.voltarae.com a player
with a free arcade account also gets their scores saved to their account and their best ones on the arcade
high-score boards.

## The plant games (arcade/plants/)

`plants/index.html` is the FlannelBush Native Plant Arcade (Study Flip, the quizzes, Sci-Name Match, What Blooms Next and the
pollinator games), and `plants/pollinator-maze/` is Pollinator Maze, copied from the flannelbush-arcade repo. The hub's
plant cabinets open them here (`plants/#play=<game>`). arcade.flannelbushgardens.com keeps its own copy, which can change
on its own.

What's different here: each game's end screen also saves to the player's arcade account and shows the arcade-wide board
(by plant deck), beside the game's own on-device board. The hooks are the short "VOLTA'S ARCADE" scripts at the end of each
page, plus one line in `fbqShowScore`. The pages have no Google Analytics, and their images are local.

The plants page wears the same stitched Volta's Gardens look as arcade.flannelbushgardens.com (flannel game cards,
sewn patch icons in `plants/icons/`, square card-box decks). To bring a later flannelbush-arcade change here, start
from its `index.html` and add back what's different here: this site's title, `og:url` and `canonical`; the
`fbqOnScore` line in `fbqShowScore`; the "VOLTA'S ARCADE" block in place of the Google tag; one flannel header with
the logo, the "Native Plant Arcade" title and a Menu (Arcade home, Buy plants, Buy decks, Share arcade, Share score,
and the `data-arcade-player="compact"` Log in / Sign up), with Quit beside it only during a game, in place of the
arcade's own title box; and the footer line about saving scores with a free login (players under 13 save in their
browser). Buy decks opens the flannelbushgardens.com shop until there's a decks page.

## Raeomatic on the arcade (arcade/starmatic/)

Raeomatic, the learning game with Starla, is played at arcade.voltarae.com/starmatic/, and players keep their skies in their arcade accounts.

- **The game isn't kept here.** It's built and tested in its own repo, voltarae/starmatic. Each upload to the arcade copies Raeomatic's latest main into `arcade/starmatic/` with `tools/build_starmatic.py` (that folder is in `.gitignore`). To bring a Raeomatic change to the arcade without merging anything here: Actions → "Deploy to DreamHost" → Run workflow, with "Preview only" unticked.
- **What the arcade's copy adds:** a few lines at the top of the page that save skies to this site (the game's own default is this site too, since December 2026), links under the game's introduction and in its footer (back to Volta's Arcade, Support Raeomatic, Hire Volta), the account wording, and a link to this copy's code for the AGPL. Nothing else in the game changes.
- **Accounts:** `wp/mu-plugins/arcade-accounts/starmatic.php`. Raeomatic accounts live here only (voltarae.com's old account pages forward here). Every arcade account (and administrators) can keep up to 12 skies on the Free plan, with the last 15 versions of each. They're saved in `~/arcade-starmatic-saves` on the server, beside the web folder, never inside it. Connecting the game goes through `/starmatic-link/starmatic/connect/`, which hands on to the arcade's log-in and a "Connect Raeomatic?" page; the game then gets a device pass. The account page lists the skies and the connected devices, and can sign a device out. Deleting an arcade account deletes its skies, and "Download my data" includes them.
- **Who may connect:** the arcade's own copy, the game at raeomatic.com (and www.raeomatic.com), its GitHub Pages copy (voltarae.github.io/raeomatic/, and the old address voltarae.github.io/starmatic/), and any address listed under Settings → Arcade accounts → "Raeomatic copies that can save here".
- **Plans:** `wp/mu-plugins/arcade-accounts/plans.php`. Every account is marked with a plan (`arc_plan` user meta, Free for everyone now). `arc_plans()` lists them, with a Plus plan ready but switched off; a plan sets how many skies an account keeps. A paid plan later only has to call `arc_set_plan()` from the payment step. You can set an account's plan by hand on its profile page.
- **Donations** go through Raeomatic's own "Support Raeomatic" page on voltarae.com. No payment code is on the arcade.

## Arcade accounts (arcade.voltarae.com)

arcade.voltarae.com runs WordPress beside the games:

- **Arcade users** have the role **Arcade Player**. They sign up on the arcade's own page (`/join/`): a player name,
  an email, Cloudflare's person check, then a 6-digit code sent by email and a password. They log in at `/login/`
  and manage everything at `/account/`: their name, staying on the boards or not, email, password, a download of their
  data, and deleting their account. They never see the WordPress dashboard.
- **Users → Arcade users** lists every player with WordPress's own tools (edit, send a password reset, delete), plus
  taking a player off the boards and clearing their scores. **Settings → Arcade** turns sign-ups and the boards on or
  off and holds the Cloudflare Turnstile keys.
- **Saved scores:** a game sends its final score (`POST /index.php?rest_route=/arcade/v1/scores`) and shows the board
  (`GET …/scores&game=…&board=…`). Only games listed in `arc_games()` (`wp/mu-plugins/arcade-accounts/scores.php`)
  keep scores, each with a highest possible score. Scores come from the player's own browser, so the boards are for
  fun, not prizes.
- The pages also work without pretty permalinks, at `/index.php?arcade=login` and so on. If the server ever hands
  `/` to WordPress, WordPress shows the arcade's own `index.html`, so the front page is always Volta's Arcade.
- Where there's no WordPress (GitHub Pages, a copy on your own computer, the Rescue Arcade plugin on a rescue's own
  site) `shared/player.js` does nothing, and the games keep their on-device scores.

### Add your rescue

- `/add-your-rescue/` (or `/index.php?arcade=rescue`) is a form where a rescue asks to be in the Pet Game: its name,
  website, city, animals, the contact person's name and email, where its adoptable animals are listed now
  (its own site, Wagtopia, Petfinder, Adopt-a-Pet, Petstablished, Shelterluv, RescueGroups.org, a spreadsheet),
  a link to its logo, its colors in words or codes, adopt and donate links, a note, and permission to show its name,
  logo and animal photos. It works without JavaScript, lists any problems at the top linked to their fields, and keeps
  what was typed.
- Robots are turned away by a hidden box, a signed time stamp (sent less than 3 seconds after the page opened is
  refused), the Turnstile check from Settings → Arcade when its keys are set, and a limit of 5 requests an hour from
  one address and 40 a day in all.
- A request is kept privately (never on the site, in search or in the REST API) and emailed to the site's admin
  address (Settings → General), with Reply-To set to the rescue's contact. The rescue gets no email from the form.
- **Rescue requests** in the dashboard lists them, newest first, with New, Approved and Declined. Each one has its
  details, Approve, Decline, notes, Delete, and a `rescue.json` draft. Approving only marks it: nothing goes live
  until the rescue's folder is added to `arcade/pets/rescues/`. A checkbox there pauses new requests.
- The Pet Game's footer links to the page on arcade.voltarae.com only.

### Shared pets

- With **Rescue Arcade → Sharing** on, Pixel Studio offers **Share to Volta's Arcade** after a pet is saved. It sends the
  picture and the name of the look it started from (`POST /index.php?rest_route=/arcade/v1/shared-pets`), and nothing else:
  no pet or visitor name, and none of the words typed in Pixel Studio.
- Nothing shows until Volta approves it under **Shared pets** in the arcade's dashboard, where pets can also be taken down,
  deleted or paused. An email says when pets are waiting, once a day at most.
- Approved pets are at `/shared-pets/` (or `/index.php?arcade=shared-pets`), and the newest are on the arcade's front page.
- Only sites listed in `asp_sites()` (`wp/mu-plugins/arcade-accounts/shared-pets.php`) can send pets. For now that's
  The Purrground. Pictures must be square PNGs in a Pixel Studio size, and each is drawn again from its pixels on arrival.

## Hosting

It lives at **arcade.voltarae.com** on DreamHost and stays in step with GitHub through the **Deploy to DreamHost** workflow (`.github/workflows/deploy.yml`, which runs `tools/deploy.py`), the same way voltarae.com and the 247 Sets sites sync:

- Every merge to `main` that changes the site runs the tests, then uploads only the files that changed.
- Every pull request that changes the site gets a preview of what a merge would upload.
- By hand: **Actions → Deploy to DreamHost → Run workflow** (keep “Preview only” ticked to look first).
- The server’s copy of a file is saved to `~/site-backups/arcade.voltarae.com-<date>/` before it’s replaced. Nothing on the server is deleted, and test folders stay in GitHub.
- `wp/mu-plugins/` goes to `wp-content/mu-plugins/`, only once WordPress is installed in the site's folder.

It uses repository secrets (Settings → Secrets and variables → Actions): **DH_PASSWORD**, the DreamHost SFTP password for the user that owns arcade.voltarae.com, and **DH_USER**, that user's name (without it, `dh_x4iudw`, the voltarae.com user, is used). The folder is `~/arcade.voltarae.com` unless a **DH_PATH** variable says otherwise. Until the password is there, the workflow skips the upload with a note. A copy of this repository has none of these secrets, so its workflow skips the upload too.

## Updating quiz facts

Shelter Animals Count publishes new national numbers every year. When it does, update the rescue questions in `arcade/pets/shared/facts.js` and the `CHECKED` date. The tests make sure every question has four different choices, a valid answer, an explanation and a source link.

## License

Copyright © 2026 Volta Rae.

Rescue Arcade is free and open source under the **GNU Affero General Public License, version 3 or later** ([LICENSE](LICENSE)), the same license as Raeomatic. Any rescue may use it, study it, change it and share it. If you share a changed version, or run one for other people (on a website included), you must give them its full source code under the same license, so nobody can turn it into a closed, paid copy.

Each rescue's name, logo, photos and animal stories belong to that rescue and are not part of the license, and a changed version shouldn't be presented as Volta Rae's ([NOTICE.md](NOTICE.md)). The fonts in `arcade/fonts/` keep their own license, the SIL Open Font License 1.1 (see NOTICE.md).
