import fs from 'node:fs';
import zlib from 'node:zlib';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const src=n=>import(pathToFileURL(process.cwd()+'/src/'+n+'.mjs'))
const {CityEngine,STEP_SECONDS:dt}=await src('engine')
const {visualState}=await src('visual-state')
const {sensorPose}=await src('sensors')
const {rigMotion}=await src('domain')
const {forward}=await src('math')
const [dir,out]=process.argv.slice(2)
let log=zlib.gunzipSync(fs.readFileSync(dir+'/trace.jsonl.gz')).toString().trim().split('\n').map(s=>JSON.parse(s))
const end=log.pop()
const rec=JSON.parse(fs.readFileSync(dir+'/result.json')), goal=rec.result
const sensors=[{id:'front',type:'rgb',height:.66,forward:.25,fov:86},{id:'depth',type:'depth',height:.66,forward:.25,fov:86},
    {id:'scan',type:'lidar',height:.55,fov:240,range:35,rays:361},{id:'imu',type:'imu',rateHz:20,latencyMs:0,exact:true},
    {id:'gps',type:'gps',rateHz:20,latencyMs:0,exact:true}]
const engine=new CityEngine({episodeId:goal.episode_id,robotId:goal.robot_id,seed:rec.seed,sensors})
fs.mkdirSync(out,{recursive:true})
const sf=fs.openSync(out+'/states.jsonl','w')
function write(f,v){fs.writeSync(f,JSON.stringify(v)+'\n')}
let maxDev=0,maxAngle=0
function emitPose(idx) {
 const p=engine.player, rgb=engine.sensors.find(s=>s.type==='rgb')
 const rig=rigMotion(p,engine.time,engine.domain,engine.world.surfaceAt,engine.world.bounds)
 const pose=sensorPose(p,rgb,rig),f=forward(pose.yaw)
 const camera={eye:[pose.x,pose.y,pose.z],target:[pose.x+f[0]*4,pose.y+Math.tan(pose.pitch)*4,pose.z+f[1]*4],fov:rgb.fov,far:160}
 write(sf,visualState(engine,camera))
}
for(const [i,row] of log.entries()){
 const p=engine.player
 maxDev=Math.max(maxDev,Math.hypot(row.ego.x-p.x,row.ego.z-p.z))
 maxAngle=Math.max(maxAngle,Math.abs(Math.atan2(Math.sin(row.ego.yaw-p.yaw),Math.cos(row.ego.yaw-p.yaw))))
 if(i===0)console.log('start',row.sim_s, engine.time, p.x,p.z,engine.world.episode.id,engine.domain.id,engine.actors.length)
 assert.equal(row.step,i+1)
 emitPose(i)

 engine.advanceSteps(row.action,2)
}
emitPose(log.length)
fs.closeSync(sf)
const snap=engine.snapshot()
const summary={episode:goal.episode_id,seed:rec.seed,dt,maxDev,maxAngle,steps:log.length,ticks:engine.ticks,status:snap.status,reason:snap.reason,score:snap.score,recorded:goal.score,time:engine.time,x:engine.player.x,z:engine.player.z}
console.log(summary)
assert.equal(end.sim_tick,engine.ticks)
assert.equal(snap.reason,goal.reason)
assert.equal(log.length,goal.steps)
assert.equal(goal.success,true)
assert.ok(maxDev<.0001&&maxAngle<.0001)
fs.writeFileSync(out+'/verified.json',JSON.stringify(summary,null,2))
