# Rescue Arcade

A 16-bit arcade for animal rescues, built from the same ideas as the Flannel Bush Gardens arcade. One set of pages serves any number of rescues: each rescue has its own folder with its name, logo, colors, links and animals.

The first rescue is **Sandy & the Crew Animal Rescue** (Pomona, CA).

## The games

| Page | What it is |
|---|---|
| `index.html` | Arcade home: game tiles and the animals looking for a home |
| `rescues.html` | **Rescues** flash cards from the rescue’s animal list, plus a “Who’s who?” guessing game. `?deck=adoptable` (includes adoption pending) or `?deck=adopted` for **Happy Tails** |
| `maze.html` | **Rescue Run**: play as an adoptable pet, find every treat, then reach the forever home. Animal control takes a life and sends you back to the start; the thief takes half the points you’ve earned that level and drops you somewhere else in the maze. A golden collar lets you chase both off |
| `quiz.html` | **Paws & Facts Quiz**: 38 questions on cats, dogs and rescue, each with an explanation and a link to its source (ASPCA, Shelter Animals Count, AVMA, Cornell Feline Health Center, FDA, PBS NOVA) |
| `builder.html` | **Pet Pixel Builder**: turn a pet’s photo into a 16-bit portrait. Framing, automatic and brush background erase, size, number of colors, color sets, brightness, contrast, color strength, color shift, outline, dither, and every color editable. Saves to a pet on this device or downloads a PNG |
| `setup.html` | **Rescue Setup**: name, logo, colors with a readability check, links and the animal list (import a CSV or JSON export, change statuses). Preview, then download the files |

Pick the rescue with `?rescue=` and its folder name, for example `index.html?rescue=sandy-and-the-crew`. The last rescue that loaded is remembered on that device. With no rescue, `sandy-and-the-crew` is used (`DEFAULT_RESCUE` in `shared/arcade.js`).

## Adding a rescue

1. Open `setup.html`, fill it in and press **Preview** to try the whole arcade (`?rescue=local`, kept only on that device).
2. Download `rescue.json`, `pets.json` and the logo.
3. Make a folder `rescues/<id>/` with those files (copy `rescues/_template/` to start by hand).
4. Open `index.html?rescue=<id>`.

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
arcade.voltarae.com/      the website (everything here but tests/ is uploaded)
  index.html  rescues.html  maze.html  quiz.html  builder.html  setup.html
  shared/arcade.js    rescue loading, branding, settings, sounds, scores, saved portraits
  shared/arcade.css   the 16-bit look
  shared/pixel.js     photo → pixel art
  shared/sprites.js   pixel drawings: cat, dog, animal control, thief, home, treat, toy, collar
  shared/maze-core.js maze making and how the chasers move
  shared/facts.js     quiz questions and their sources
  fonts/              Press Start 2P (SIL Open Font License)
  rescues/<id>/       one folder per rescue
  tests/              node --test arcade.voltarae.com/tests/*.test.js
tools/deploy.py       the DreamHost upload
.github/workflows/    Deploy to DreamHost: tests, preview, upload
```

Everything is plain files with no build step. Scores, settings and saved portraits stay in the browser on each device.

## Hosting

It lives at **arcade.voltarae.com** on DreamHost and stays in step with GitHub through the **Deploy to DreamHost** workflow (`.github/workflows/deploy.yml`, which runs `tools/deploy.py`), the same way voltarae.com and the 247 Sets sites sync:

- Every merge to `main` that changes the site runs the tests, then uploads only the files that changed.
- Every pull request that changes the site gets a preview of what a merge would upload.
- By hand: **Actions → Deploy to DreamHost → Run workflow** (keep “Preview only” ticked to look first).
- The server’s copy of a file is saved to `~/site-backups/arcade.voltarae.com-<date>/` before it’s replaced. Nothing on the server is deleted, and `tests/` stays in GitHub.

It needs one repository secret, **DH_PASSWORD**: the DreamHost SFTP password for the user that owns arcade.voltarae.com (Settings → Secrets and variables → Actions). The defaults are user `dh_x4iudw` (the voltarae.com user) and folder `~/arcade.voltarae.com`. If the subdomain belongs to another DreamHost user, add that user name as **DH_USER** too. Until the secret is there, the workflow skips the upload with a note. The pages have to be opened from a web address, not straight from a folder.

## Updating quiz facts

Shelter Animals Count publishes new national numbers every year. When it does, update the rescue questions in `shared/facts.js` and the `CHECKED` date. The tests make sure every question has four different choices, a valid answer, an explanation and a source link.
