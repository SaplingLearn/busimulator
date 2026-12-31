// Which sounds come together in a file: the first right after Play, the others when somebody comes near what makes them.
const w = (s) => s.trim().split(/\s+/);
export const GROUPS = {
  street: w(`step_heel step_sole step_toe step_fore step_wet step_pave step_brick step_grass step_gravel land_soft land_hard door_glass_open door_glass_close door_wood_open door_wood_close door_steel_open door_steel_close
    bike_free_slow bike_free bike_free_fast bike_tyre bike_brick bike_chain bike_brake bike_motor bike_bell bike_stand bike_dock car_idle car_low car_mid car_high car_skid car_electric diesel_idle diesel_run tyre_dry tyre_wet tyre_brick tyre_grass car_open car_close car_start car_stop car_squeal car_chirp car_bump car_kerb car_brake horn_bulb horn_duck horn_squeak horn_wah horn_wheeze horn_ship horn_train horn_goose horn_kazoo horn_wobble horn_fanfare
    air_brake bus_door bus_kneel tram_roll tram_motor tram_brake tram_bell tram_door tram_chime walk_tick walk_wait air leaves river fountain bird wings goose squirrel crickets talk laugh breath  bark
    ui_click ui_open ui_close stamp gift errand_take errand_step errand_done page sit rain`),
  air: w('wind_fly wind_fast fly_up fly_burst fly_turn cheat'),
  inside: w(`step_tile step_wood step_carpet step_soft squeak door_slide lift_door lift_ride lift_arrive room_quiet room_air hum washer treadmill coffee dishes typing copier ball clank pool splash fire clock practice organ`),
  events: w('crowd cheer claps whistle goal_horn skates puck guitar brass alarm clapper egg film megaphone'),
};
/** Louder or softer than made, so that all of them stand at like loudness beside each other (measured on dev/sounds.html). */
export const BALANCE = { horn_bulb: 0.7, horn_duck: 0.64, horn_squeak: 0.75, horn_wah: 1.5, horn_wheeze: 0.75, horn_ship: 1.7, horn_train: 1.6, horn_goose: 0.58, horn_kazoo: 2.1, horn_wobble: 1.9, horn_fanfare: 1.4, walk_tick: 2.5, walk_wait: 2.5, ui_click: 1.4, clapper: 3, puck: 2.5, ball: 2.5, bike_stand: 1.8, stamp: 1.2, car_bump: 2.6, egg: 1.6, clank: 1.8, bike_dock: 1.3, film: 0.45, coffee: 0.6, copier: 0.6, bus_kneel: 0.7, whistle: 0.8, tram_brake: 0.8, organ: 0.9 };
