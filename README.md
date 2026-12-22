# Therion Garage

A private, futuristic underground garage in the browser. Every car makes an entrance: the hex lights strike ring by ring, the door lifts, the engine fires, and the car rolls out onto the turntable.

## Run it

Requires Node.js 20 or newer.

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production build in dist/
npm run preview   # serve the production build
npm run lint
```

## Stack

Vite · React 19 · React Three Fiber + drei · @react-three/postprocessing · GSAP · Zustand · Motion · Tailwind CSS 4. Fully client-side; deploys to Vercel as a static site with no configuration.

## How it fits together

The interface and the 3D scene never talk to each other directly. Both read one store, and the director turns store changes into animation.

```
src/
  data/       cars.js (the catalog), themes.js, config.js (paints, finishes, views, quality tiers)
  store/      useGarage.js — the single Zustand store
  director/   anim.js — shared mutable animation state
              director.js — GSAP timelines: reveal, car swap, camera flights
  audio/      audio.js — Web Audio sound engine (everything synthesised)
  scene/      Experience (canvas), Garage, Car, Lighting, CameraRig, Effects, Resolution
  hands/      hand control: tracker + worker (camera, MediaPipe), signals (rules), gestures (signs and what they can do), control (actions)
  ui/         Intro, Film (landing film), TopBar, CarList, CarInfo, Configurator, InteriorBar, HandControl, GesturePanel
