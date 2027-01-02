# ⚔️ Orange Stickman vs. Zombies: The Second Coming

[![Play on GitHub Pages](https://img.shields.io/badge/Play_Online-GitHub_Pages-brightgreen?style=for-the-badge&logo=github)](https://hshakeri.github.io/stick-v-zombies/)

Play the same campaign in 2D or 3D. Chain combos, sketch platforms and call in the stick squad as you chase a missing frame through the desktop.

Someone stole the last frame of a drawing. Now the dead keep getting up. Recover the pieces of `RESTORE.KEY`, follow a five-note tune through the worlds behind the screen, and get your pencil back from H4C3R.

Defeat H4C3R and everybody meets in the hall at the end, for the photo that has been missing since stage 1. Every boss you have beaten stands there as a statue. Enter the Results door when you are ready to finish the run.

> **Unofficial fan project:** This game is a non-commercial tribute made for fun and learning. It is not affiliated with or endorsed by Alan Becker, Mojang, or Microsoft. All referenced characters and properties belong to their respective owners.

---

## 🎮 Play Online

Play directly in your browser without installing anything:
👉 **[https://hshakeri.github.io/stick-v-zombies/](https://hshakeri.github.io/stick-v-zombies/)**

Or run locally via any HTTP server:
```bash
python3 -m http.server 8088
# Open http://localhost:8088 in your browser
```

---

## ⌨️ Keyboard, touch and controller

Choose **Play campaign** or **Continue** on the title screen. Select the fighter’s name to change characters. **More modes** holds the stage picker, Creative, Boss Rush, Endless, local multiplayer and the secret bosses you have found. Switch between the 2D and 3D editions at the bottom.

During a fight, pause and open **Stage options** to jump to another stage, toggle Creative or restart the campaign. **Settings** is available from the title and pause menus. Choose Sound for the music, effects and voice levels, Display for the camera and effects, Controls to remap keys, or Device for vibration and diagnostics.

**Difficulty** has its own button in the pause menu. Story sends one attacker at a time and halves their damage, Normal sends two, and Hard sends three with quicker warnings and harder hits. Change it any time: stars, story and endings are the same on every setting. After three losses on a stage, the defeat screen offers Story once.

Use Tab to move through a menu and Enter or Space to choose. In a 3D fight, Tab changes the camera. With a standard controller, use the D-pad to navigate, the bottom face button to confirm and the right face button to go back. Start pauses or resumes. In combat, the bottom button jumps, the left button strikes, the top button swings the weapon and the right button rolls.

In 3D, W and S move between depth lanes. Use Space to jump and K to swing the pencil. A short blue arrow at your feet after a close miss shows which way to move to line up the next hit.

### The first lesson

On the first visit to stage 1 nobody comes in until you have moved. Walk, jump, hit and roll tick off in any order, the card names what is on the device in your hands, and the button it means lights up. You cannot be knocked out while you learn, and you can skip it. It is in [first_lesson.js](3d/js/first_lesson.js).

### On phones and tablets

The left thumb has a stick, which starts wherever the thumb lands. The right thumb has the buttons, which grow with the screen. A near miss counts for the nearest button, and a thumb can glide from one button to the next. In 2D push the stick up and hit for an uppercut, or pull it down to duck; in 3D up and down walk into the room and back. **Settings > Controls** has arrows in place of the stick, three button sizes, see-through buttons and a left-handed layout.

Both ways of holding the device work. Upright and on tablets the floor stands above your thumbs, so nobody hides behind them.

- **Full screen:** on Android there is a button on the title screen. On an iPhone or iPad the same button shows how to add the game to the Home Screen, where it has the whole screen to itself.
- **Without a connection:** after the first visit the whole game, both editions and the voices included, stays on the device. A new release still arrives on the next visit with a connection.
- **Sound:** it goes quiet in the background and comes back after a call. On an iPhone the mute switch quietens the game too.
- **Two players:** player 1 has the glass, player 2 a keyboard or a controller.

It needs iOS 15.4, or a Chrome from 2022 or later. If a device cannot draw in 3D, the 3D page offers the 2D edition with the same progress, and if a phone takes the 3D picture away, the fight stops until it is back.

The controls are in [touch_controls.js](3d/js/touch_controls.js) and [touch.css](css/touch.css), the layouts in [phone.css](css/phone.css), full screen, sound and the rest in [device_habits.js](3d/js/device_habits.js), and the copy on the device in [sw.js](sw.js). While developing on `localhost` nothing is kept; add `?offline=1` to the address to try it.

### Movement
| Action | Key / Input | Notes |
| :--- | :--- | :--- |
| **Move Left / Right** | `←` / `→` or `A` / `D` | Instant direction turning & sprint momentum |
| **Jump / Double Jump / Wall Jump** | `↑` or `Space` | Double jump in air, wall kick off arena sides |
| **Drop Down** | `↓` + `Space` | Drop through the platform you stand on (2D). `↓` alone ducks and keeps you there |
| **Dodge Roll** | `Shift` or `L` | Full invulnerability frames (i-frames) with ghost trails; short cooldown, so time it |

### Combat & Skills (Left Side of Keyboard)
| Action | Key / Input | Notes |
| :--- | :--- | :--- |
| **Martial Arts Combo / Air Chase** | `Q`, `J`, or left click | 5-hit chain with an uppercut launcher and airborne follow-up |
| **Giant Pencil Slash** | `W`, `K`, or right click | Sweeping pencil slash; `↓` + `W` spends 20% Awakening meter on an arena-piercing EX javelin |
| **Rising Dragon** | `↑` + `Q` | Launches nearby enemies into an aerial combo |
| **Dive Kick / Ground Slam** | In mid-air: `↓` + `Q` / `W` | Plummets down and explodes into a shockwave on landing |
| **Grab & Throw** | `F`, `G`, or `Q` + `W` | Execute finisher (5s cooldown): rips a weakened, stunned, frozen, or launched zombie into a projectile; healthy targets take a heavy hit instead |
| **Vector Hook** | `H`, touch **Hook**, or gamepad LT | Pulls nearby walkers and spitters into melee range; a brute or boss in the hook lane pulls Orange instead |
| **Sketch Block / Anvil Drop** | `E`; `↓` + `E` or airborne `E` | Places a ground block, or drops an upgraded anvil from above |
| **Draw** (stages 3, 7, 18 and 34) | Hold `E` + a direction, slide a thumb off touch **Draw**, or gamepad RB + stick | A line to walk on, a wall, a page around enemies, or a spring; see [Drawing](#drawing) |
| **Roll Follow-up** | `Shift` / `L`, then `Q` or `W` | Converts a dodge into a low slide sweep |
| **⚡ AWAKENING GOD MODE** | `R` (when meter is 100%) | Enter Awakening, then hold `W` or `Q` for the beam |
| **Summon Stick Allies** | `1`, `2`, `3`, `4` | Red (Meteor), Blue (Heal/Freeze), Yellow (Turret), Green (Stun). Friends join as the story reaches them; see below |
| **Summon Animator Cursor** | `5` | The cursor deletes a regular zombie or heavily damages a boss |
| **Summon The Chosen One** | `6` | The black stick figure sweeps the battlefield with fire energy |
| **Open Upgrades Shop** | `B` | Spend collected Ink to upgrade stats or buy a Backup Copy |
| **Pause Game** | `Esc` or `P` | Pause menu |

**Combo rank:** Mixing moves lifts your rank and score faster than repeating one. After five of the same move in a row the rank slides and the HUD says `MIX IT UP!`. Taking a hit halves the chain and clears the variety bonus.

**Leaving a stage:** Once the exit opens, touch it at any speed. You can run or jump straight through.

On defeat, **Retry Current Stage** keeps the stage and upgrades while rewinding Ink and score to the stage-entry checkpoint (upgrades bought mid-stage are never lost). **Restart Campaign** remains available as a separate option.

Progress persists in your browser: the title screen offers **Continue** at your last stage checkpoint, best score and per-stage **S/A/B/C ranks** are recorded, and the audio, splatter, and reduced-effects settings survive reloads.

---

## 🖥️ Desktop Stages & Boss Progression

Open **Campaign map** below Play to browse the chapters. Choose any stage, or select the current checkpoint to continue with your upgrades. Replaying an earlier stage from this map preserves your later Continue save.

Every stage has its own mark, drawn from its story: the wall that burns, the crown on strings, the eye behind a play button. The frame takes the chapter's colour and a boss stage wears horns. You meet the same mark on the map, in the HUD, on the briefing card and on the walls of the arena, and an open exit door shows the mark of the stage behind it. All of them live in [stage_logos.js](3d/js/stage_logos.js), as one set of shapes that comes out as SVG for the page and as canvas paths in a fight.

Every stage awards one star for a clear and two for optional challenges. You can earn them on separate attempts. Check the pause screen for progress and a tactical hint. Times stop when the exit opens. Your best combo, time and grade can come from different runs. Both editions share browser progress on the same site.

Clear every stage in a chapter to unlock its footstep ink. The first unlock equips itself. Use the map to change colors or reset to the arena’s natural colors. Ink colors are cosmetic.

Clearing a stage also reveals its **◇ Encore** on the map. Try the trick on a replay and finish the room to keep its **◆**. These challenges are optional and leave your stars and chapter unlocks intact. In Music Player, hit Skip, chase a ♫ and land a weapon swing or uppercut before its ring empties. The music answers on the next beat. You can play muted and follow the markers.

| Chapter | Stages | What to try |
| --- | --- | --- |
| The missing frame | 1–5 | Build a combo on the desktop. Dodge the first crawlers, close on the spitters and time the Titan’s slam. |
| Undelete | 6–10 | Escape the Recycle Bin, use the high ground above the lava and track the second key fragment to the lake. |
| The counterfeit king | 11–14 | Free the king, chase the real browser tab and turn on the stalkers when they blink behind you. |
| The golden door | 15–18 | Read the replay bosses’ landing rings, count the golden bounces and cross the vault on the trolley. |
| The quiet side | 19–23 | Watch the dragon’s low pass, follow the song through the sky and face the old clock in the garden. |
| Echoes in the sand | 24–27 | Kick a toy wagon into the crowd, cross the world’s edge and strike the Tide Chime. |
| The last edit | 28–34 | Hit Pause, Skip and Present in their arenas. Break through the tower and recover the final frame at the mainframe. |

### The story

Someone took the last frame of Orange's drawing, and without an ending nothing can end: deleted things keep getting up. The trail runs through three pieces of a key, a king who cannot stop, a tune played back by the sand, and a thief who signs in as H4C3R. Friends join as the story reaches them, talk to each other on the way, and all meet again in the last frame.

Most lines live in one [script](3d/js/story.js) shared by both editions. A friend speaks from the stage they join. The tests check that each line fits its bubble and that every speaker has a name tag, a portrait and a voice of their own.

The [campaign scenes and star goals](3d/js/route.js), [enemy arrivals](3d/js/encounters.js) and [stage music](3d/js/score.js) drive both editions. Each chapter has its own sound. Listen for the desktop melody again in the trophy room.


---

## 🧟 Stick Zombie Types

1. **Shambler Walkers**: Decaying green stick figures that swarm in packs and lunge to bite.
2. **Agile Runners**: Four-legged fast sprinters that leap through the air to ambush you.
3. **Toxic Spitters**: Ranged zombies that maintain their distance and launch hazardous acid puddles.
4. **Heavy Brutes**: Massive armored tank zombies that smash the ground causing shockwaves.
5. **Glitch Crawlers**: Small, low-HP malware pests that scuttle in quickly and attack from below the crowd.
6. **Shieldbearers**: Armored zombies that blunt light attacks from the front; flank them or use a heavy move.
7. **Boom-Bugs**: Volatile zombies with a visible countdown ring. Interrupt them or dodge the comic burst.
8. **Glitch Stalkers** (stage 12+): Purple corrupted sprinters that blink-teleport through your attacks — turn around fast, or set them up with stuns.
9. **Doormen** (stage 12+): Brutes who carry their own door. Flank them or answer with heavy moves.
10. **The Titan Undead (Boss)**: The blue screen that got up and walked, with the first piece of the key in its fist. The bar on its screen fills while it winds up; when it is full, the fists come down.
11. **H4C3R (Final Boss)**: Fights in three phases. In the last one, the fork bomb, every attack starts a second before the boss rests. Save your counterattack for the pause after the pair.

Enemy damage and speed scale gently with stage number (hard-capped), so the late campaign stays dangerous even as Orange grows stronger.

Switch off comic splatter and its short-lived floor marks in **Settings → Display**.

### What each enemy asks

Enemies warn you (a crouch under a `!`), then commit. Punches hurt a lunging enemy without stopping it: jump it, roll through it or land a heavy blow. Afterwards it stands winded for a moment. Each kind also has one best answer, shown over its head until you have given it once:

| Enemy | Its question | The best answer |
| --- | --- | --- |
| Crawler | A low dash | Jump, then ↓ + hit |
| Runner | A leap | ↑ + hit as it leaps |
| Spitter | Acid | Hit the acid back |
| Shieldbearer | A shield charge | A weapon breaks the shield |
| Brute | A long lunge | Roll at the last moment and its fist gets stuck |
| Boom-Bug | Lights its fuse and runs at you | ↑ + hit launches it into its friends |
| Glitch Stalker | Blinks behind you | Turn and hit |
| Doorman | A charge behind the door | Take the door off with a weapon, then grab |
| Smudge (from stage 20) | Rubs out your lines and the platform you stand on | Draw a line: it stops to wipe it, with its back open |
| Copycat (from stage 27) | Does your last move, and is ready for it | Any other move |

The arena takes sides too. Walking enemies wait for a laser to pass, but one that is knocked, pulled or lunging gets burned. Lure a lunge across lava or into a block you drew. Drawn blocks also stop acid, a bursting bug sets off the next one, and a thrown zombie smashes shields.

The rules are in [fight_questions.js](3d/js/fight_questions.js), [world_play.js](3d/js/world_play.js) and [difficulty.js](3d/js/difficulty.js).

### One rule per stage

Every stage without a boss has a rule taken from its mark. It stands in one line under the stage name and a friend says it out loud. It starts gently and grows as the crowd comes down: met, stretched, turned over, shown at full size. The six in bold change the goal: they end when it is reached, and everyone still standing goes with it.

| Stage | Name | Its rule | In one line |
| --- | --- | --- | --- |
| 1 | Main Desktop | The cursor | It points at one of them. That one takes double damage. |
| 2 | Animation Timeline | The playhead | Whoever the playhead passes stands still. Hit them then. |
| 3 | Downloads | **Guard the download** | Keep them off the file until it is complete. |
| 4 | Firewall | The alarm | The beam comes to your floor. Change floors, let them walk in. |
| 6 | Recycle Bin | **Out of the trash** | Walk the sketch to the door. Knock paper balls into the bin. |
| 7 | Lava Core | The lava breathes | When the floor glows, get off it. The tide is next. |
| 8 | Terminal | The prompt | Do what the prompt says and the command hits everyone near. |
| 9 | ViraBot Nexus | One wire | They are wired together. Hit one and its neighbour feels it. |
| 12 | Glitch Browser | Close the tabs | They climb out of open tabs. Hit the tab until it shuts. |
| 13 | Cloud Cache | The one with a shadow | Only one is real. Knock it out and its copies go too. |
| 14 | Root Gateway | Root access | Whoever stands on the # hits twice as hard. They do too. |
| 18 | The Drawing Vault | Stop, thief! | One of them carries a key and runs. Each key opens the vault. |
| 20 | The Updraft | Tailwind | Knock them into the wind. Jump into a draught and ride it up. |
| 23 | Ice Caves | Thin ice | Whoever you knock back slides into the others. |
| 24 | Desert Pyramid | Under the sand | They dig, but not in stone. Hold the steps, throw them down. |
| 25 | Half-Drawn Village | **Shelter the village** | They pull the houses apart. Each knock-out draws a piece back. |
| 27 | The Sift | Someone plays it back | Every blow is played back a moment later, in the same place. |
| 28 | Video Studio | **Ride the scrubber** | Stay with the red dot. New moves bring viewers, and speed. |
| 29 | Browser Cache | Two tabs | Only the tab in front moves. Hit the switch to swap them. |
| 30 | Music Player | **On the beat** | They strike on the beat. Keep the record spinning. |
| 31 | Slide Deck | Next slide, please | Every slide changes the room. Read its title first. |
| 32 | Rocket Corp Gates | **Race the eraser** | Up three flights of stairs, ahead of the eraser. |

The rules are in [rule_book.js](3d/js/rule_book.js), one entry each, on top of [stage_rules.js](3d/js/stage_rules.js). [stage_rules_art.js](3d/js/stage_rules_art.js) draws them for both editions. The Smudge and the Copycat are in [new_foes.js](3d/js/new_foes.js).

### Rooms with a shape

One room or two in each chapter are built for their rule:

| Stage | Shape | What it does |
| --- | --- | --- |
| 4 | Two floors | A gantry over the furnaces. The beam comes to the floor you are on, so change floors and let the crowd have it. |
| 7 | A tide | Ledges in two rows. The lava rises to a line you can see beforehand, later up to the second row. |
| 13 | Three clouds | Two gaps to hop over, and to knock somebody into. |
| 18 | A vault that opens | Shelves close the room in. Every key slides them back, with baths of hot wax behind them. |
| 20 | Draughts | Two columns of rising air. They lift you, and whoever you knock into them. |
| 24 | A pyramid | Three steps of stone. Diggers stay in the sand, and a charge stops at the step. |
| 32 | Three flights of stairs | Each flag draws the next flight and the eraser takes the floor you leave. The exit is at the top. |

Enemies follow you: they crouch, jump to the next floor and drop down beside you. A hit in mid-jump sends them back down, and the heavy ones jump no higher than a step. The layouts and what holds everybody in them are in [room_shapes.js](3d/js/room_shapes.js), the pictures in [shapes2d.js](2d/shapes2d.js) and [room_shapes3d.js](3d/js/room_shapes3d.js). Creative mode opens every door and draws every stair. A boss that borrows a stage finds it as its fight was made.

The crowds from stage 12 on are four or five kinds that belong together: kites on The Updraft, pins and pups in the Ice Caves, diggers in the pyramid, a siege at the village, guards at the gates. They are in [campaign3d.js](3d/js/campaign3d.js) and [waves.js](js/systems/waves.js).

Stages 28 to 31 play inside four apps made up for this game: Lonelyvision (a video site with one viewer, who watches you back), Ajar (a browser that never quite closes a tab), Humdinger (a music player that hums along) and Wobbly Easel (slides with one short leg). Their names, colours and marks are in [our_apps.js](3d/js/our_apps.js), which both editions share, and each signs its own room.

### The hall at the end

Behind the last door there is a gallery on two levels (or pick stage 35 to visit early). Whoever you have beaten stands there in colour, whoever is still to come as an outline. Walk up to a statue to fight that boss again. Above them hang the marks of all 34 stages, and in the middle the last frame: everybody who has joined you, and one empty spot. After H4C3R the squad waits in front of it, and a photo fills the spot. The results show the finished picture, what is still left to do, and a card to save or share.

Three statues stand under a dust sheet. Those bosses are secret: no menu names them until you find them. Each hides something in its own stage, and the plate in the hall has a riddle about it. Look around once a stage is empty, in the direction away from the exit. Reaching them in Boss Rush counts too.

The room is in [room_gallery.js](3d/js/room_gallery.js), the statues are in [statues2d.js](2d/statues2d.js) and [gallery3d.js](3d/js/gallery3d.js), the picture in [last_frame.js](3d/js/last_frame.js), the photo in [finale.js](3d/js/finale.js), the results in [ending.js](3d/js/ending.js), and what was beaten and found in [trophies.js](3d/js/trophies.js).

(Spoiler.) The Drawing Vault hides a secret boss of our own: Chef Scorch, the vault's cook, who caught fire one service and never noticed. He lands flat, throws cleavers and bounces flaming meatballs. Put him out and he goes back to offering soup. The fight is in [chef_scorch.js](3d/js/chef_scorch.js). A test keeps the names of real apps, Minecraft's creatures and places, and Mario, out of the game.

### Today's page

The title screen has a page for every date: five stages ending on a boss and three perks, the same for everybody that day. Everyone starts it with the same upgrades. It needs no network and no account, because the date is the seed. Only your own best is kept, on your device, and there is no streak to keep up.

On a stage you have cleared, your fastest run goes along as a white outline (switch it off on the campaign map). A run recorded in one edition can be raced in the other. The map also makes a results card of a cleared stage, and today's page ends with one: a picture you can share or save. It is drawn on your device.

This is in [daily.js](3d/js/daily.js), [outline.js](3d/js/outline.js) and [results_card.js](3d/js/results_card.js).

### Boss Rush, Endless and two players

- **Boss Rush** is all 15 bosses in a row against the clock. If one of them gets you, try the same boss again with the clock still running, or start from the front.
- **Endless** never stops. Every three waves you choose a perk and the room changes. The page at the end has a stroke for every wave you reached.
- **Side by side** works for the campaign, Boss Rush and Endless. The zombies and the bosses go for both of you, a boss has more health, and upgrades and perks count for both. Stand beside a friend who is down for a moment and they get up; alone it takes ten seconds. The stage is lost when you are both down.
- **Against each other** is a duel, best of three, in the stage you pick. Every move works. A row of hits gets weaker and ends in a knockdown, and the fighters differ in how they move more than in how strong they are.

Both start from one page under **More modes**: choose the two fighters, the keys or a controller, and where. Two controllers are one each. With one, player 2 has it and player 1 keeps the keyboard.

| Player 2 | Keys | Controller |
| --- | --- | --- |
| Move | arrows (up jumps in 2D and walks in 3D) | stick |
| Jump | right Shift or Num 0 | A |
| Hit, slash | `/` `.` or Num 1, 2 | X, Y |
| Roll | `,` or Num 3 | B |
| Grab, hook | `;` `'` or Num 4, 5 | LB, LT |
| Block | `[` or Num 6 | RB |
| Power | Enter or Num 9 | RT |
| Next weapon | `]` or Num 7 | |

The camera steps back until both are in the picture. Player 2 is the same fighter as player 1, with hands of their own ([second_player.js](3d/js/second_player.js)); [two_players.js](3d/js/two_players.js) has the rules. Each mode ends on a page you can save ([mode_ends.js](3d/js/mode_ends.js)).

### Bosses in three acts

A boss fight has three acts, with a break between them. No blow, however big, skips one: the notches on the health bar show where they are.

1. **The boss alone.** After a big attack it is dizzy for a moment and takes 60% more damage.
2. **The arena joins in.** Things drop where you stand, after a ring on the floor warns you. They hit the boss just as hard, so walk it under them.
3. **Both at once**, with shorter rests.

At the end the boss is held at its last breath and the screen names the blow that suits it. Any blow ends the fight; that one pays 60 ink.

Some bosses give themselves away. The Titan's screen shows how far the blow has loaded, and the Lucky Orb has the reels of a slot machine for eyes: they spin, then stop on an arrow when it is about to bounce at you, or on a present when prizes are about to fall. What a boss does right now is read once ([titan_pose.js](3d/js/titan_pose.js), [orb_pose.js](3d/js/orb_pose.js), [cat_pose.js](3d/js/cat_pose.js)) and drawn from the same numbers in both editions.

The acts are in [boss_acts.js](3d/js/boss_acts.js): one row per boss with its health, what the arena drops and the last blow.

Six of them are characters of our own who took over older fights:

| Stage | Boss | Who that is |
| --- | --- | --- |
| 15 | Director Kaboom | A bomb who directs H4C3R's film. His mouth is a clapperboard, his fuse the stalk of his beret |
| 19 | Foldwing | A dragon folded from torn-out pages, guarding a scrap of your last frame. Beaten, he unfolds and it falls out |
| 21 | The Light Sleeper | Horns for ears, a loudspeaker for a heart, a pillow for a weapon. Your music woke it up |
| 22 | Old Tock | A clock that took root in the garden. It stops when you look at it |
| 26 | The Long Error | A frozen window that kept leaving copies of itself |
| 25, secret | Nobody | A coat, a hat and two lights. You can be beaten by Nobody |

[cast2d.js](2d/cast2d.js) draws them in 2D, [cast_rigs3d.js](3d/js/cast_rigs3d.js) builds them in 3D.

### A room for every stage

| Stage | Room | What it is |
| --- | --- | --- |
| 1 | Main Desktop | A town of windows in the morning, and an easel with the last frame missing |
| 2 | Animation Timeline | The drawing room: a strip of film with a gap, and a light table that keeps running |
| 3 | Downloads | The harbour where parcels land, by crane and by parachute |
| 4 | Firewall | A wall of furnaces behind bars |
| 5 | Blue Screen | The hole the Titan came through |
| 6 | Recycle Bin | Inside, looking up: crumpled sheets, a floppy, an apple core |
| 7 | Lava Core | The forge inside the chip. It hangs on two chains and breathes |
| 8 | Terminal | The room behind the prompt, with a floor of keys |
| 9 | ViraBot Nexus | The laboratory, the jars, and their mother |
| 10 | Showdown Lake | A lake of ink, and a pier made of everything you ever drew with |
| 11 | Command Realm | The hall of a king on strings, stuck on repeat |
| 12 | Glitch Browser | A street of tabs. The lit doors want you to come in |
| 13 | Cloud Cache | A filing cabinet in the sky, saved four times. One of them has a shadow |
| 14 | Root Gateway | Under everything: the gate the roots grew around |
| 15 | Film Set | A paper world on a wooden stand |
| 16 | Cat Archive | Somebody very large lives here, and watches from the window |
| 17 | Lucky Dimension | The fair that gives everything away, on top of one big present |
| 23 | Ice Caves | A cave that sings. The icicles are an organ |
| 24 | Desert Pyramid | The tomb of the oldest animation: a flip book in stone, with a cat on guard |
| 27 | The Sift | The beach where lost sounds wash up. The big bell rings the tide |
| 28 | Video Studio | A cinema with one viewer. One seat is taken, by an eye |
| 29 | Browser Cache | A hotel where every door stands ajar |
| 30 | Music Player | Inside the jukebox: a record the size of a house, and a floor of piano keys |
| 31 | Slide Deck | The longest meeting there ever was |
| 32 | Rocket Corp Gates | A launch tower that keeps everything and never launches |
| 33 | Rocket Corp HQ | The laboratory built around one cardboard box |
| 34 | Zero-Day Mainframe | The thief’s desk: a cutting mat, a stolen pencil and 34 wrong copies of you |

[rooms_a.js](3d/js/rooms_a.js), [rooms_b.js](3d/js/rooms_b.js) and [rooms_c.js](3d/js/rooms_c.js) hold the rooms: a back wall, the things in front of it, a haze that keeps the fight easy to see, and the ground. The things are in `room_props_a.js` to [room_props_d.js](3d/js/room_props_d.js), with the fronts of the platforms. In 3D the back wall is painted on the big screen, `rooms3d_a.js` to [rooms3d_c.js](3d/js/rooms3d_c.js) build the things as models, and [room_tiles.js](3d/js/room_tiles.js) has the floors.

### The doors

Every stage begins and ends at a door, and each chapter has its own: a window as tall as a door, a steel hatch, a palace gate, gold with film holes, night wood with a moon in it, a stone slab, a lift. The door carries the mark of the stage behind it. It hangs on a padlock until the room is done; then the lock drops, the door swings, rises or parts, and the light of the next room falls out. The tag in the floor beside it shows the pieces of the key and the time of your run.

Both editions build the same seven from the same outlines and pictures: [doors.js](3d/js/doors.js), stood in the room by [doors2d.js](2d/doors2d.js) and [doors3d.js](3d/js/doors3d.js).

### The little pictures

The files on the walls, the perks, the upgrades, the weapons, what falls to the floor and the move a Copycat holds all have a picture of their own, in the same ink as the rooms. There are about 130, and they look the same on every device. [icons.js](3d/js/icons.js) holds each one as a short list of shapes in a box of 100 by 100; `drawIcon` paints it on a canvas and `iconSVG` gives it to the page, where `data-icon="cart"` is enough ([page_icons.js](3d/js/page_icons.js)). In 3D, what a boss drops is a paper coin with the picture on both sides ([loot3d.js](3d/js/loot3d.js)).

A new file on a wall needs a line in `FILE_ICONS`. [icons.test.mjs](tests/icons.test.mjs) fails when something has no picture, when a picture is used nowhere, and when an emoji finds its way back to the screen.

### What is written in the rooms

The mission is a sheet of paper: the chapter, what to do, whom to beat and the next trace, drawn by [mission_note.js](3d/js/mission_note.js). In 2D it is pinned to the far wall. In 3D it is taped to the floor in front of both doors ([floor_note3d.js](3d/js/floor_note3d.js)), where there is always room and the camera always looks; it is stretched away from the camera as letters on a road are, so it reads on a phone held upright too.

By the door you come in through stands a sign with what the house would like you to know: SHOES OFF, DO NOT POKE, PLEASE CLOSE THE DOOR. ANY DOOR ([house_signs.js](3d/js/house_signs.js)). Typewriter letters belong to computers only: the terminal, the counters, and the window H4C3R types in. [signs.test.mjs](tests/signs.test.mjs) keeps it that way.

### Seven places of our own

| Stage | Place | What it is |
| --- | --- | --- |
| 18 | The Drawing Vault | Lost drawings, filed away. The twelve locks of the round door open as the room empties; the pool is hot sealing wax |
| 19 | The Back Cover | Where the pages run out. Mind the bookmarks: the ground stops there |
| 20 | The Updraft | A paper sky on strings. The pinwheels and the windsock follow the tailwind |
| 21 | Hushabye City | Everybody is asleep. Noise lights the nearest star of the quilt |
| 22 | Thyme Garden | Clocks grow here. The warm one in the arch is Old Tock's heart |
| 25 | The Half-Drawn Village | Paint on the left, a sheet of paper on the right, and a giant pencil in between. The paint follows the three houses, so every knock-out colours in a bit more |
| 26 | The Spillover | The counter ran out of room at 9,999,999. The zip file bursts when you hit it |

One pen draws them for both editions: [place_props.js](3d/js/place_props.js) has the things, [place_tiles.js](3d/js/place_tiles.js) and [block_tiles.js](3d/js/block_tiles.js) the floors and blocks. [places2d.js](2d/places2d.js) sets up the 2D rooms, [places3d.js](3d/js/places3d.js) the 3D scenery, and [place_life.js](3d/js/place_life.js) is what moves because of the fight.

The building blocks are drawings too: Firework Boxes go off, Presents open, and Crates, Pebble Walls, Ink Stones and Button Boxes are for building.

### Drawing

On Downloads (3), Lava Core (7), the Drawing Vault (18) and in the last fight (34) the block button draws. The world slows down while the pencil moves.

| Hold the button and | You get |
| --- | --- |
| nothing (a tap) | The wall or anvil it always was |
| ← or → | A floor under your feet: cross lava, or climb with ↑ held too |
| ↑ | A wall that stops acid, lunges and walkers until it wears through |
| up, across and down again | A page: whoever is inside is stuck on it for two seconds |
| ↓ | A spring, on the ground or in mid-air |

Lines cost lead, shown by the bar on the button. Hits refill it, and so does waiting. You can always walk through your own lines, and ↓ drops you off one. Each stage teaches one shape and shows it as a dotted stroke until you have drawn it. Torn pages over the lava and high in the vault refill the pencil and heal.

The last stage keeps a door behind the fight. Every phase you win gives one side back, and the fourth is yours to draw. Then walk through it: there is no other way out.

The moves are in [pencil.js](3d/js/pencil.js), their look in [pencil_art.js](3d/js/pencil_art.js) and [pencil3d.js](3d/js/pencil3d.js). `PAGES` lists the stages that have it.

### Stage creatures

Look for a portrait on the campaign map. These creatures take existing enemy slots, so a stage keeps its wave size and the same targets count toward its challenges. The stage list and behavior are defined in [stage_creatures.js](3d/js/stage_creatures.js) and [gameplay_features.js](3d/js/gameplay_features.js).

| Stage | Creature | What to watch for |
| --- | --- | --- |
| 2 · Animation Timeline | Flipbook | Its pages fold together just before it dashes. |
| 6 · Recycle Bin | Tin Tick | The lid rattles before it bursts. Back away. |
| 7 · Lava Core | Cinder Newt | Jump over its low leap. |
| 12 · Glitch Browser | Tab Moth | Roll under the glide and turn for a counter. |
| 23 · Ice Caves | Frost Pup | Dodge the dash, then catch it skidding. |
| 30 · Music Player | Bass Bat | Hit Skip while it’s close and follow with an uppercut. |

### Tactical assists and the hook

- **Squad arrivals:** Orange starts alone. Red joins on stage 2, Blue on 4, Yellow on 6, Green on 8, the Cursor on 10, the Chosen One on 11 and Purple on 13. An empty slot shows the stage its friend joins on. Replays keep everyone you have met. Boss Rush, Endless and the sandbox start with the whole squad.
- Nearby zombies can intercept Red, Blue, Yellow, or Green during their entrance and action. One hit forces that ally to retreat and adds an injury delay to their cooldown, shown with a red `↻` timer on the summon slot.
- Summon beside open space or after interrupting the nearest attacker. An ally that finishes its move returns on the normal timer; the Animator cursor remains an untargetable UI assist.
- The Vector Hook reaches 420 world units in Orange's facing direction. It gathers walkers, spitters, crawlers, shieldbearers, and Boom-Bugs, leaves fast runners alone, and reverses if a brute, Titan, or story boss is caught. Pulling a flashing Boom-Bug closer is powerful but risky. The hook deals no damage and grants no invulnerability.

---

## 🛒 Animator Workshop Upgrades

Three lines go one of two ways, and between stages you can change your mind for free: **Thick Skin** (more health) or **Second Wind** (heal on right answers and perfect dodges), **Quick Feet** (speed and jump) or **Long Arms** (reach), **Quick Spark** (awaken sooner) or **Long Burn** (stay awakened longer).

Every weapon has a job, and none is more than a quarter faster than another:

| Weapon | Its job |
| --- | --- |
| Giant Pencil | Leaves a line that keeps hurting |
| Command Staff | Longest reach, sweeps the whole crowd |
| Pink Eraser | Wipes shots out of the air |
| Toolbar Staff | Pauses whoever it hits |
| 8-Bit Bazooka | One big rocket, then it reloads |
| Stone Spear | Pins what it hits |
| High-Voltage Sign | The shock jumps to the next one |
| Vira-Blades | Quick cuts that charge the Awakening |

After a boss you pick one of three perks. The sixteen come in eight pairs that do more together, and the other half of one you hold is always on offer. Bonus stars ask for choices: different moves, right answers, dodges, letting the arena do the work, a perfect last blow.

The numbers are in [arsenal.js](3d/js/arsenal.js), [choices.js](3d/js/choices.js) and [route.js](3d/js/route.js).

Defeated zombies drop **Ink** (✒️) which can be spent between waves in the Upgrade Shop:
- **Martial Power**: Increase damage for all punches, kicks, and weapon attacks.
- **Ink Recharge**: Recycle a little strike damage into Orange’s HP.
- **Heavy Iron Anvil**: Increase anvil drop damage and shockwave radius.
- **Stick Squad Synergy**: Shorten the normal return timer for Red, Blue, Yellow, and Green.
- **Executioner's Rhythm**: Shorten the Grab & Throw cooldown.
- **Backup Copy**: Repeatable. Gets you back on your feet once with half your health and shoves the crowd away. You can hold one, and each costs more than the last.
- **Ink Battery**: Repeatable — convert 150 Ink into +35% Awakening meter on the spot.

---

## 🎨 Visual & Audio Features
- **Hand-Drawn Line Boil**: Every stick figure's line work shimmers on a slow deterministic clock, like ink re-drawn frame to frame; sketch blocks draw themselves into existence and Orange is re-inked limb by limb at every stage door.
- **Ink Around Every Fighter**: In 2D each stick figure wears a line of ink, so friend and foe stand out on a bright wall as well as in a dark cave.
- **Comic-Book Speech Bubbles**: Each bubble carries its speaker's portrait, name tag and lettering. Friends talk in pale round bubbles, villains in dark jagged ones, H4C3R in a terminal. Someone off screen calls in from the edge. Bubbles settle beside the HUD and the touch controls, and the letters appear in time with the voice.
- **A Voice for Everyone**: All 555 lines are spoken in plain words, each character in a voice of their own. One person talks at a time, the music and the fight step back while they do, and text and mouths follow the recording. Creature noises are still synthesized: the Light Sleeper really sniffs. Voices have their own volume slider.
- **A Dressed Cast**: Red's headband, Blue's hat and flask, Yellow's goggles, Green's headphones, Purple's scarf, the Chosen One's embers and the king's crown and cape look the same in 2D, in 3D and on the portraits. Mouths move with the words, and everyone has a habit when they stand idle.
- **Embedded Fonts**: A Bungee subset for the display type ships inside the stylesheet, and subsets of Comic Neue, Bangers, Silkscreen and JetBrains Mono for the bubbles ship [as a module](3d/js/speech_fonts.js). All five are under the SIL Open Font License 1.1, and none needs a download.
- **100% Procedural Web Audio Synthesizer**: Every sound is a short recipe in one [table](js/engine/audio.js), built from struck, breathed and bowed layers with its own level, place in the stereo field and small changes on each repeat. Hits, bells and pickups are tuned to the key of the music. Music, effects and voices are levelled against each other, important sounds make room for themselves, and a limiter keeps the busiest fight clean.
- **The Same Game on Every Screen**: Enemies start equally far away whatever the size of the screen, and phones see more of the room. Held sideways, a phone keeps health, the rule or the boss, and the score in one slim row, so the rest belongs to the fight.
- **Responsive Canvas Framing**: Resolution-independent camera coordinates, capped pixel density, safe arena bounds, and compact portrait/landscape HUD layouts.
- **Readable Stick Animation**: Procedural skeleton poses, silhouettes, anticipation, afterimages, and motion lines.
- **Combat Juice**: Hitstop impact frames, dynamic camera tracking and screen shake, comic star sparks, and stylized floating damage popups.
- **Boss Finish Bursts**: Every boss ends in a capped procedural explosion of colored character shards, rings, speedlines, and a comic `KABOOM!`.
- **Cinematic Camera Beats**: Brief boss reveals, exit-door pans, and capped impact zooms keep encounters lively without stealing control.
- **Lightweight Rendering**: Canvas 2D vectors and Web Audio only, with bounded particles and throttled continuous effects.

---

## ✅ Development Checks

The repository includes zero-dependency regression tests for canvas state safety, one-shot impacts, safe spawning, particle and pixel budgets, responsive camera framing, replay resets, save-system round-trips, boss telegraph timing at 30/60/120Hz, and the final victory path.

```bash
npm test
```

### The balance bench

```bash
npm run bench
```

Three scripted players fight all 34 stages headlessly in about ten seconds: one that mashes, one that reads the warnings, and one that uses the arena. The table shows how long each stage took and how much health it cost. `--difficulty all` compares the three settings, `--stages 4,8,28-32` narrows it down, and `--check` fails when a stage leaves its range. `--weapons` compares the eight weapons. `npm test` runs the same check. The ranges are in [balance-probe.mjs](tests/support/balance-probe.mjs); after a change that is meant to move the balance, update them from the table.

### The voices

After changing or adding a line, record it with [make-voices.py](scripts/make-voices.py); the head of the file says what it needs. It reads the list from [voice-lines.mjs](scripts/voice-lines.mjs), which also holds the cast, has each line spoken by an open speech model ([Kokoro](https://github.com/hexgrad/kokoro), Apache 2.0), checks with a speech recogniser that the words can be understood, and packs the results by chapter into `3d/voice/`. `npm test` fails when a line has no recording.

Run `npm run bump` after editing a script or stylesheet. It gives the changed files, and everything that imports them, a new `?v=` compared with what is published, so returning players never mix old and new files.
