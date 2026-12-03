const radians=Math.PI/180,f=Math.fround;
export const wrapAngle=a=>((a+180)%360+360)%360-180;
// Retail USA Rev 2, func_8008F6E4. Straight-flight branch only.
// Fields: yaw +14, pitch +18, bank +1C, speed +9C; degrees and world units.
// 8008FFFC..8009004C: stick /100, threshold .2, gain 1.4 *70.
// 80090248..80090288: temporary bank smoothing .2 and yaw coupling /5.
// 80090444..80090650: vertical input gain -1.4*25, neutral bias -1, .2 response.
// 800908FC..80090994: shortest-angle delta *5*elapsedSeconds.
export function stepFlight(state,input,dt,clearance=84){
 const x=input.x*.8,y=-input.y*.8;
 const desiredBank=Math.abs(x)>.2?x*1.4*70:0;
 const temporaryBank=f(state.bank+f(f(desiredBank-state.bank)*.2));
 let pitchRate=(Math.abs(y)>.2?-y*1.4*25:0)-1;
 if(state.pitch< -10||state.pitch>10)pitchRate-=state.pitch;
 let temporaryPitch=f(state.pitch+f(pitchRate*.2));
 // Native ground/ceiling avoidance in the normal flight state.
 if(clearance<25){const floor=clearance<10?80:120*(1-clearance/25)**2-40;if(temporaryPitch<floor)temporaryPitch=floor;}
 if(clearance>125){const ceiling=clearance>200?-80:40-120*((clearance-125)/75)**2;if(temporaryPitch>ceiling)temporaryPitch=ceiling;}
 const temporaryYaw=f(state.yaw-temporaryBank/5);
 state.yaw=wrapAngle(f(state.yaw+f(wrapAngle(temporaryYaw-state.yaw)*5*dt)));
 state.pitch=wrapAngle(f(state.pitch+f(wrapAngle(temporaryPitch-state.pitch)*5*dt)));
 state.bank=wrapAngle(f(state.bank+f(wrapAngle(temporaryBank-state.bank)*5*dt)));
 // 80090998..800909E0 snaps tiny angles to zero.
 for(const k of ['yaw','pitch','bank'])if(state[k]>-.1&&state[k]<.1)state[k]=0;
 // Native base 120, two brake inputs -25 each, boost +70 (8008FC58..8008FD48).
 state.speed=120+(input.boost?70:0)-(input.brake?50:0);
 // Translation uses the pre-update orientation, as the retail routine does.
 const yaw=state.motionYaw??state.yaw,pitch=state.motionPitch??state.pitch;
 const distance=state.speed*dt,cp=Math.cos(pitch*radians);
 state.position[0]=f(state.position[0]-Math.sin(yaw*radians)*cp*distance);
 state.position[1]=f(state.position[1]+Math.cos(yaw*radians)*cp*distance);
 state.position[2]=f(state.position[2]+Math.sin(pitch*radians)*distance);
 state.motionYaw=state.yaw;state.motionPitch=state.pitch;
 return state;
}
