=== Rescue Arcade ===
Contributors: voltarae
Tags: animal rescue, adoption, games, accessibility, pets
Requires at least: 6.0
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.4.6
License: AGPL-3.0-or-later
License URI: https://www.gnu.org/licenses/agpl-3.0.html

A 16-bit, fully accessible arcade for animal rescues, in the rescue's own name, logo and colors.

== Description ==

Rescue Arcade puts a small arcade on an animal rescue's website:

* **Rescues** flash cards of the animals waiting for a home, and **Happy Tails** cards of the ones that found one, plus a "Who's who?" guessing game.
* **Rescue Run**, a maze game: play as an adoptable pet, find the treats and reach the forever home while avoiding animal control and a thief.
* **Paws & Facts Quiz**: cat, dog and rescue questions, each with a link to a reputable source.
* **Pixel Studio**: make a pixel portrait of a pet from a detailed starter or a photo, then recolor it, dress it up and draw on it.
* **Flyers**: a one-page flyer to print for each animal, with its photo, details, your contact details and a QR code to its page.

Every game works with a keyboard alone, with a screen reader and by touch, with settings for reduced motion, high contrast, bigger text, turn-by-turn play and more. Colors are checked as the arcade loads, so a brand color can never make text hard to read.

The animals come from the site's own animal posts (any public post type, like "Dogs", with the custom fields you choose for status, sex, age and so on) or from a pasted CSV or JSON list. Only published posts are shown. Nothing is sent to any other site, unless you turn on sharing in the settings: then a visitor can choose to send a pixel pet they made to Volta's Arcade (arcade.voltarae.com). Only the picture and the look it started from are sent, and Volta checks it before it shows.

Source code: https://github.com/voltarae/volta-arcade

== Installation ==

1. Plugins → Add New Plugin → Upload Plugin, choose rescue-arcade.zip, Install Now, Activate.
2. Open **Rescue Arcade** in the dashboard menu: name, logo, colors, links and where the animals come from.
3. Add a Shortcode block to any page with `[rescue_arcade]`, or one game: `game="cards"`, `"happy-tails"`, `"maze"`, `"quiz"` or `"builder"`.

== Frequently Asked Questions ==

= Where are the animals read from? =

Two read-only addresses on your own site, /wp-json/rescue-arcade/v1/rescue and /wp-json/rescue-arcade/v1/pets, which hold only what you already show the public.

= Can I use it without WordPress? =

Yes. The same arcade runs as plain files on any web host. See the README on GitHub.

== Changelog ==

= 1.4.6 =
* 13 new dogs in Pixel Studio: Belgian Malinois, Dutch shepherd, husky, Shiba Inu, Rottweiler, corgi, Australian shepherd, golden retriever, French bulldog, Boston terrier, pug, dachshund and a scruffy terrier.
* The 10 cats are redrawn with slimmer shoulders and softer outlines.

= 1.4.5 =
* The dogs in Pixel Studio have natural mouths and softer outlines, and the Chihuahua has a new, cuter face.

= 1.4.4 =
* All 13 dogs in Pixel Studio redrawn to look more real: new German shepherd, Chihuahua, Lab and beagle faces, dog-shaped chests, and collars that reach the edge of the neck.

= 1.4.0 =
* New art for the Chihuahua and the poodle in Pixel Studio, drawn to look like their breeds.
* Paw points: a site with its own prize page can let visitors win points by playing. They stay on the visitor's device and can't be bought. Off unless the site adds links.prizes with the new vra_rescue_config filter.

= 1.3.0 =
* Pixel Studio starts from 23 detailed cats and dogs at 64 or 128 pixels, or from a photo. Change the color of each part, dress the pet up, and draw on it by mouse, touch or keyboard.
* Visitors can make a portrait of their own pet, name it, and play as that pet in Rescue Run, Virtual Foster Pet and Paws & Facts. Their pets are kept on their own device and never listed with the rescue's animals.
* Visitors can share the pets they make in Pixel Studio to Volta's Arcade, if you turn on Sharing in the settings.
* Flyers are on white paper with a line-art header, so they use far less ink. They also show more: a table of details, more of the animal's photos, the website and the adoption fee when you have entered them.
* Virtual Foster Pet is the second game on the street.

= 1.2.0 =
* Games fill the window while you play. The page behind can't scroll, zoom or highlight by accident. The Exit button, the Escape key and the phone's Back button all lead out.
* The arrow buttons in Rescue Run answer the moment they are touched.
* New, detailed cats and dogs in every game, and each pet's own portrait on the quiz stage, the street and the maze.
* Games opened in their own tab use the site's icon.

= 1.1.0 =
* A printable flyer for each animal, under Rescue Arcade > Flyers and beside each animal post. The phone, email, address and hours on it are in the settings.

= 1.0.0 =
* First release.

== License ==

Copyright (C) 2026 Volta Rae. GNU Affero General Public License, version 3 or later. Each rescue's name, logo, photos and animal stories belong to that rescue. The Press Start 2P font keeps the SIL Open Font License 1.1. See LICENSE and NOTICE.md.
