import { INTERIOR_DESIGNS } from './campus-interior-designs.js'
import { createInteriorKit } from './campus-interior-kit.js'

// All fixtures are real geometry and all labelled targets open the current room's actual service.
// Shared primitive kit, distinct physical layout and use-specific objects per room.
const L=Math.PI/2,R=-Math.PI/2
const BUILDERS={
 portal(k){
  const {M,box,board,counter,bench,pot,photoFrame}=k
  board('校园总览屏',0,2.42,-5.47,6.6,2.30,0,'screen')
  counter('信息服务台',0,-2.72,3.55)
  board('校园资讯墙',-4.7,2.35,-1.17,3.35,1.28,L,'paper',['校园动态','校园服务','资讯通知'])
  photoFrame(4.7,2.52,-1,3.4,1.95,R,'/images/campus-v2.webp')
  for(const s of [-1,1]){
   bench(s*3.3,1.9,1.65,.69);pot(s*4.25,3.45,.28)
   box(M.wood,s*3.8,.51,-4.45,1.4,1.02,.7)
  }
 },
 activity(k){
  const {M,box,board,counter,chair,bench,pot,dbox,softShadow}=k
  box(M.wood,0,.19,-4.36,8,.38,2.55)
  box(M.accent,0,.42,-3.1,7.9,.09,.14)
  board('日历屏',0,2.46,-5.45,5,2.18,0,'screen',['活动列表','报名与签到','社团活动'])
  board('活动海报墙',-4.69,2.52,-1.7,3.25,1.65,L,'art',['志愿服务','社团活动','运动与演出'],'活动海报')
  counter('报名台',3.35,-1.94,1.63,M.accent)
  for(const s of [-1,1]){
   for(const z of [-.10,1.05,2.2]){chair(s*2.64,z);chair(s*3.42,z)}
   bench(s*4.1,4.15,1.22,.51,M.wood);softShadow(s*3.14,2.2,2.20,3.50)
  }
  pot(4.38,-4.62)
  for(let i=0;i<5;i++)dbox([0xc78555,0x5d8d92,0xe4bf75][i%3],-3.7+i*.18,.47,-3.40,.095,.075,.24,0,false)
 },
 idle(k){
  const {M,box,board,tag,hit,sideShelf,backLockers,desk,book,pot,round,cylinder}=k
  backLockers(4,3,2)
  tag('交换柜',2,3.03,-5.13,2.68,.44);hit('交换柜',2,1.43,-5.26,3.62,2.73,.63)
  board('价格牌',-2.15,2.4,-5.46,3.9,1.93,0,'paper',['物品浏览','交换需求','交接指引'],'交换信息牌（示意）')
  for(const z of [-3.7,-1.7,.3,2.3])sideShelf(-1,z,'boxes')
  tag('展示架',-3.90,3.0,.15,2.12,.40,L);hit('展示架',-4.18,1.68,.15,.65,3.10,6.2)
  for(const z of [-.4,2.1]){
   desk(3.35,z,1.75,1.05,M.wood)
   box(0x788e9f,3.02,1.03,z,.44,.4,.33,0,false);round(0xb68d59,3.57,1.02,z,.36,.36,.33)
   book(3.72,.86,z+.34,0x788e76);cylinder(M.accent,3.28,.98,z+.29,.12,.28,16,false)
  }
  pot(-4.15,4.25)
 },
 lost(k){
  const {M,board,tag,hit,counter,monitor,sideShelf,bench,pot,dbox}=k
  backLockersSafe(k)
  tag('招领柜',0,3.04,-5.13,4.3,.47);hit('招领柜',0,1.42,-5.26,6.42,2.67,.61)
  board('定位屏',-4.69,2.50,-1.3,3.35,1.55,L,'screen',['物品线索','地点信息','认领入口'],'遗失物品线索')
  counter('登记台',0,-2.66,3.05,M.accent);monitor(.8,-2.63)
  for(const z of [-3.35,-1.33,.69,2.71])sideShelf(1,z,'boxes')
  bench(-3.3,2.48,1.82,.68);bench(-3.3,1.12,1.82,.68);pot(4.3,4.35)
  for(let i=0;i<4;i++)dbox(M.paper,-.75+i*.27,1.07,-2.55,.20,.024,.33,0,false)
 },
 qa(k){
  const {M,board,counter,tableRound,chair,book,pot,dbox}=k
  board('问题墙',0,2.45,-5.44,6.2,2.28,0,'paper',['课程问题','经验交流','同伴互助'])
  board('便签板',4.69,2.41,-1.2,3.35,1.45,R,'paper',['记录问题','补充讨论','梳理答案'])
  counter('回答台',0,-2.76,2.18,M.wood)
  for(const s of [-1,1])for(const z of [-.5,2.22]){
   tableRound(s*3.38,z,.82);chair(s*3.35,z+.91);chair(s*3.35,z-.91,Math.PI)
   book(s*3.24,.85,z,0x99a683);dbox(M.paper,s*3.56,.84,z+.14,.28,.018,.30,0,false)
  }
  for(let i=0;i<9;i++)dbox([0xe0bc75,0x83a69b,0xcb8f78][i%3],-4.82,2.14+(i%3)*.32,-2.7+Math.floor(i/3)*.52,.035,.25,.35,0,false)
  pot(-4.24,4.12)
 },
 square(k){
  const {M,board,tag,hit,photoFrame,bench,desk,pot}=k
  board('动态屏',0,2.49,-5.45,6.50,2.31,0,'screen',['校园动态','分享瞬间','评论互动'])
  photoFrame(-4.72,2.51,-3.16,2.36,1.39,L,'/images/generated-social-campus.webp')
  photoFrame(-4.72,2.51,-.3,2.36,1.39,L,'/images/campus-v2.webp')
  tag('图片墙',-4.63,3.4,-1.75,2.18,.4,L);hit('图片墙',-4.64,2.5,-1.75,5.25,1.56,.18,L)
  board('互动展示区',4.7,2.45,-1.45,3.35,1.58,R,'art',['校园瞬间','主题分享','互动交流'],'校园媒体展示')
  for(const s of [-1,1]){
   bench(s*3.22,1.43,1.75,.72);bench(s*3.22,3.21,1.75,.72,M.wood)
   desk(s*3.30,-.15,1.56,.75,M.wood);pot(s*4.31,4.45)
  }
 },
 drawgame(k){
  const {M,box,board,desk,chair,pot,cylinder,dbox}=k
  board('多人画板',0,2.47,-5.47,6.64,2.38,0,'art',['画画','猜词','轮流创作'],'创意画板 · 示例')
  board('回合计时屏',4.69,2.62,-1.6,2.95,1.43,R,'screen',['准备开局','回合计时','真实房间'],'等待加入游戏')
  board('作品墙',-4.69,2.56,-1.5,3.2,1.68,L,'art',['作品展示','猜词回合','灵感记录'],'画室作品墙')
  for(const side of [-1,1])for(const z of [-2.0,.85]){
   const x=side*3.25
   desk(x,z,1.72,.82,M.wood)
   box(M.wood,x,1.39,z-.20,1.13,1.06,.09);box(M.paper,x,1.41,z-.14,.95,.87,.035)
   for(const ss of [-1,1])box(M.wood,x+ss*.45,1.18,z-.24,.075,.89,.09)
   box(M.wood,x,1.02,z-.13,1.24,.07,.20,0,false)
   cylinder(M.accent,x+.64,.98,z+.17,.103,.26,12,false)
   for(let n=0;n<3;n++)dbox([0xc98054,0x648e8b,0xa38da7][n],x+.63+(n-1)*.055,1.16,z+.17,.025,.23,.025,0,false)
   chair(x,z+.92)
  }
  pot(4.25,4.55)
 },
 notice(k){
  const {M,board,bench,pot,desk,monitor,dbox}=k
  board('公告栏',0,2.45,-5.44,6.65,2.37,0,'paper',['教务通知','奖助信息','校园公告'],'校园公告 · 分类检索')
  board('通知屏',-4.69,2.48,-1.15,3.38,1.64,L,'screen',['通知列表','最新内容','详情查看'])
  board('重点灯箱',4.68,2.42,-1.45,3.1,1.55,R,'paper',['重点公告','信息检索','校内通知'],'重点信息入口')
  for(const s of [-1,1]){bench(s*3.3,2.45,2.04,.73);bench(s*3.3,.97,2.04,.73,M.wood);pot(s*4.32,4.5)}
  desk(0,-3.32,1.55,.79,M.trim);monitor(0,-3.30)
  for(let i=0;i<4;i++)dbox(M.paper,-1.8+i*1.2,1.21,-5.54,.77,.64,.042,0,false)
 },
 message(k){
  const {M,board,counter,monitor,box,tag,hit,desk,chair,pot,dbox,cylinder}=k
  board('会话屏',0,2.53,-5.47,6.65,2.30,0,'screen',['会话列表','私信与群聊','系统通知'])
  counter('消息终端',0,-2.7,2.64)
  for(const s of [-1,1])for(const z of [-.45,2.16]){
   const x=s*3.34
   desk(x,z,1.68,.92,M.trim);monitor(x,z-.18,null,'screen',0,.91);chair(x,z+.84)
   box(M.cloth,s*2.38,1.46,z,.115,1.71,1.35);box(M.cloth,s*4.25,1.46,z,.115,1.71,1.35)
   for(let j=0;j<6;j++)dbox(M.metal,s*2.31,1.53,z-.51+j*.20,.016,.94,.026,0,false)
  }
  cylinder(M.metal,4.03,1.38,-3.78,.055,2.76,12,false);box(M.light,4.03,2.82,-3.78,.25,.24,.25,0,false)
  tag('未读灯',3.97,2.45,-3.51,1.73,.38);hit('未读灯',4.03,2.7,-3.78,.38,.48,.38);pot(-4.28,4.45)
 },
 aichat(k){
  const {M,board,chair,round,counter,monitor,box,dbox,cylinder,pot}=k
  board('助手屏',0,2.5,-5.45,6.75,2.35,0,'screen',['提出疑问','梳理思路','继续追问'],'AI 学习助手')
  board('问题卡',-4.69,2.48,-1.53,3.3,1.60,L,'paper',['学习方法','知识概念','学习计划'],'灵感问题卡')
  counter('对话终端',0,-2.65,2.74)
  for(const s of [-1,1])for(const z of [-.3,2.20]){
   const x=s*3.37
   round(M.trim,x,.81,z,1.86,.105,.96,0,.045)
   for(const y of [-.6,.6])box(M.metal,x+y,.38,z,.072,.74,.42,0,false)
   monitor(x,z-.14,null,'screen',0,1.07);chair(x,z+.83)
   cylinder(M.metal,x+.64,1.02,z+.05,.035,.39,10,false);box(M.light,x+.64,1.24,z+.05,.22,.055,.17,0,false)
   dbox(M.paper,x-.57,.88,z+.18,.29,.016,.34,0,false)
  }
  pot(4.25,4.35)
 },
 code(k){
  const {M,board,desk,chair,monitor,tag,hit,box,dbox}=k
  board('结果屏',0,2.48,-5.45,6.60,2.31,0,'screen',['错误定位','修复建议','结果查看'],'代码检查结果入口')
  board('代码屏',-4.69,2.48,-1.55,3.30,1.66,L,'code',['输入代码'],'示例代码工作流')
  for(const side of [-1,1])for(const z of [-.55,2.07]){
   const x=side*3.39
   desk(x,z,1.79,1.03,M.trim)
   monitor(x-.48,z-.18,null,'screen',-.12,.83);monitor(x+.48,z-.18,null,'screen',.12,.83)
   chair(x,z+.85);box(M.screen,x,.87,z+.23,.57,.045,.21,0,false)
   for(let j=0;j<8;j++)dbox(0x9eb7c0,x-.23+j*.065,.897,z+.23,.043,.016,.14,0,false)
   box(M.screen,x+.66,.41,z-.08,.26,.68,.48,0,false)
  }
  desk(0,-2.95,2.7,1.02,M.trim)
  monitor(-.58,-3.02,'双屏工作站','code',-.10,.97);monitor(.58,-3.02,'双屏工作站','screen',.10,.97)
  tag('双屏工作站',0,.61,-2.41,2.16,.37);hit('双屏工作站',0,.88,-2.95,2.73,1.3,1.01)
  for(const z of [-3.85,-2.8]){
   box(M.screen,4.68,1.48,z,.46,2.85,.93)
   for(let n=0;n<7;n++){dbox(M.light,4.40,.37+n*.33,z,.022,.075,.53,0,false);dbox(M.metal,4.38,.43+n*.33,z,.036,.045,.53,0,false)}
  }
 },
 wrong(k){
  const {M,board,counter,sideShelf,desk,chair,book,pot,dbox}=k
  board('进度板',0,2.48,-5.44,6.6,2.30,0,'paper',['待复习','复习中','知识巩固'],'复习分类面板')
  board('错题卡',-4.69,2.47,-1.4,3.25,1.51,L,'paper',['知识点','错因分类','复习记录'],'错题卡片墙')
  counter('复习桌',0,-2.74,2.72,M.wood)
  for(const z of [-3.42,-1.42,.58,2.58])sideShelf(1,z,'cards')
  for(const z of [-.12,2.5]){
   desk(-3.36,z,1.83,.92,M.wood);chair(-3.36,z+.86);book(-3.58,.87,z-.05,0xab86a3)
   for(let i=0;i<4;i++)dbox([0xb37e99,0xd9bf8b,0x789d90][i%3],-3.17+i*.14,.88,z+.17,.13,.025,.25,0,false)
  }
  pot(-4.30,4.42)
 },
}
function backLockersSafe(k){k.backLockers(7,3,0)}
export function buildFunctionalRoom(art,service){
 const design=INTERIOR_DESIGNS[service.id]
 if(!design||!BUILDERS[service.id])throw new Error('Unknown campus interior '+service.id)
 const kit=createInteriorKit(art,service,design)
 BUILDERS[service.id](kit)
 return kit.finish()
}
