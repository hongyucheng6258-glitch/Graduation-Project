// Distinct service spaces.  Each station is a clearly labelled entrance to that
// room's existing 2D service, never a fabricated backend operation or live statistic.
export const INTERIOR_DESIGNS=Object.freeze({
  portal:{title:'校园信息大厅',style:'atrium',wall:0xf2eee3,accent:0x305b67,floor:'stone',tone:0xe2dacc,key:0xffdfad,
    stations:['校园总览屏','信息服务台','校园资讯墙'],board:'一站了解梧桐校园',cards:['校园动态','校园服务','学习与交流'],layout:'information-island'},
  activity:{title:'活动策划室',style:'events',wall:0xf1e5d9,accent:0xa96641,floor:'wood',tone:0xe8c9aa,key:0xffdca7,
    stations:['活动海报墙','日历屏','报名台'],board:'校园活动 · 一起参与',cards:['浏览活动','报名与签到','社团与志愿'],layout:'stage-and-registration'},
  idle:{title:'校园交换站',style:'retail',wall:0xeaece3,accent:0x427567,floor:'stone',tone:0xe4ddd0,key:0xffe8bc,
    stations:['展示架','价格牌','交换柜'],board:'让闲置，遇见新主人',cards:['浏览闲置','发布交换','预约交接'],layout:'display-and-lockers'},
  lost:{title:'物品服务台',style:'service',wall:0xf4eee0,accent:0xb37c39,floor:'stone',tone:0xe8d9bf,key:0xffe0ae,
    stations:['登记台','定位屏','招领柜'],board:'物品登记与认领',cards:['登记遗失','浏览招领','提交认领'],layout:'reception-and-tagged-lockers'},
  qa:{title:'讨论空间',style:'seminar',wall:0xecede2,accent:0x3e7066,floor:'wood',tone:0xe2ca9d,key:0xffe5b8,
    stations:['问题墙','回答台','便签板'],board:'讨论从一个问题开始',cards:['发起提问','同伴回答','采纳帮助'],layout:'discussion-tables'},
  square:{title:'校园媒体墙',style:'gallery',wall:0xf1f0ea,accent:0x346b62,floor:'stone',tone:0xeee6d8,key:0xf8e9d1,
    stations:['图片墙','动态屏','互动展示区'],board:'校园生活 · 发现与分享',cards:['浏览动态','分享瞬间','评论互动'],layout:'gallery-and-bench'},
  drawgame:{title:'创意游戏室',style:'studio',wall:0xf7efe3,accent:0x536d9d,floor:'wood',tone:0xe8cc9f,key:0xffe4b3,
    stations:['多人画板','回合计时屏','作品墙'],board:'你画我猜 · 一起创作',cards:['加入房间','画画与猜词','查看作品'],layout:'easels-and-game-board'},
  notice:{title:'信息公告室',style:'civic',wall:0xece6d8,accent:0x766141,floor:'stone',tone:0xe8dbc6,key:0xffdba7,
    stations:['公告栏','通知屏','重点灯箱'],board:'校园信息公告',cards:['教务与通知','奖助信息','校园公告'],layout:'notice-walls-and-kiosk'},
  message:{title:'校园通信站',style:'acoustic',wall:0xe5ecec,accent:0x376e88,floor:'stone',tone:0xd0dce2,key:0xe0eeff,
    stations:['消息终端','未读灯','会话屏'],board:'在校园里，保持联系',cards:['打开会话','查看消息','处理通知'],layout:'acoustic-booths'},
  aichat:{title:'智能学习舱',style:'ai',wall:0xe9e9f2,accent:0x655c9c,floor:'stone',tone:0xd9dbe9,key:0xe9e2ff,
    stations:['助手屏','问题卡','对话终端'],board:'从一个问题开始学习',cards:['提出疑问','梳理思路','继续追问'],layout:'ai-collaboration-stations'},
  code:{title:'编程工作台',style:'code',wall:0x4c5962,accent:0x4f7292,floor:'stone',tone:0x8e9ca4,key:0xc5e4ff,
    stations:['双屏工作站','代码屏','结果屏'],board:'编程 · 阅读 · 纠错',cards:['输入代码','检查问题','查看建议'],layout:'dual-screen-lab'},
  wrong:{title:'复习工作室',style:'review',wall:0xf1e9ec,accent:0x8d648b,floor:'wood',tone:0xe3c9b4,key:0xffe0d1,
    stations:['复习桌','错题卡','进度板'],board:'分类整理 · 查漏补缺',cards:['整理错题','查看知识点','复习与巩固'],layout:'review-cards-and-progress'},
})

export const STUDY_STATIONS=['搭子信息墙','学习桌','座位牌']
export const INTERIOR_BOUNDS=Object.freeze({x:2.08,minZ:-1.35,maxZ:5.1})
export function interiorWalkable(x,z){
  const b=INTERIOR_BOUNDS
  return Math.abs(x)<b.x&&z>b.minZ&&z<b.maxZ
}

export function interiorEntry(id){
 const yaws={portal:0,activity:.10,idle:-.12,lost:.08,qa:.08,square:-.13,drawgame:.12,notice:-.05,message:.10,aichat:.05,code:.06,wrong:.12}
 // Keep the first-phase learning-room framing unchanged; other rooms begin further back.
 return id==='partner'?{x:0,z:3.4,pitch:.015,yaw:0}:{x:0,z:4.65,pitch:-.035,yaw:yaws[id]||0}
}
