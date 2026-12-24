import './vendor/core.js?v=0.13.1';
import {simulate} from './simulation.js?v=0.53.0';
self.onmessage=({data})=>{
  try{self.postMessage({results:simulate(data.input,data.trials,n=>self.postMessage({n}))});}
  catch{self.postMessage({failed:true});}
};
