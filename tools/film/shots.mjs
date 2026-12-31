// World metres: x east, z SOUTH, y up. cam: [from, to], each [x, y, z, look x, look y, look z]; s: seconds; tram: [x, z, m] begins when one is so near.
// game: with the player, `cam` is a function of (u, p, yaw). The words of the menu stand on the left third: what counts is in the middle and on the right.
export const SHOTS = {
  chapel:   { hour: 8.4, day: 3, s: 7, fov: 50, cam: [[81, 3.8, -24, 80, 9, -80], [68, 5.4, -27, 82, 10, -80]] },
  bend:     { hour: 9.2, day: 3, s: 7, fov: 46, tram: [-1425, -236, 16], cam: [[-1376, 8.5, -214, -1440, 2, -248], [-1388, 8, -226, -1440, 2, -246]] },
  bridge:   { hour: 13, day: 3, s: 7, fov: 48, cam: [[-60, 5, -262, -300, 9, -210], [-100, 11, -268, -300, 8, -210]] },
  books:    { hour: 13.4, day: 3, s: 7, fov: 52, cam: [[196, 7.2, 24, 340, 24, 2], [226, 8.4, 29, 344, 28, 2]] },
  west:     { hour: 17.6, day: 3, s: 7, fov: 48, tram: [-1040, -164, 30], cam: [[-925, 8.5, -167, -1436, 14, -246], [-952, 10.5, -171, -1436, 12, -246]] },
  river:    { hour: 17.9, day: 3, s: 7, fov: 50, cam: [[640, 5, -205, 200, 10, -330], [600, 9, -215, 200, 12, -330]] },
  kenmore:  { hour: 21, day: 5, s: 7, fov: 50, cam: [[1078, 5.2, 148, 958, 17, 87], [1062, 8, 145, 954, 18, 84]] },
  avenue:   { hour: 22, day: 5, s: 7, fov: 48, cam: [[578, 8.6, 62, 262, 13, 30], [552, 9.6, 58.5, 262, 13, 30]] },
  fly:      { hour: 17.8, day: 3, s: 7, fov: 55, game: 'blandford', setup: `p.canFly=true;p.teleport(680,-222,Math.PI/2-0.16);p.takeOff();`, keys: { 0.1: ['+Space'], 1.5: ['-Space', '+KeyW'], 1.6: ['-KeyW'], 1.7: ['+KeyW'] }, lead: 3.2,
cam: `(u,p,yaw)=>{const a=yaw-0.95+u*0.75,d=6.4-u*0.8,fx=-Math.sin(yaw),fz=-Math.cos(yaw);return[p.x+Math.sin(a)*d,p.y+1.3+u*0.5,p.z+Math.cos(a)*d,p.x+fx*3+fz*0.9,p.y+0.9,p.z+fz*3-fx*0.9]}` },
};
