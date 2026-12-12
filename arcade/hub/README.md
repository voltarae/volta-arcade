# Volta's Arcade

The front door to all of Volta Rae's games: each game stands in its own 16-bit arcade cabinet under a big night sky, with a little mountain town along the bottom where neighbors walk their dogs and cats past native plants.

It is the front page of **arcade.voltarae.com**. The Pet Game (the Rescue Arcade) is at **arcade.voltarae.com/pets/**. Old Pet Game addresses still work: `?rescue=` links on the front page, and `maze.html`, `quiz.html` and the other old pages, forward to `pets/`, and `hub/` forwards to the front page.

| File | What it holds |
|---|---|
| `../index.html` | The page itself, at the top of `arcade/`: header, the arcade floor, the town footer |
| `games.js` | **The games on the floor.** Add a game here: title, words, link, sprite and colors. Also the rescues in the Pet Game's picker |
| `sprites.js` | Pixel art drawn from letter grids: the cabinet screens, people, pets and native plants |
| `hub.js` | Builds the cabinets, the sky (stars, clouds, lightning) and the town, and the Animation button |
| `hub.css` | The look. Each cabinet takes its colors from `games.js` |

The pixel font is in `arcade/fonts/` (Press Start 2P, SIL Open Font License). The Pet Game keeps its own copy in `pets/fonts/`, so it still works on its own and in the WordPress plugin.

## The cabinets

Each cabinet is an upright arcade machine seen from the front, drawn in plain CSS (`hub.css`): a marquee across the top whose art lights up when the cabinet is hovered or focused, a light bezel around the screen (title, pixel character, tag and "Press start"), a control deck tilted toward the player with a joystick and three buttons that light up, the front panel with the words and the **Play** button, and a kick plate with a coin door. Only the marquee title, the words, the rescue picker and Play are read out by screen readers; the rest is art.

The look was inspired by Steve G's "Arcade Cabinet Pure CSS" on CodePen. No code was copied from it: it shows no license, and this version is written from scratch.

## Adding a game

Add an entry to `GAMES` in `games.js`. The tests check that every cabinet's words are readable on its colors (4.5:1), that every sprite is a clean grid and that every link is `https://` or on this site. Run them with `node --test tests/hub/*.test.js` from the top of the repository.

To add a rescue to the Pet Game's picker, add it to `RESCUES` in `games.js` with the same id as its folder in `arcade/pets/rescues/`.

After changing `hub.js`, `hub.css`, `games.js` or `sprites.js`, raise the `?v=` number on its link in `arcade/index.html` so browsers load the new file.

## Accessibility

- Every cabinet is a list item with a heading, its words and one **Play** link that names the game for screen readers. The cabinet art is hidden from screen readers; the town has a short description.
- Keyboard: Tab moves between games, and the arrow keys move between Play buttons like a joystick (Home and End jump to the first and last). A skip link goes straight to the games. Focus is a thick yellow ring.
- Motion: the **Animation** button turns all movement on or off and is remembered on the device. If the device asks for reduced motion, the arcade starts still (the stars stop twinkling, the clouds and walkers stand still, and one lightning bolt is held in place). Lightning is a small bolt that flickers twice, never a full-screen flash.
- Text and buttons meet WCAG AA contrast; buttons are at least 44px tall.
