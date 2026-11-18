/**
 * The car catalog. Adding a car = one entry here + its GLB in public/models.
 *
 * NOTE: specs are approximate manufacturer figures and have not been checked
 * against a source yet.
 *
 * `rig` tells the app which parts of the GLB are which:
 *   yaw          rotation that makes the model face +Z (the plan's convention)
 *   length       real overall length in metres; the model is scaled to it,
 *                centred and put on the ground (omit if already normalised)
 *   paint/glass/headlights/taillights
 *                lists of mesh names, material names, or RegExps tested
 *                against the mesh's node name and its ancestors' names.
 *                `{ node: RegExp, material }` needs both to match, for a
 *                material the model shares between unrelated parts
 *   rims/calipers/leather
 *                same kind of list: the parts the configurator can repaint.
 *                Leave one out and that option is not offered for the car
 *   wheelParts   same kind of list: everything that spins. Parts are grouped
 *                into the four wheels by which corner of the car they sit in
 *   wheelFixed   parts that belong to a wheel but don't spin (calipers)
 *   unsteer      radians that straighten front wheels modelled turned
 *   seat         the driver's eye point for the interior view, [x, y, z] in
 *                metres from the middle of the car at ground level (+X is the
 *                car's left, +Z its nose). Omit to guess from the proportions
 *   interior     false if the model has no cabin worth sitting in
 *   nudge        metres to shift the car sideways when extras on one side
 *                (a ladder) throw its centre off
 *   wheels + wheelRadius
 *                older form: node names of four ready-made wheel groups
 *
 * Node names are as three.js loads them: spaces become `_`, and `. : [ ] /`
 * are removed.
 */
const asset = (path) => `${import.meta.env.BASE_URL}${path}`

/** Stand-in used by every car until its real model arrives. */
const PLACEHOLDER = {
  glb: asset('models/placeholder.glb'),
  credit: 'Placeholder model: Ferrari 458 Italia by vicent091036, via three.js',
  rig: {
    yaw: Math.PI,
    wheelRadius: 0.34,
    paint: ['body'],
    rims: ['rim_fl', 'rim_fr', 'rim_rl', 'rim_rr'],
    wheels: ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'],
    glass: ['glass'],
    headlights: ['lights', 'leds'],
    taillights: ['lights_red'],
  },
}

/**
 * Shared rig for the "3DWheel" family of game-style exports (Ddiaz Design,
 * Outlaw Games, vecarz): the same material and node naming on every car.
 */
const kit = (extra) => ({
  yaw: 0,
  paint: [/Paint_Material/],
  glass: [/Window(Inside)?_Material/],
  lights: [/Light(Emissive)?A_Material/],
  taillights: [/^red_glass$/i],
  wheelParts: [/3DWheel/],
  wheelFixed: [/Calliper/],
  calipers: [/CalliperGloss_Material|CalliperA_Zone_Material/],
  ...extra,
})

