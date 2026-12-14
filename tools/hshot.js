// Screenshots of the house preview (tools/houses.html), printing every
// console message. Each argument is "x,y,yaw,pitch,dist[,hx,hy]=out.png".
//   node tools/hshot.js "1440,900,2.4,0.3,30=shots/a.png" ...
import {takePreviews} from './preview-shots.js';

await takePreviews('tools/houses.html', process.argv.slice(2));
