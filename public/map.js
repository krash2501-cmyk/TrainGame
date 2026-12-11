// Board coordinates are independent of the painted background.
export const cities = {31:'San Francisco',13:'Sacramento',35:'Stockton',17:'Truckee',19:'Reno',29:'Carson City'}
export const points = Array.from({length:50},(_,i)=>({
 x:115+i%10*112+(Math.floor(i/10)%2?20:0),
 y:85+Math.floor(i/10)*127+Math.round(12*Math.sin(i*7)),
 name:cities[i]
}))
points[31].x=181
points[13].y=265
points[35].y=505
export function adjacent(a,b){
 return [a,b].every(i=>Number.isInteger(i)&&points[i]) &&
 Math.max(Math.abs(a%10-b%10),Math.abs(Math.floor(a/10)-Math.floor(b/10)))===1
}
export const edge=(a,b)=>[Math.min(a,b),Math.max(a,b)].join('-')