/** Real models, keyed by car id. Each credit is required by the model's licence. */
const MODELS = {
  'bmw-m4': {
    glb: asset('models/bmw-m4.glb'),
    credit: 'Model: "2021 BMW M4 Competition" by Ricy (ngon_3d), CC BY-NC 4.0, via Sketchfab',
    rig: {
      yaw: 0,
      length: 4.794,
      paint: ['Material_692'],
      glass: ['Material_699'],
      headlights: ['Material_161', 'Material_716'],
      taillights: ['Material_739', 'Material_740'],
      wheelParts: [/^(tire|Rim|brake_disc)/],
      wheelFixed: [/^Brake/],
      unsteer: (20 * Math.PI) / 180,
      rims: ['Material_753'],
      calipers: ['Material_773'],
      leather: ['Material_847'],
    },
  },
  'cadillac-escalade-v': {
    glb: asset('models/cadillac-escalade-v.glb'),
    credit: 'Model: "2021 Cadillac Escalade Premium" by Ddiaz Design, CC BY-NC-SA 4.0, via Sketchfab',
    rig: {
      yaw: 0,
      length: 5.382,
      paint: ['EPaint_Body_swb1'],
      glass: [/window_glass|glass_windows/],
      headlights: [/running_headlight|high_beams|running_facia|led_handles|door_led/],
      taillights: [/tail_lamp/],
      wheelParts: [/wheel/],
      rims: [{ node: /sgg_wheel/, material: 'SILVER_CHROME' }],
      seat: [0.45, 1.5, 0.3],
    },
  },
  'bmw-m8': {
    glb: asset('models/bmw-m8.glb'),
    credit: 'Model: "BMW M8 F92 Coupé Competition" by kevin (sohyalebret), CC BY 4.0, via Sketchfab',
    rig: {
      yaw: 0,
      length: 4.867,
      paint: ['m8f92_CarPaint'],
      glass: ['m8f92_glass'],
      headlights: ['m8f92_lowbeam', 'm8f92_highbeam', 'm8f92_foglight', 'm8f92_runninglight2', 'm8f92_runninglight3'],
      taillights: ['m8f92_taillight', 'm8f92_glass_red'],
      wheelParts: [/^m8f92_Wheel_/, /^m8f92_brakedisc/],
      rims: [{ node: /^m8f92_Wheel_04/, material: 'm8f92_Coloured' }],
      calipers: ['m8f92_Calliper_Color'],
      leather: ['m8f92_InteriorTillingColourZone', 'm8f92_InteriorColourZone'],
    },
  },
  'mclaren-750s': {
    glb: asset('models/mclaren-750s.glb'),
    credit: 'Model: "Mc Laren 750s" by MistHars (mistryharshik), CC BY 4.0, via Sketchfab',
    rig: {
      yaw: 0,
      length: 4.569,
      paint: ['McLaren'],
      glass: ['glass'],
      headlights: ['headights.emissions'],
      taillights: ['backights.emissions'],
      wheelParts: ['Tyres', 'Metal-brake_discs'],
      wheelFill: true,
      rims: [{ node: /^Plane031/, material: 'Metal-gray-smaller.001' }],
      calipers: [{ node: /^Plane031/, material: 'McLaren' }], // body-coloured from the factory
      interior: false, // seats only: no dashboard or steering wheel
      tints: [
        ['Tyres', { color: '#0b0b0b', roughness: 0.9 }],
        ['backights.off', { color: '#3a0000' }],
        ['side_indicators', { color: '#c26a00' }],
      ],
    },
  },
  'dodge-demon-170': {
    glb: asset('models/dodge-demon-170.glb'),
    credit: 'Model: "2018 Dodge Challenger SRT Demon" by Ddiaz Design, CC BY-NC-SA 4.0, via Sketchfab',
    rig: {
      yaw: 0,
      length: 5.017,
      paint: [/Paint_Material/],
      glass: [/Window_Material/],
      lights: [/LightA_Material/],
      taillights: ['red_glass'],
      wheelParts: [/^3DWheel/],
    },
  },
  'amg-gt-63': {
    glb: asset('models/amg-gt-63.glb'),
    credit: 'Model: "Mercedes-Benz GT 63 AMG" by Nieve5677, CC BY 4.0, via Sketchfab',
    rig: {
      yaw: Math.PI / 2,
      length: 5.054,
      paint: ['body'],
      glass: ['glass_w', 'glass11'],
      lights: ['Material_2125648775', '04_-_Default'],
      taillights: ['Red_Light.001'],
      wheelParts: [/^rims/],
      seat: [0.38, 1.12, -0.08],
      rims: [{ node: /^rims/, material: /^(black222|Chrome)$/ }],
      calipers: ['07_-_Default'],
      // This download has no colours or textures at all, so every look is set here.
      tints: [
        ['Rubber_Rough', { color: '#0c0c0c', roughness: 0.9 }],
        ['black222', { color: '#121212', metalness: 0.6, roughness: 0.35 }],
        ['Chrome', { color: '#d5d5d5', metalness: 1, roughness: 0.12 }],
        ['Iron_Clean_Distorted', { color: '#8a8a8a', metalness: 1, roughness: 0.35 }],
        ['07_-_Default', { color: '#a80f0f', roughness: 0.4 }],
        ['Red_Light.001', { color: '#7a0000', roughness: 0.3 }],
        ['Material_2125648316', { color: '#3a0000', roughness: 0.3 }],
        ['Back_light_Glass', { color: '#5a0000', opacity: 0.6 }],
        ['Material_2125648775', { color: '#e8e8e8', metalness: 0.8, roughness: 0.2 }],
        ['04_-_Default', { color: '#e8e8e8', metalness: 0.8, roughness: 0.2 }],
        [/./, { color: '#0b0b0b', roughness: 0.5 }],
      ],
    },
  },
  'maybach-s680': {
    glb: asset('models/maybach-s680.glb'),
    credit: 'Model: "2021 Mercedes-Benz S-Class Maybach" by Ddiaz Design, CC BY-NC 4.0, via Sketchfab',
    rig: {
      yaw: 0,
      length: 5.469,
      paint: ['Mphong4SG1', 'Mphong6SG1'],
      glass: ['Mphong2SG1', 'Mphong13SG1'],
      lights: ['Mphong15SG1'],
      taillights: ['Mphong3SG1'],
      wheelParts: [/^desirefx/, /Rim_Main/],
      rims: ['Mphong22SG1'],
      leather: ['Mphong18SG1'], // the quilted seat panels
      // The whole cabin is one texture sheet the download marks as see-through,
      // which washed it out and hid the steering wheel and dashboard.
      tints: [['Mphong14SG1', { opaque: true }]],
      seat: [0.4, 1.12, 0.1],
    },
  },
  'mercedes-s580': {
    glb: asset('models/mercedes-s580.glb'),
    credit: 'Model: "Mersedes-Benz s65 w222" by Black Snow (BlackSnow02), CC BY 4.0, via Sketchfab',
    rig: {
      yaw: 0,
      length: 5.25,
      paint: ['sw222_paint'],
      glass: ['sw222_glass', 'sw222_glass.007'],
      headlights: ['sw222_runninglight', 'sw222_vehiclelights_alt', 'sw222_headlight'],
      taillights: ['sw222_vehiclelights', 'sw222_taillight', 'sw222_brakelight'],
      wheelParts: ['Scene_-_Root.001', /^sw222_wheel_amg/, /^amdb11_brakedisc/],
      rims: ['sw222_main_alt_2.028'],
      calipers: ['amdb11_caliper.001'],
      leather: ['sw222_interior', 'sw222_amg_texture28'],
      seat: [0.4, 1.16, -0.02],
    },
  },
  'aston-db12': {
    glb: asset('models/aston-db12.glb'),
    credit: 'Model: "2024 Aston Martin DB12" by Ddiaz Design, CC BY-NC-SA 4.0, via Sketchfab',
    rig: {
      yaw: 0,
      length: 4.725,
      paint: [/Paint_Material/],
      glass: [/Window_Material/],
      lights: [/LightA_Material/],
      taillights: ['red_glass'],
      wheelParts: [/^3DWheel/],
      leather: [/InteriorColourZoneA|InteriorTillingColourZoneA/, 'int_Color'],
    },
  },
  'bmw-i7-m70': {
    glb: asset('models/bmw-i7-m70.glb'),
    credit: 'Model: "2023 BMW i7" by tonielpro520, CC BY 4.0, via Sketchfab',
    rig: {
      // Whole car is merged by material, so the wheels cannot be separated to spin.
      yaw: 0,
      length: 5.391,
      paint: ['M_2023_BMW_i7_Sparkling_Copper_Metallic', 'M_2023_BMW_i7_Black_Sapphire_Metallic'],
      glass: ['M_2023_BMW_i7_Windows'],
      headlights: ['M_2023_BMW_i7_DRLs'],
      taillights: ['M_2023_BMW_i7_RedMain', 'M_2023_BMW_i7_shader_brake_0'],
      leather: ['M_2023_BMW_i7_leather1'],
      seat: [0.42, 1.2, 0.05],
    },
  },
  'amg-g63': {
    glb: asset('models/amg-g63.glb'),
    credit: 'Model: "Mersedes-Benz G63 AMG" by Black Snow (BlackSnow02), CC BY 4.0, via Sketchfab',
    rig: {
      yaw: 0,
      length: 4.873,
      paint: ['bodypaint'],
      glass: ['G-class_glass'],
      headlights: ['G-class_lightled'],
      taillights: ['G-class_taillight_1'],
      wheelParts: ['Scene_-_Root.002', /^_wheel_/, /^AMG_wheels/],
      rims: ['AMG_wheels_color', 'AMG_wheels_secondcolor'],
      calipers: [{ node: /^_wheel_/, material: 'vehicle_generic_smallspecmap__PAINT_2' }],
      leather: ['leatherbmp2', 'leather_jesko2'],
      seat: [0.42, 1.5, -0.25],
    },
  },
  'defender-octa': {
    glb: asset('models/defender-octa.glb'),
    credit: 'Model: "Land Rover Defender 110" by meeww, CC BY 4.0, via Sketchfab',
    rig: {
      yaw: 0,
      length: 5.018,
      hide: ['Material.024'],
      paint: ['Material.005'],
      flake: false,
      glass: ['glass'],
      headlights: [/^front(left|right)(head|fog)?light(?!cover)/],
      taillights: [/^back(left|right)(brake)?light(?!cover)/],
      seat: [-0.4, 1.45, 0.25], // right-hand drive
      rims: [{ node: /rim|tire/, material: 'Material.001' }],
      leather: ['seat'],
    },
  },
  'bronco-raptor': {
    glb: asset('models/bronco-raptor.glb'),
    credit: 'Model: "Ford Bronco Raptor With Rooftop Tent" by Nieve5677, CC BY 4.0, via Sketchfab',
    rig: {
      // The download is one leather-textured material over everything. The GLB
      // is rebuilt (see README) with the parts sorted into their own materials.
      yaw: 0,
      length: 4.85,
      paint: ['Paint_Material'],
      glass: ['Window_Material'],
      headlights: ['LightA_Material'],
      taillights: ['red_glass'],
      wheelParts: [/^Wheel_/],
      rims: ['Rim_Material'],
      leather: ['Leather_Material'],
      nudge: 0.58, // the tent ladder hangs off the left side
      seat: [0.38, 1.36, 0.05],
    },
  },
  'land-cruiser-300': {
    glb: asset('models/land-cruiser-300.glb'),
    credit: 'Model: "2022 Toyota Land Cruiser 300 VX.R" by Ddiaz Design, CC BY-NC-SA 4.0, via Sketchfab',
    rig: {
      yaw: 0,
      length: 4.985,
      paint: ['TMI_1350010001_044'],
      glass: ['TMI_Glass_011'],
      lights: ['TMI_Light_011'],
      taillights: ['phong1'],
      wheelParts: [/^TW[1-4]$/],
      rims: ['rimMI_ChangeA_Rim_002'],
      leather: ['TMI_Cabin_Leather_A_008'],
      seat: [0.44, 1.5, 0.08],
    },
  },
  // Hypercars
  'bugatti-veyron': {
    glb: asset('models/bugatti-veyron.glb'),
    credit: 'Model: "2009 Bugatti Veyron 16.4" by Ddiaz Design, CC BY-NC-SA 4.0, via Sketchfab',
    rig: {
      yaw: 0,
      length: 4.462,
      paint: ['body'],
      glass: ['GLASS', 'lights_glass'],
      lights: ['lights_chrome'],
      taillights: ['detail_glass_red'],
      wheelParts: [/3DWheel/, /^bug_veyron_09_s_wheel/, /rotor/],
      rims: ['outer_rim', 'rim_bump_metal'],
      leather: ['CUERO'],
      seat: [0.38, 1.0, -0.05],
    },
  },
  'bugatti-veyron-ss': {
    glb: asset('models/bugatti-veyron-ss.glb'),
    credit: 'Model: "2012 Bugatti Veyron Super Sport - Patrol" by Ddiaz Design, CC BY-NC-SA 4.0, via Sketchfab',
    rig: {
      yaw: 0,
      length: 4.462,
      hide: ['Cop_Props', 'Cop_Lights', 'emiss1', 'phong9'], // patrol light bar, engine glow and the green-tinted headlight layer
      paint: ['liver'],
      glass: ['windows', 'glass_light'],
      lights: ['light_Map'],
      taillights: ['red_glass'],
      calipers: ['calipers'],
      rims: ['rims'],
      seat: [0.38, 0.95, -0.05],
    },
  },
  'bugatti-chiron-ss': {
    glb: asset('models/bugatti-chiron-ss.glb'),
    credit: 'Model: "2022 Bugatti Chiron Super Sport" by Ddiaz Design, CC BY-NC-SA 4.0, via Sketchfab',
    rig: kit({ length: 4.62, leather: ['CUERO'], seat: [0.4, 0.95, -0.05] }),
  },
  'bugatti-divo': {
    glb: asset('models/bugatti-divo.glb'),
    credit: 'Model: "2019 Bugatti Divo" by Ddiaz Design, CC BY-NC-SA 4.0, via Sketchfab',
    rig: kit({ length: 4.641, seat: [0.42, 0.97, -0.05] }),
  },
  'bugatti-lvn': {
    glb: asset('models/bugatti-lvn.glb'),
    credit: 'Model: "Bugatti - La Voiture Noire" by SINNIK, CC BY 4.0, via Sketchfab',
    rig: {
      yaw: Math.PI,
      length: 4.544,
      paint: ['Matte__FFFFFFFF__prim_env_50_spec', 'Matte__FF114182__sec_env_50_spec'],
      glass: ['Matte__80202020__env_50_spec_trans'],
      headlights: ['vehiclelights128__env_50_spec_FL', 'vehiclelights128__env_50_spec_FR'],
      taillights: ['vehiclelights128__env_50_spec_RR', 'Matte__80800000__env_50_spec_trans'],
      wheelParts: [/^lavoiturecsr2_wheel/],
    },
  },
  'bugatti-bolide': {
    glb: asset('models/bugatti-bolide.glb'),
    credit: 'Model: "Bugatti Bolide 2024 | www.vecarz.com" by vecarz, CC BY 4.0, via Sketchfab',
    rig: kit({ length: 4.756, calipers: undefined, tints: [[/3DWheel1B/, { opaque: true }]] }), // calipers are part of the wheel texture
  },
  'bugatti-tourbillon': {
    glb: asset('models/bugatti-tourbillon.glb'),
    credit: 'Model: "Bugatti Tourbillon 2026 | www.vecarz.com" by vecarz, CC BY 4.0, via Sketchfab',
    rig: kit({ length: 4.671, leather: [/InteriorTillingColourZoneA/] }),
  },
  'ssc-tuatara': {
    glb: asset('models/ssc-tuatara.glb'),
    credit: 'Model: "2019 SSC Tuatara" by Ddiaz Design, CC BY-NC-SA 4.0, via Sketchfab',
    rig: kit({ length: 4.84, taillights: ['phong1'], seat: [0.41, 0.92, 0.15] }),
  },
  'ferrari-laferrari': {
    glb: asset('models/ferrari-laferrari.glb'),
    credit: 'Model: "Ferrari Laferrari | www.vecarz.com" by vecarz, CC BY-NC-SA 4.0, via Sketchfab',
    rig: {
      yaw: 0,
      length: 4.702,
      paint: ['Body'],
      glass: ['Glasses', 'head_lights_glasses.002'],
      headlights: ['Front_headlights.001'],
      taillights: ['Rear_headlights', 'tail_lights', 'break_lights.001', 'red_light'],
      wheelParts: [/^(tread|disc|visse|rim)\.\d/],
      wheelFixed: ['Material.144', 'Material.145', 'Material.146', 'Material.147'],
      rims: [/^rim\.\d/],
      calipers: ['Material.144', 'Material.145', 'Material.146', 'Material.147'],
      seat: [0.38, 0.92, -0.05],
    },
  },
  'lambo-revuelto': {
    glb: asset('models/lambo-revuelto.glb'),
    credit: 'Model: "Lamborghini Revuelto" by Outlaw Games™, CC BY-NC 4.0, via Sketchfab',
    rig: {
      yaw: Math.PI / 2,
      length: 4.947,
      paint: ['MAT_CarpaintMain'],
      glass: ['Vetro'],
      lights: ['Light', 'Color__000000ff_001'],
      wheelParts: [/_3DWheel_/, /^t_rims/],
      wheelFill: true,
      rims: [/^t_rims/],
      leather: ['PelleNera', 'PelleArancio'],
      seat: [0.4, 0.95, -0.05],
    },
  },

  // More motorsport
  'bmw-m4-cs': {
    glb: asset('models/bmw-m4-cs.glb'),
    credit: 'Model: "BMW M4 CS G82 2021 (Sapphire Black Metallic)" by eldaaar, CC BY 4.0, via Sketchfab',
    rig: {
      yaw: 0,
      length: 4.801,
      paint: ['CSR2_CarPaint'],
      glass: ['GlassClear', 'Window', 'WindowDark'],
      lights: ['CSR2_Light'],
      taillights: ['GlassRed'],
      wheelParts: [/^CSR2_Wheel/],
      wheelFixed: [/^CSR2_Calliper/],
      rims: [/^CSR2_Wheel.*_Rim$/],
      calipers: ['CSR2_Calliper_Color'],
      leather: ['CSR2_Interior_Zone1'],
    },
  },
  'bmw-m4-gt3': {
    glb: asset('models/bmw-m4-gt3.glb'),
    credit: 'Model: "2022 BMW M4 GT3" by Ddiaz Design, CC BY-NC-SA 4.0, via Sketchfab',
    rig: kit({ length: 5.02, taillights: ['RED_GLASS'], seat: [0.42, 1.05, -0.1] }), // the wing makes the guessed eye point too high
  },
  'lambo-huracan': {
    glb: asset('models/lambo-huracan.glb'),
    credit: 'Model: "Lamborghini Huracan" by Outlaw Games™, CC BY-NC 4.0, via Sketchfab',
    rig: {
      yaw: Math.PI,
      length: 4.52,
      paint: ['Paint1Mtl'],
      glass: ['Meshpart11Mtl'],
      headlights: ['Hb1Mtl', 'Runl1Mtl'],
      taillights: ['Rright1Mtl'],
    },
  },
  'lambo-aventador': {
    glb: asset('models/lambo-aventador.glb'),
    credit: 'Model: "Lamborghini Aventador" by Outlaw Games™, CC BY-NC 4.0, via Sketchfab',
    rig: kit({ yaw: -Math.PI / 2, length: 4.943, paint: ['RED_PAINT'], taillights: ['RED_GLASS'], seat: [0.42, 0.92, -0.05] }),
  },
  'lambo-temerario': {
    glb: asset('models/lambo-temerario.glb'),
    credit: 'Model: "2025 Lamborghini Temerario" by Ddiaz Design, CC BY-NC-SA 4.0, via Sketchfab',
    rig: kit({ length: 4.706, taillights: ['RED_GLASS'] }),
  },

  // More off-road
  'lambo-urus': {
    glb: asset('models/lambo-urus.glb'),
    credit: 'Model: "2023 Lamborghini Urus Performante" by Outlaw Games™, CC BY-NC 4.0, via Sketchfab',
    rig: kit({ length: 5.137 }),
  },
}

