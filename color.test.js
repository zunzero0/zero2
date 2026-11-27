import test from 'node:test';
import assert from 'node:assert/strict';
import {describeColor,sample,whiteBalance} from './color.js';
test('기본 색·무채색·명도 이름',()=>{
  for(const [rgb,name] of [[[255,0,0],'빨간색'],[[0,255,0],'초록색'],[[0,0,255],'파란색'],[[255,255,0],'노란색'],[[255,255,255],'흰색'],[[0,0,0],'검은색'],[[128,128,128],'회색'],[[210,190,235],'연한 보라색'],[[0,0,85],'남색']])assert.equal(describeColor(rgb).name,name);
});
test('대표색은 주변 밝은 이상치에 영향이 적음',()=>{const pixels=new Uint8ClampedArray(9*4);for(let i=0;i<9;i++)pixels.set(i===4?[255,255,255,255]:[100,130,180,255],i*4);assert.deepEqual(sample(pixels,3,3,1,1).rgb,[100,130,180]);});
test('이미지 가장자리·투명 영역',()=>{assert.deepEqual(sample(new Uint8ClampedArray([130,140,150,255]),1,1,0,0).raw,[130,140,150]);assert.throws(()=>sample(new Uint8ClampedArray(4),1,1,0,0),/투명/);});
test('흰색 기준으로 따뜻한 조명 보정 및 제한',()=>{const gains=whiteBalance([220,180,150]);const corrected=sample(new Uint8ClampedArray([220,180,150,255]),1,1,0,0,gains);assert.equal(new Set(corrected.rgb).size,1);assert.throws(()=>whiteBalance([255,255,255]),/밝/);assert.throws(()=>whiteBalance([20,20,20]),/어둡/);assert.throws(()=>whiteBalance([245,60,60]),/범위/);});
test('촬영 환경 안내와 보정값 범위 제한',()=>{assert.match(sample(new Uint8ClampedArray([12,12,12,255]),1,1,0,0).warnings.join(''),/어두운/);assert.match(sample(new Uint8ClampedArray([255,255,255,255]),1,1,0,0).warnings.join(''),/반사광/);assert.deepEqual(sample(new Uint8ClampedArray([200,100,50,255]),1,1,0,0,[2,1,1]).rgb,[255,100,50]);});

