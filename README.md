# Bases Video Cards

a bases view that shows your notes and video files as cards with looping cover videos. like the built-in cards view, except the covers move. it looks like i am watching a security feed. this amuses the monkey.

building this was agonizing though so don’t read my notes of despair.

## what it does

- adds a new layout called **Video cards** to obsidian bases
- plays videos as card covers: muted, looping, no controls, just repeating playback.
- works with raw video files sitting in your vault (mp4, webm, mov, m4v, ogv) **and** with notes that link a video in their properties
- images work too, so a folder of gifs or pictures shows up the same way
- only plays what's on screen, so your computer doesn't melt over 20 bajillion videos
- uses obsidian's own card classes, so your theme and css snippets style it like regular cards. it does not touch your custom css.
## install
### from community plugins

once it's approved (pray for me): settings → community plugins → browse → search **Bases Video Cards** → install → enable.

### with BRAT (works right now)

1. install the **BRAT** plugin from community plugins
2. open BRAT settings → **Add beta plugin**
3. paste this repo's address: `satisfiedpeach617/bases-video-cards`
4. enable **Bases Video Cards** in settings → community plugins

### by hand

1. download `main.js`, `manifest.json` and `styles.css` from the latest release
2. make a folder: `your-vault/.obsidian/plugins/bases-video-cards/`
3. put the three files in it
4. reload obsidian, then enable **Bases Video Cards** in settings → community plugins

needs obsidian 1.10.0 or newer, with the bases core plugin turned on. works on desktop and mobile. (??? if mobile gives you issues let me know!)

## how to use it

### way 1: just videos

for when you have a folder of clips and want to look at them all at once like a little we are playing FNAF:

1. make a new base/baseview
2. add a filter: **file extension** → **is** → `mp4` (or `file.ext == "mp4"`)
3. click the layout name in the top left (where it says Table or Cards) and pick **Video cards**
4. done. each video plays itself. yippie.

click a card to open the video.

### way 2: notes with a video cover

for when the video belongs to a note, like a cover for a project, a character, a mood.

1. in your note, add a property that links the video:
```yaml
 cover_video: "[[clip.mp4]]"
```
    
    plain paths and web links to video files work too.
    
2. in your base, pick the **Video cards** layout
3. in the view settings, set **Video property** to `cover_video`

click a card to open the note.

you can mix both ways in the same base. FORTUNATELY it didn’t fight back too hard on this.

## view settings

|setting|what it does|
|---|---|
|**Video property**|which property holds the video link (way 2 only)|
|**Poster image property**|an image to show while the video loads, or instead of it|
|**Play**|**When on screen** plays whatever you can see. **On hover** only plays when your mouse is on the card|
|**Cover fit**|**Cover** fills the card and crops. **Contain** shows the whole video with bars|
|**Card size**|how wide the cards are|
|**Cover aspect ratio**|how tall the cover is compared to its width. about 0.55 is 16:9 widescreen|
|**Show property labels**|show or hide the little property names on cards|

whatever properties you turn on in the **Properties** menu show up under the cover, same as normal cards.

## things to know

- videos are always muted. browsers refuse to autoplay sound and honestly so would i
- if your device has **reduce motion** turned on, videos stay paused. this is to prevent device explosion. recommend
- big videos are heavy. dozens of 4k files in one view will make things freak out probably. short clips are best, *though*, i myself have a few 2min - 5min videos looping with no issues ***thus far***.
- the built-in cards view lays cards out with absolute positioning, fixed heights and `contain: strict`. this plugin switches those layout rules off **only inside its own view**, which is why `styles.css` is full of `!important`. your normal cards views are untouched
- obsidian refreshes bases constantly. the plugin keeps the same video players across refreshes so playback doesn't restart every few seconds. that bug took years off my life. i couldn’t figure out what the heck was happening. T-T

## if something broke

open an issue on this repo with your obsidian version, what you did, and what happened. a screenshot of the developer console (ctrl+shift+i, or cmd+option+i on mac) helps a lot. i will cry, and then i will fix it.

## license

MIT