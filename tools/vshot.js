// Screenshots of the house preview (tools/village.html), printing every
// console message. Each argument is "x,y,yaw,pitch,dist[,hx,hy]=out.png".
//   node tools/vshot.js "1440,900,2.4,0.3,30=shots/a.png" ...
import {takePreviews} from './preview-shots.js';

await takePreviews('tools/village.html', process.argv.slice(2));
