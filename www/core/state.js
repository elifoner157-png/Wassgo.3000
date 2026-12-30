'use strict';
const state={user:null,ready:false,page:'chat',verificationId:'',phone:'',sending:false,notice:'',listener:null,epoch:0,active:null,peer:null};
const fresh=()=>({notes:[],memory:[],log:[],pet:'🐱',quiet:false,aliases:{},pins:[],name:'',assistantName:'Nova',voice:true,greetOnOpen:true,voiceCommandEngine:'local',voiceInputSource:'mic',voiceInputProfile:'quiet',voiceCalibrations:{},theme:'gold',mood:'',status:''});
let data=fresh();
function loadData(){try{const key=state.user?'wg:'+state.user.uid:'wg';const raw=JSON.parse(localStorage.getItem(key)||'{}');data={...fresh(),...raw};for(const k of ['notes','memory','log'])if(!Array.isArray(data[k]))data[k]=[];if(!Array.isArray(data.pins))data.pins=[];data.aliases=Object.assign(Object.create(null),data.aliases&&typeof data.aliases==='object'&&!Array.isArray(data.aliases)?data.aliases:{});if(!['🐱','🐶','👤'].includes(data.pet))data.pet='🐱';}catch{data=fresh()}}
function save(){try{localStorage.setItem(state.user?'wg:'+state.user.uid:'wg',JSON.stringify(data))}catch(e){error('Cihaz depolaması kullanılamıyor.')}}
