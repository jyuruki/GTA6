import test from 'node:test';import assert from 'node:assert/strict';import {damageVehicle} from '../damage.js';
test('localized progressive damage',()=>{const v={a:0,damaged:0};damageVehicle(v,25,0,1);assert(v.crush[0]>0);assert.equal(v.crush[1],0);const old=v.crush[0];damageVehicle(v,25,0,1);assert(v.crush[0]>old);damageVehicle(v,20,1,0);assert(v.crush[2]>0);assert.equal(v.crush[3],0);});
