// Which sounds come together in a file: the first right after Play, the others when somebody comes near what makes them.
const w = (s) => s.trim().split(/\s+/);
export const GROUPS = {
  street: w(`step_pave step_brick step_grass step_gravel land_soft land_hard door_glass_open door_glass_close door_wood_open door_wood_close door_steel_open door_steel_close
    bike_free bike_tyre bike_chain bike_motor bike_bell bike_stand bike_dock car_idle car_run car_electric diesel_idle diesel_run tyre_dry tyre_wet car_open car_close car_start car_bump car_kerb car_brake horn
    air_brake bus_door bus_kneel tram_roll tram_motor tram_brake tram_bell tram_door tram_chime walk_tick walk_wait air leaves river fountain bird wings goose squirrel crickets talk laugh breath murmur bark
    ui_click ui_open ui_close stamp gift errand_take errand_step errand_done page sit`),
  air: w('wind_fly wind_fast fly_up fly_burst fly_turn cheat'),
  inside: w(`step_tile step_wood step_carpet step_soft squeak door_slide gate_open lift_door lift_ride lift_arrive room_quiet room_air hum washer treadmill coffee dishes typing copier ball clank pool splash fire clock practice organ`),
  events: w('crowd cheer claps whistle goal_horn skates puck guitar brass alarm clapper egg film megaphone'),
};
