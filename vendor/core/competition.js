/* Mahjong Lab: optional competition scoring, separate from upstream defaults. */
"use strict";
const BONUSES = {
    saikouisen: [30, 10, -10, -30],
    jpml: [[0,0,0,0],[12,-1,-3,-8],[8,4,-4,-8],[8,3,1,-12],[0,0,0,0]]
};
function settle(scores, preset) {
    const order = [0,1,2,3].sort((a,b)=>scores[b]-scores[a]);
    const bonus = preset === 'jpml'
        ? BONUSES.jpml[scores.filter(p=>p>30000).length] : BONUSES.saikouisen;
    const rank = [], point = [];
    for (let i=0;i<4;) {
        let j=i+1;
        while(j<4&&scores[order[j]]===scores[order[i]])j++;
        const share=bonus.slice(i,j).reduce((a,b)=>a+b,0)/(j-i);
        for(let k=i;k<j;k++){
            const id=order[k];
            rank[id]=i+1;
            const value=(scores[id]-30000)/1000+share;
            point[id]=(Math.abs(value)<.001?0:value).toFixed(1);
        }
        i=j;
    }
    return {rank,point};
}
module.exports={settle};
