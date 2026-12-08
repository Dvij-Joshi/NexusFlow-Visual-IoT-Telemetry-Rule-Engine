const crypto = require('node:crypto');
const { promisify } = require('node:util');
const mongoose = require('mongoose');
const express = require('express');

const scrypt = promisify(crypto.scrypt);
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
const token = () => crypto.randomBytes(32).toString('hex');
const normalize = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
const validEmail = email => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const Member = mongoose.model('FactoryMember', new mongoose.Schema({
  email: {type:String, unique:true, required:true}, password: String, salt: String,
  ingestionHash: String,
}));
const Session = mongoose.model('FactorySession', new mongoose.Schema({
  _id:String, email:String, factoryId:String, expires:{type:Date, expires:0},
}));
const Attempt = mongoose.model('FactoryAuthAttempt', new mongoose.Schema({
  _id:String, count:Number, expires:{type:Date, expires:0},
}));
const models = [Member, Session, Attempt];
const production = process.env.NODE_ENV === 'production';
const cookie = production ? '__Host-nexus_session' : 'nexus_session';
const cookieOptions = {httpOnly:true, secure:production, sameSite:'strict', path:'/'};
const sessionAge = 8 * 3600000;
const hashPassword = (value,salt) => scrypt(value,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024});
function sessionId(headers) {
  const raw = (headers.cookie || '').split(';').map(v=>v.trim()).find(v=>v.startsWith(cookie+'='))?.slice(cookie.length+1);
  return raw && /^[a-f0-9]{64}$/.test(raw) ? digest(raw) : null;
}
async function lookup(headers) {
  const id=sessionId(headers);
  return id ? Session.findOne({_id:id,factoryId:{$type:'string'},expires:{$gt:new Date()}}).lean() : null;
}
function allowedOrigin(origin) {
  const configured = process.env.CLIENT_URL;
  return Boolean(origin && (origin===configured || (!production && /^http:\/\/(localhost|127\.0\.0\.1):(5173|4182)$/.test(origin))));
}
function ingestion(req) {
  return req.method==='POST' && /^\/(?:ingest|telemetry(?:\/ingest|\/batch)?)\/?$/.test(req.path) &&
    /^Bearer [a-f0-9]{64}$/.test(req.get('authorization')||'');
}
function protectWrites(req,res,next) {
  if(['GET','HEAD','OPTIONS'].includes(req.method) || ingestion(req)) return next();
  if(req.get('X-Nexus-Request')!=='1' || !allowedOrigin(req.get('origin'))) return res.status(403).json({error:'Request origin rejected.'});
  next();
}
const wrap = fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next);
const guard = wrap(async(req,res,next)=>{
  if(ingestion(req)){
    const member=await Member.findOne({ingestionHash:digest(req.get('authorization').slice(7))}).select('_id').lean();
    if(member){req.factoryId=String(member._id);return next();}
  }else{
    const session=await lookup(req.headers);
    if(session){req.factoryId=session.factoryId;return next();}
  }
  res.status(401).json({error:'Sign in to your factory.'});
});
async function limited(key,limit) {
  const windowMs=15*60000, slot=Math.floor(Date.now()/windowMs);
  const row=await Attempt.findByIdAndUpdate(digest(slot+'|'+key),{$inc:{count:1},$setOnInsert:{expires:new Date((slot+1)*windowMs)}},{upsert:true,new:true});
  return row.count>limit;
}
function authRouter(revokeSocket) {
  const router=express.Router();
  router.use((req,res,next)=>{res.set('Cache-Control','no-store');next();});
  router.get('/session',wrap(async(req,res)=>{
    const session=await lookup(req.headers);
    res.json({email:session?.email || null});
  }));
  router.post('/logout',wrap(async(req,res)=>{
    const id=sessionId(req.headers);
    if(id){await Session.deleteOne({_id:id});revokeSocket(id);}
    res.clearCookie(cookie,cookieOptions).sendStatus(204);
  }));
  router.post(['/login','/register'],wrap(async(req,res)=>{
    const email=normalize(req.body?.email), password=req.body?.password;
    if(await limited('ip:'+req.ip,60)) return res.status(429).json({error:'Too many attempts. Try again in 15 minutes.'});
    if(!validEmail(email)||typeof password!=='string'||password.length>256) return res.status(400).json({error:'Check your email and password.'});
    if(await limited('email:'+email,12)) return res.status(429).json({error:'Too many attempts. Try again in 15 minutes.'});
    let member;
    if(req.path==='/register'){
      if(password.length<15) return res.status(400).json({error:'Use at least 15 characters for your password.'});
      const salt=token(), hash=await hashPassword(password,salt);
      try{
        member=await Member.findOneAndUpdate({email,password:{$exists:false}},
          {$set:{password:hash.toString('hex'),salt}}, {upsert:true,new:true});
      }catch(error){
        if(error.code===11000)return res.status(409).json({error:'Unable to register with this email. Try signing in.'});
        throw error;
      }
    }else{
      member=await Member.findOne({email}).lean();
      const hash=await hashPassword(password,member?.salt || 'unregistered-factory-account');
      if(!member?.password || !crypto.timingSafeEqual(hash,Buffer.from(member.password,'hex'))) return res.status(401).json({error:'Email or password is incorrect.'});
    }
    const raw=token();
    await Session.create({_id:digest(raw),email,factoryId:String(member._id),expires:new Date(Date.now()+sessionAge)});
    res.cookie(cookie,raw,{...cookieOptions,maxAge:sessionAge}).json({email});
  }));
  router.post('/ingestion-key',guard,wrap(async(req,res)=>{
    const key=token();
    await Member.updateOne({_id:req.factoryId},{$set:{ingestionHash:digest(key)}});
    res.json({key});
  }));
  return router;
}
module.exports={models,authRouter,guard,protectWrites,lookup,allowedOrigin};
