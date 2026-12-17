'use strict';
const assert=require('node:assert/strict'),Mood=require('./mood');
const red=[255,0,0],blue=[0,0,255],green=[0,255,0];
const pair=[red,blue],trio=[red,green,blue];
const frame=(t,stops=pair,style)=>Array.from({length:25},(_,i)=>Mood.colour(i,stops,t,style));
const solid=c=>Array(25).fill(c);
assert.deepEqual(frame(.25),solid(red));
assert.equal(frame(.30).filter(c=>c[2]===255).length,2);
assert.equal(frame(.30).filter(c=>c[0]===255).length,23);
assert.deepEqual(frame(1),solid(blue));
assert.deepEqual(frame(.5,trio),solid(green));
assert.deepEqual(frame(.55,trio),solid(green));
assert.deepEqual(frame(1,trio),solid(blue));
assert.deepEqual(frame(.7,[red]),solid(red));
assert.deepEqual(frame(0,trio,'Split'),frame(1,trio,'Split'));
assert.equal(new Set(frame(.3,trio,'Split')).size,3);
assert.deepEqual(frame(.625,pair,'Blend'),solid([128,0,128]));
for(let i=0;i<25;i++){
  const mirror=i-(i%5)+4-i%5;
  let previous=0;
  for(let n=0;n<=300;n++){
    const c=Mood.colour(i,pair,n/300);
    assert.deepEqual(c,Mood.colour(mirror,pair,n/300));
    assert(c[2]>=previous);
    previous=c[2];
  }
}
assert.equal(Mood.advance(.3,300,300,true),.3);
assert.equal(Mood.advance(.3,30,300,false),.4);
assert.equal(Mood.advance(.3,300,300,false),1);
console.log('Colour dwell, mirror pairs, split, blend, hold and three-colour transitions passed');