```

- **Animation never re-renders React.** GSAP writes to `anim` (door, lights, car position, camera); the scene reads it every frame.
- **Themes.** The selected car's collection sets `data-theme` on `<html>`, which swaps the CSS variables in `src/index.css`. The garage light colour, motion timing and engine voice come from `src/data/themes.js`.
- **Quality tiers.** Ultra / High / Balanced (`src/data/config.js`). Auto starts from the graphics chip, remembers what worked, and never retries a tier that was too slow; the top-bar button forces one. The picture is drawn a little softer while it moves and sharper once it rests (`scene/Resolution.jsx`).
- **Few draw calls.** Car models come as up to 4,500 small meshes; `scene/mergeParts.js` joins the ones that share a material when a car is built. `buildCar.js` also replaces real glass refraction, which would draw the whole scene twice.

## Adding a real car model

All 30 cars use real models. To add or replace one:

1. Download the model from Sketchfab as glTF and unzip it. The original zips are kept in `models/`.
2. Compress it into `public/models/`, keeping the node names intact:

   ```bash
   npx @gltf-transform/cli@4 optimize scene.gltf public/models/<car-id>.glb \
     --compress draco --texture-compress webp --texture-size 2048 \
     --join false --flatten false --simplify false --instance false --palette false
   ```

3. In `src/data/cars.js`, add an entry to `MODELS` with the `glb` path, the `credit` line from the zip's `license.txt`, and a `rig`: the car's real `length`, plus which materials or nodes are paint, glass, lights and wheel parts. The app scales the model to that length, centres it, puts it on the ground and builds the four wheels from the listed parts, so no Blender cleanup is needed. All rig fields are described at the top of `cars.js`.

4. Click "Step inside". If the view is not from the driver's seat, set `seat` in the rig (the eye point in metres), or `interior: false` if the model has no cabin.
5. List the `rims`, `calipers` and `leather` materials in the rig to offer those options; leave one out and the configurator hides it for that car. When a material is shared with unrelated parts, use `{ node: /pattern/, material: 'name' }` to limit it to one part of the model.

Most of the newer downloads (Ddiaz Design, Outlaw Games, vecarz) share one naming scheme: `Paint_Material`, `Window_Material`, `LightA_Material`, wheels under `3DWheel` nodes. For those, `kit({ length })` in `cars.js` gives a ready rig; override only what differs.

If a model's materials all look identical (no colours or textures), compress it with `npx @gltf-transform/cli@4 draco scene.gltf out.glb` instead: `optimize` merges identical materials and the names the rig relies on are lost.

## Hand control

The hand button in the top bar (after the landing film) turns on the webcam and steers the garage by hand. It is off on every visit. Video is processed in the browser and never sent anywhere. The camera needs `https` or `localhost`.

**Assign gestures** in the camera panel lists every sign and what it does. While that list is open, showing a sign highlights its row and does nothing else. Choices are kept in the browser (`therion:gestures`).

| Kind | Signs | Default |
| --- | --- | --- |
| Grab and move | Pinch, fist | Rotate, zoom |
| Swipes (rest an open hand first) | Right, left, up, down | Next view, previous view, –, – |
| Held signs | Peace, point up, thumbs up, thumbs down | Hero view, next car, step inside, step out |
| Held signs | Point left / right / down, three fingers, rock, call me, little finger, L shape | Not set |

- Signs, actions and defaults are listed in `src/hands/gestures.js`; `perform` in `src/hands/control.js` carries the actions out.
- How signs are told apart, with timings and thresholds, is in `src/hands/signals.js`; turn and zoom speed are at the top of `control.js`.
- On the Balanced tier the garage draws a steady 30 frames a second while hand control is on, and does not sharpen when still, to leave room for the hand readings.
- `public/mediapipe/gesture_recognizer.task` is Google's MediaPipe Gesture Recognizer with the "lite" hand network in place of the "full" one, which takes about twice as long per reading. `scripts/build-hand-model.mjs` builds it (sources at the top of the script).

## Replacing the generated sounds

Drop recordings into `public/sounds/` and restart the dev server. These names are picked up automatically and replace the synthesised sound:

`engine-motorsport.mp3` · `engine-luxury.mp3` · `engine-hypercar.mp3` · `engine-offroad.mp3` · `garage-door.mp3` · `ambient.mp3`

## Status

Everything planned is built:

- The garage, the reveal and car-swap sequence with sound, and four collection themes: Luxury, Motorsport, Hypercar (cold blue light, wide uppercase type) and Off-road.
- **Landing film.** After the first reveal, scrolling (wheel, touch or keys) moves the camera over the hero car: bonnet, roof, headlight, wheel and badge close-ups, then a side profile where the specs count up. Skip or Esc leaves it at any point; "Enter the garage" at the end opens the garage. The shots are in `FILM` in `src/data/config.js`.
- **Configurator.** Rests as a button in the bottom-right corner and opens into a panel. Paint colour and finish, rims, brake calipers and interior leather. Picking a rim or caliper colour flies the camera to the wheel; picking a leather steps inside, and the leather can also be changed from the driver's seat. "Factory" restores the model's own look.
- **Interior view.** "Step inside" flies the camera to the driver's seat; drag to look around, Exit or Esc to leave.
- Camera views, headlights, quality tiers and the responsive layout.

Which options each car offers depends on what its model has as separate parts:

| Option | Offered on |
| --- | --- |
| Rims | M4, M4 CS, M8, McLaren, GT 63, Escalade, Maybach, S 580, G 63, Defender, Bronco, Land Cruiser, Veyron 16.4, Veyron Super Sport, LaFerrari, Revuelto. Most other new cars have rim and tyre as one textured material |
| Calipers | M4, M4 CS, M4 GT3, M8, McLaren, GT 63, S 580, G 63, Aventador, Temerario, Urus, Chiron, Tourbillon, Divo, Tuatara, Veyron Super Sport, LaFerrari |
| Leather | M4, M4 CS, M8, Maybach, S 580, DB12, i7, Bronco, G 63, Defender, Land Cruiser, Chiron, Tourbillon, Veyron 16.4, Revuelto |

Model gaps: the BMW i7 and Land Rover Defender have wheels that do not spin (the i7 file is a single merged mesh). The McLaren has no dashboard or steering wheel, so it has no interior view. The Defender is right-hand drive. The Maybach's cabin is one texture sheet, so the leather option recolours only the quilted seat panels. The Veyron Super Sport and Huracán also have merged wheels that do not spin. The Veyron 16.4 is the heaviest model (about 790k triangles) and may be slow on integrated graphics. Several models are close stand-ins rather than the exact trim (see Credits).

The Ford Bronco download is one leather-textured material over the whole truck. `scripts/rebuild-bronco.mjs` splits it back into its original pieces and sorts them into paint, glass, black trim, chassis, lamps, rims and tyres (usage at the top of the script); the GLB in `public/models` is its output.

**Car changes.** The door stays shut until the next car's model is downloaded, built and its shaders compiled, so it never pops in late or stalls the picture as it rolls out; a progress line appears under the door if that takes longer than a moment. Cars start downloading when you hover, focus or touch them in the list, and the neighbours of the car on stage load quietly in the background.

## Credits

Each model's credit is shown in the UI while that car is on stage.

- BMW M4: ["2021 BMW M4 Competition"](https://sketchfab.com/3d-models/2021-bmw-m4-competition-d3f07b471d9f4a2c9a2acf79d88a3645) by Ricy (ngon_3d), CC BY-NC 4.0. Non-commercial use only.
- Cadillac Escalade: ["2021 Cadillac Escalade Premium"](https://sketchfab.com/3d-models/2021-cadillac-escalade-premium-54a2bdd83bb048fb8ef5b539c1b82346) by Ddiaz Design, CC BY-NC-SA 4.0. Non-commercial use only.
- BMW M8: ["BMW M8 F92 Coupé Competition"](https://sketchfab.com/3d-models/bmw-m8-f92-coupe-competition-25d5b4f6d13e4217afa09bbf89f8d993) by kevin (sohyalebret), CC BY 4.0.
- McLaren 750S: ["Mc Laren 750s"](https://sketchfab.com/3d-models/mc-laren-750s-c863bfed41894b39bce6e3f7f1b7bc91) by MistHars, CC BY 4.0.
- Dodge Demon 170: ["2018 Dodge Challenger SRT Demon"](https://sketchfab.com/3d-models/2018-dodge-challenger-srt-demon-f18a616249004924889cdec54417d950) by Ddiaz Design, CC BY-NC-SA 4.0. Non-commercial use only. Stand-in: 2018 Demon.
- Mercedes-AMG GT 63: ["Mercedes-Benz GT 63 AMG"](https://sketchfab.com/3d-models/mercedes-benz-gt-63-amg-1bac25a7f21a4297ba2392dca814fd7e) by Nieve5677, CC BY 4.0. Stand-in: the 4-door GT 63.
- Maybach S 680: ["2021 Mercedes-Benz S-Class Maybach"](https://sketchfab.com/3d-models/2021-mercedes-benz-s-class-maybach-53c739ff5512413e8d6c373c65b95047) by Ddiaz Design, CC BY-NC 4.0. Non-commercial use only.
- Mercedes S 580: ["Mersedes-Benz s65 w222"](https://sketchfab.com/3d-models/mersedes-benz-s65-w222-f42d9d13b0404b5b9a2302a4c590a94d) by Black Snow, CC BY 4.0. Stand-in: previous-generation S 65.
- Aston Martin DB12: ["2024 Aston Martin DB12"](https://sketchfab.com/3d-models/2024-aston-martin-db12-8c4ca9512b5344b394df814642be2f3d) by Ddiaz Design, CC BY-NC-SA 4.0. Non-commercial use only.
- BMW i7: ["2023 BMW i7"](https://sketchfab.com/3d-models/2023-bmw-i7-e5454f274c4f44fa84e274c2583d7f5c) by tonielpro520, CC BY 4.0.
- Mercedes-AMG G 63: ["Mersedes-Benz G63 AMG"](https://sketchfab.com/3d-models/mersedes-benz-g63-amg-e5e2a1d2238048a1a494b3df983c16bb) by Black Snow, CC BY 4.0.
- Defender: ["Land Rover Defender 110"](https://sketchfab.com/3d-models/land-rover-defender-110-5773ec04488b46148816b5f7a9f3f44f) by meeww, CC BY 4.0. Stand-in: classic Defender 110, not the OCTA.
- Ford Bronco Raptor: ["Ford Bronco Raptor With Rooftop Tent"](https://sketchfab.com/3d-models/ford-bronco-raptor-with-rooftop-tent-3a19c52d5c1449fb9560cafc9ed76bb4) by Nieve5677, CC BY 4.0.
- Toyota Land Cruiser 300: ["2022 Toyota Land Cruiser 300 VX.R"](https://sketchfab.com/3d-models/2022-toyota-land-cruiser-300-vxr-3dfcd7904cdb4e52afa3ce59fa59e1a5) by Ddiaz Design, CC BY-NC-SA 4.0. Non-commercial use only.
- BMW M4 CS: ["BMW M4 CS G82 2021 (Sapphire Black Metallic)"](https://sketchfab.com/3d-models/bmw-m4-cs-g82-2021-sapphire-black-metallic-a05107b16891426c98d0ab4b271acf03) by eldaaar, CC BY 4.0.
- BMW M4 GT3: ["2022 BMW M4 GT3"](https://sketchfab.com/3d-models/2022-bmw-m4-gt3-61695f14da8d4821beda6f0e376c2f73) by Ddiaz Design, CC BY-NC-SA 4.0. Non-commercial use only.
- Lamborghini Huracán: ["Lamborghini Huracan"](https://sketchfab.com/3d-models/lamborghini-huracan-f4004ef10bd44845b3cece359e6a6b2e) by Outlaw Games, CC BY-NC 4.0. Non-commercial use only.
- Lamborghini Aventador SVJ: ["Lamborghini Aventador"](https://sketchfab.com/3d-models/lamborghini-aventador-e328d9f5dcfd48bdbe8c73324b52ece3) by Outlaw Games, CC BY-NC 4.0. Non-commercial use only.
- Lamborghini Temerario: ["2025 Lamborghini Temerario"](https://sketchfab.com/3d-models/2025-lamborghini-temerario-223504eacee54eaf9169cc60db1c0a70) by Ddiaz Design, CC BY-NC-SA 4.0. Non-commercial use only.
- Lamborghini Urus Performante: ["2023 Lamborghini Urus Performante"](https://sketchfab.com/3d-models/2023-lamborghini-urus-performante-23dd7730fc244eba997cf60afa70177e) by Outlaw Games, CC BY-NC 4.0. Non-commercial use only.
- Bugatti Chiron Super Sport: ["2022 Bugatti Chiron Super Sport"](https://sketchfab.com/3d-models/2022-bugatti-chiron-super-sport-6a7520f6853f433eb200ed10fef96f94) by Ddiaz Design, CC BY-NC-SA 4.0. Non-commercial use only.
- Bugatti Tourbillon: ["Bugatti Tourbillon 2026 | www.vecarz.com"](https://sketchfab.com/3d-models/bugatti-tourbillon-2026-wwwvecarzcom-c18b3cc96c6342d5a22315289f901706) by vecarz, CC BY 4.0.
- Bugatti Bolide: ["Bugatti Bolide 2024 | www.vecarz.com"](https://sketchfab.com/3d-models/bugatti-bolide-2024-wwwvecarzcom-8a0b3352bacd494d82927aad5ddd05b6) by vecarz, CC BY 4.0.
- Bugatti Divo: ["2019 Bugatti Divo"](https://sketchfab.com/3d-models/2019-bugatti-divo-7849e9f9cf2347c28fb5e41b1629991c) by Ddiaz Design, CC BY-NC-SA 4.0. Non-commercial use only.
- Bugatti La Voiture Noire: ["Bugatti - La Voiture Noire"](https://sketchfab.com/3d-models/bugatti-la-voiture-noire-b713f2e7c48842c194084cf42b0b7a5f) by SINNIK, CC BY 4.0.
- Bugatti Veyron 16.4: ["2009 Bugatti Veyron 16.4"](https://sketchfab.com/3d-models/2009-bugatti-veyron-164-33da16dacdb34d8088324a24645a1802) by Ddiaz Design, CC BY-NC-SA 4.0. Non-commercial use only.
- Bugatti Veyron Super Sport: ["2012 Bugatti Veyron Super Sport - Patrol"](https://sketchfab.com/3d-models/2012-bugatti-veyron-super-sport-patrol-6b43ac3a3aac432da07c8667cdb64cb6) by Ddiaz Design, CC BY-NC-SA 4.0. Non-commercial use only. The patrol livery and roof light bar are removed in the app.
- SSC Tuatara: ["2019 SSC Tuatara"](https://sketchfab.com/3d-models/2019-ssc-tuatara-07eabd6190c6448db72ce323fdb7ef05) by Ddiaz Design, CC BY-NC-SA 4.0. Non-commercial use only.
- Ferrari LaFerrari: ["Ferrari Laferrari | www.vecarz.com"](https://sketchfab.com/3d-models/ferrari-laferrari-wwwvecarzcom-979f7085012e4d6399f38de3f9c39012) by vecarz, CC BY-NC-SA 4.0. Non-commercial use only.
- Lamborghini Revuelto: ["Lamborghini Revuelto"](https://sketchfab.com/3d-models/lamborghini-revuelto-4258ff5b559c45f2a470344f0e04c8cd) by Outlaw Games, CC BY-NC 4.0. Non-commercial use only.
- Placeholder car: Ferrari 458 Italia by [vicent091036](https://sketchfab.com/vicent091036), from the three.js examples. It is credited in the UI while in use.
- Fonts: Inter, Cormorant Garamond, Barlow Condensed (SIL Open Font License), self-hosted via Fontsource.

Car specs in the catalog are approximate manufacturer figures and have not been verified against a source.