const car = (id, collection, brand, model, specs, paint, finish) => ({
  id,
  collection,
  brand,
  model,
  specs, // { power: hp, sprint: 0–100 km/h in s, top: km/h }
  paint, // signature colour
  finish, // gloss | metallic | matte | pearl
  ...PLACEHOLDER,
  ...MODELS[id],
})

export const CARS = [
  // Motorsport
  car('bmw-m4', 'motorsport', 'BMW', 'M4 Competition Coupé', { power: 523, sprint: 3.5, top: 290 }, '#D6C619', 'gloss'),
  car('bmw-m8', 'motorsport', 'BMW', 'M8 Competition Coupé', { power: 617, sprint: 3.2, top: 305 }, '#1B2F5E', 'metallic'),
  car('mclaren-750s', 'motorsport', 'McLaren', '750S', { power: 740, sprint: 2.8, top: 332 }, '#FF6A00', 'gloss'),
  car('dodge-demon-170', 'motorsport', 'Dodge', 'Challenger SRT Demon 170', { power: 1025, sprint: 1.7, top: 346 }, '#5B2A86', 'gloss'),
  car('amg-gt-63', 'motorsport', 'Mercedes-AMG', 'GT 63 Coupé', { power: 577, sprint: 3.2, top: 315 }, '#565A5F', 'matte'),
  car('bmw-m4-cs', 'motorsport', 'BMW', 'M4 CS', { power: 550, sprint: 3.4, top: 302 }, '#0F1520', 'metallic'),
  car('bmw-m4-gt3', 'motorsport', 'BMW', 'M4 GT3', { power: 590, sprint: 3.0, top: 300 }, '#EDEEF0', 'gloss'),
  car('lambo-huracan', 'motorsport', 'Lamborghini', 'Huracán', { power: 640, sprint: 2.9, top: 325 }, '#E8B90E', 'gloss'),
  car('lambo-aventador', 'motorsport', 'Lamborghini', 'Aventador SVJ', { power: 770, sprint: 2.8, top: 350 }, '#3FA34D', 'gloss'),
  car('lambo-temerario', 'motorsport', 'Lamborghini', 'Temerario', { power: 920, sprint: 2.7, top: 343 }, '#5A6470', 'metallic'),

  // Luxury
  car('maybach-s680', 'luxury', 'Mercedes-Maybach', 'S 680', { power: 621, sprint: 4.5, top: 250 }, '#15110F', 'gloss'),
  car('mercedes-s580', 'luxury', 'Mercedes-Benz', 'S 580 4MATIC', { power: 503, sprint: 4.4, top: 250 }, '#A9AEB4', 'metallic'),
  car('cadillac-escalade-v', 'luxury', 'Cadillac', 'Escalade-V', { power: 682, sprint: 4.4, top: 200 }, '#EDEBE6', 'pearl'),
  car('aston-db12', 'luxury', 'Aston Martin', 'DB12', { power: 671, sprint: 3.6, top: 325 }, '#1C4A3A', 'metallic'),
  car('bmw-i7-m70', 'luxury', 'BMW', 'i7 M70', { power: 650, sprint: 3.7, top: 250 }, '#2B3440', 'pearl'),

  // Off-road
  car('amg-g63', 'offroad', 'Mercedes-AMG', 'G 63', { power: 577, sprint: 4.4, top: 240 }, '#4A5240', 'matte'),
  car('defender-octa', 'offroad', 'Land Rover', 'Defender OCTA', { power: 626, sprint: 4.0, top: 250 }, '#8A5A3C', 'metallic'),
  car('bronco-raptor', 'offroad', 'Ford', 'Bronco Raptor', { power: 418, sprint: 6.3, top: 180 }, '#D4581A', 'gloss'),
  car('land-cruiser-300', 'offroad', 'Toyota', 'Land Cruiser 300', { power: 409, sprint: 6.7, top: 210 }, '#D9D4C7', 'pearl'),
  car('lambo-urus', 'offroad', 'Lamborghini', 'Urus Performante', { power: 666, sprint: 3.3, top: 306 }, '#C7A100', 'pearl'),

  // Hypercar
  car('bugatti-chiron-ss', 'hypercar', 'Bugatti', 'Chiron Super Sport', { power: 1600, sprint: 2.4, top: 440 }, '#1E3F8C', 'metallic'),
  car('bugatti-tourbillon', 'hypercar', 'Bugatti', 'Tourbillon', { power: 1800, sprint: 2.0, top: 445 }, '#2A3B52', 'metallic'),
  car('bugatti-bolide', 'hypercar', 'Bugatti', 'Bolide', { power: 1600, sprint: 2.2, top: 380 }, '#1F4FA8', 'gloss'),
  car('bugatti-divo', 'hypercar', 'Bugatti', 'Divo', { power: 1500, sprint: 2.4, top: 380 }, '#8A9097', 'metallic'),
  car('bugatti-lvn', 'hypercar', 'Bugatti', 'La Voiture Noire', { power: 1500, sprint: 2.4, top: 420 }, '#0B0B0D', 'gloss'),
  car('bugatti-veyron', 'hypercar', 'Bugatti', 'Veyron 16.4', { power: 1001, sprint: 2.5, top: 407 }, '#1B2A4A', 'metallic'),
  car('bugatti-veyron-ss', 'hypercar', 'Bugatti', 'Veyron Super Sport', { power: 1200, sprint: 2.5, top: 431 }, '#EDEEF0', 'gloss'),
  car('ssc-tuatara', 'hypercar', 'SSC', 'Tuatara', { power: 1750, sprint: 2.5, top: 455 }, '#3B4048', 'metallic'),
  car('ferrari-laferrari', 'hypercar', 'Ferrari', 'LaFerrari', { power: 963, sprint: 2.4, top: 350 }, '#B5121B', 'gloss'),
  car('lambo-revuelto', 'hypercar', 'Lamborghini', 'Revuelto', { power: 1015, sprint: 2.5, top: 350 }, '#E8690C', 'gloss'),
]

export const CAR_BY_ID = Object.fromEntries(CARS.map((entry) => [entry.id, entry]))

/** The hero car: first on stage and the star of the landing film. */
export const HERO_CAR_ID = 'bmw-m4'
