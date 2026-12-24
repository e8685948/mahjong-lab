import './vendor/core.js?v=0.13.1';
import {futureLines,describeFuture} from './future-lines.js?v=0.49.0';
self.onmessage=({data})=>{
  for(const input of data){
    try{self.postMessage({lines:futureLines(input).map(describeFuture)});}
    catch{self.postMessage({failed:true});}
  }
};
