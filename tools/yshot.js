// Screenshots of Röckelein's yards (tools/yard.html), printing errors, the
// yard's log line and what each view drew. Each argument is
// "x,y,yaw,pitch,dist[,hx,hy]=out.png"; --page picks another page.
//   node tools/yshot.js "1440,1160,2.4,0.3,30=shots/a.png" ...
import {takePreviews} from './preview-shots.js';

let page = 'tools/yard.html';
const views = [];
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--page') page = process.argv[++i];
  else views.push(process.argv[i]);
}
await takePreviews(page, views, {yard: true});
