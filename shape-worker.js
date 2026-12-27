import './vendor/core.js?v=0.13.1';
import {compareShapes} from './shape-lookahead.js?v=0.57.0';
self.onmessage=({data})=>{
  try{self.postMessage(compareShapes(data));}
  catch{self.postMessage(null);}
};
