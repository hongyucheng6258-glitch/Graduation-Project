// Isolated stack only. Uses an empty Flyway database and the local moderation fallback.
const assert = require('node:assert/strict')
const { randomBytes } = require('node:crypto')
const { setTimeout: delay } = require('node:timers/promises')
const { BACKEND, STUDENT_WEB } = require('./config.cjs').resolveEndpoints()
const { chromium } = require('playwright')
const QRCode = require('../../../web/frontend/student/node_modules/qrcode')
const stamp = randomBytes(4).toString('hex')
const password = randomBytes(10).toString('hex')
const fmt = new Intl.DateTimeFormat('sv-SE', { timeZone:'Asia/Shanghai',dateStyle:'short',timeStyle:'medium' })
const when = n => fmt.format(new Date(Date.now()+n*60000))
const iso = n => when(n).replace(' ','T')

async function call(path, user, body, method=body?'POST':'GET', code=200) {
  const result = await (await fetch(BACKEND+'/api/'+path,{
    method, headers:{'Content-Type':'application/json',...(user ? {Authorization:'Bearer '+user.token} : {})},
    body:body ? JSON.stringify(body) : undefined
  })).json()
  assert.equal(result.code,code,path+' '+result.message)
  return result.data
}
const student = name => call('auth/register',null,{ studentNo:'C'+name+stamp,password,nickname:'同学'+name,captchaId:'qa',captchaCode:'qa' })
async function main() {
  assert.ok(process.env.E2E_ADMIN_PASSWORD && process.env.E2E_BACKEND_URL && process.env.E2E_STUDENT_WEB_URL,
    '请配置独立验收环境与管理员初始密码')
  const admin = await call('admin/auth/login',null,{username:'admin',password:process.env.E2E_ADMIN_PASSWORD})
  const a=await student('A'), b=await student('B'), c=await student('C')
  const week = (u=a) => call('agenda/week',u)
  await call('agenda/week',null,null,'GET',401)
  const publish = async (kind,user,data) => {
    const item=await call(kind,user,data)
    if (item.auditStatus!==1) await call('admin/audit/'+kind+'/'+item.id+'/pass',admin,{},'PUT')
    return item
  }
  const place='图书馆一楼服务台'
  const course={kind:'course',title:'工程数学',location:place,startTime:iso(50),endTime:iso(100)}
  await call('agenda/plans',a,{items:[course]})
  await call('agenda/plans',a,{items:[{...course,title:'重复回滚'},course]},'POST',400)
  assert.equal((await week()).tasks.length,1)
  assert.equal((await week(c)).tasks.length,0)
  const leisure=await publish('activity',b,{title:'图书馆漫读会'+stamp,location:place,category:'学习交流'+stamp,startTime:when(120),endTime:when(180)})
  await call('favorite/activity/'+leisure.id,a,{})
  const overlap=await publish('activity',b,{title:'校内交流会'+stamp,location:place,startTime:when(65),endTime:when(85)})
  assert.equal((await call('activity/'+overlap.id+'/signup-conflicts',a)).conflicts.length,1)
  assert.ok(!(await week()).suggestions.some(t => t.activityId===overlap.id))
  console.log('课程、批次回滚、个人日程隔离、跨类型冲突通过')
  const partner=await publish('partner',b,{subject:'线性代数',goal:'期末复习'})
  await call('agenda/plans',a,{items:[{...course,kind:'study',title:'矩阵练习',partnerId:partner.id,startTime:iso(240),endTime:iso(300)}]})
  const task=(await week(b)).tasks.find(t=>t.kind==='study')
  assert.equal(task.state,'invite')
  await call('agenda/plans/'+task.id+'/accept',c,{},'POST',400)
  await call('agenda/plans/'+task.id+'/accept',b,{})
  assert.equal((await week()).tasks.find(t=>t.kind==='study').state,'confirmed')
  await call('agenda/plans/'+task.id+'/check',a,{},'POST',400)
  const item=await publish('idle',b,{title:'蓝牙耳机'+stamp,expectItem:'小夜灯',category:'数码电子'})
  await publish('idle',a,{title:'宿舍小夜灯',expectItem:'耳机',category:'生活用品'})
  assert.ok((await call('discovery/swaps',a)).some(p=>p.itemId===item.id))
  const ap=await call('idle/'+item.id+'/appoint',a,{message:'校内互换'})
  const route='idle/appoint/'+ap.id
  await call(route+'/handle',b,{accept:true},'PUT')
  await call(route+'/handoff',a,{location:place,meetingAt:iso(125),version:0},'PUT')
  assert.ok((await week()).suggestions.some(t=>t.activityId===leisure.id && t.affinity>0))
  await call(route+'/handoff/confirm',b,{version:1},'PUT')
  assert.ok(!(await week()).suggestions.some(t=>t.activityId===leisure.id))
  assert.equal((await call('activity/'+leisure.id+'/signup-conflicts',a)).conflicts.length,1)
  console.log('双人自习邀请、提前打卡拦截、双向互换、确认交接排除推荐通过')
  await call('friends/'+b.userInfo.id,a,{greeting:'一起学习'})
  await call('friends/'+a.userInfo.id,b,{accept:true},'PUT')
  const older=await publish('post',b,{content:'校园晨读 '+stamp})
  const post=await publish('post',b,{content:'三鉴湖的日落 '+stamp})
  await publish('post',c,{content:'图书馆的午后 '+stamp})
  assert.deepEqual((await call('post/friends?pageSize=1',a)).list.map(p=>p.id),[post.id])
  assert.deepEqual((await call('post/friends?pageSize=1&pageNum=2',a)).list.map(p=>p.id),[older.id])
  const lost={title:'黑色耳机'+stamp,description:'磨砂外壳',location:place,happenTime:when(-60)}
  const mine=await publish('lostfound',a,{...lost,type:0})
  const found=await publish('lostfound',b,{...lost,type:1,happenTime:when(-50)})
  const matches=await call('lostfound/match',a,lost)
  assert.ok(matches.some(m=>m.id===found.id))
  const markers=await call('discovery/map')
  assert.ok(markers.some(m=>m.kind==='activity' && m.id===leisure.id))
  assert.ok(markers.some(m=>m.kind==='lost' && m.id===mine.id))
  assert.ok(!markers.some(m=>m.contact || m.images || m.userId))
  assert.equal((await call('admin/stats/outcomes',admin)).length,6)
  console.log('好友分页、失物查找、公开地图和管理成效统计通过')
  const brief=await call('ai/agent/ask',a,{question:'根据我的日程生成今日简报'})
  assert.deepEqual(brief.toolsUsed,['get_my_agenda'])
  assert.ok(!JSON.stringify(brief).includes('工程数学'))
  assert.ok(brief.answer.includes('已确认安排'))
  const pick=await publish('activity',b,{title:'编码练习'+stamp,location:place,category:leisure.category,startTime:when(320),endTime:when(350)})
  const minePartner=await publish('partner',a,{subject:'离散数学',goal:'一起练习'})
  await call('agenda/plans',b,{items:[{...course,kind:'study',title:'图论复习',partnerId:minePartner.id,startTime:iso(380),endTime:iso(430)}]})
  await call('agenda/plans',a,{items:[{...course,kind:'study',title:'自习打卡验收',partnerId:partner.id,startTime:iso(0.2),endTime:iso(40)}]})
  const joint=(await week(b)).tasks.find(t=>t.title.startsWith('自习打卡验收'))
  await call('agenda/plans/'+joint.id+'/accept',b,{})
  const live=await publish('activity',b,{title:'现场签到'+stamp,location:place,startTime:when(0.25),endTime:when(40)})
  await call('activity/'+live.id+'/signup',a,{remark:'参加验收'})
  const member=(await call('activity/'+live.id+'/members',b)).list[0]
  await call('activity/member/'+member.id+'/handle',b,{approve:true},'PUT')
  await browserCheck(a,b,leisure,live,pick)
  await call('agenda/plans/'+joint.id+'/check',a,{})
  await call('agenda/plans/'+joint.id+'/check',b,{})
  const finished=(await week()).tasks.find(t=>t.kind==='study' && t.id===joint.id)
  assert.ok(finished.checked && finished.partnerChecked)
  console.log('同一时段两位同学分别打卡通过')
  let notices=[]
  for (let tries=0;tries<20;tries++) {
    notices=(await call('message/list?pageSize=50',a)).list.filter(m=>m.bizType==='lostfound' && m.bizId===found.id)
    if (notices.length) break
    await delay(1100)
  }
  assert.equal(notices.length,1)
  assert.equal((await call('message/list?pageSize=50',b)).list.filter(m=>m.bizType==='lostfound' && m.bizId===mine.id).length,1)
  console.log('双向通知与去重通过')
}
async function signinCheck(page,a,b,live) {
  const path='activity/'+live.id
  for (let attempt=0;attempt<22;attempt++) {
    if ((await call(path,a)).signinOpen) break
    await delay(1000)
  }
  const code=await call(path+'/signin-qrcode',b)
  const qr=async text=>({name:'code.png',mimeType:'image/png',buffer:await QRCode.toBuffer(text,{width:440})})
  await page.goto(STUDENT_WEB+'/'+path.replace('activity/','activity/detail/'))
  await page.getByRole('button',{name:'活动签到',exact:true}).click()
  const picker=page.locator('.scanner input[type=file]')
  const input=page.locator('#activity-signin-code')
  await picker.setInputFiles(await qr('campus://signin/9999999/another'))
  await page.getByText(/这不是本场活动/).waitFor()
  assert.equal(await input.inputValue(),'')
  await picker.setInputFiles(await qr(code))
  await page.getByText(/已识别本场活动/).waitFor()
  assert.equal(await input.inputValue(),code)
  await input.fill('')
  // Feed a rendered QR through a real MediaStream. The physical camera is never opened.
  await page.evaluate(url=>{
    navigator.mediaDevices.getUserMedia=async()=>{
      const img=new Image()
      img.src=url
      await img.decode()
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=440
      const stream=canvas.captureStream(15)
      window.scanTrack=stream.getVideoTracks()[0]
      function draw() {
        canvas.getContext('2d').drawImage(img,0,0)
        if (window.scanTrack.readyState==='live') requestAnimationFrame(draw)
      }
      draw()
      return stream
    }
  },await QRCode.toDataURL(code,{width:440}))
  await page.getByRole('button',{name:'相机扫码'}).click()
  await page.waitForFunction(()=>window.scanTrack?.readyState==='ended')
  assert.equal(await input.inputValue(),code)
  assert.equal((await call(path,a)).signedIn,false)
  await page.getByRole('button',{name:'确认签到',exact:true}).click()
  await page.getByText('签到成功',{exact:true}).first().waitFor()
  assert.equal((await call(path,a)).signedIn,true)
  console.log('错场码、相册、模拟摄像流、关闭摄像头和确认签到通过')
}
async function browserCheck(a,b,activity,live,pick) {
  const browser=await chromium.launch({headless:true,args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:['--enable-unsafe-swiftshader']})
  try {
    const page=await browser.newPage({viewport:{width:393,height:852}})
    page.setDefaultTimeout(15000)
    const errors=[]
    page.on('pageerror',err=>errors.push(err.stack))
    await page.addInitScript(({token,userInfo})=>{
      localStorage.setItem('token',token)
      localStorage.setItem('userInfo',JSON.stringify(userInfo))
    },a)
    await page.goto(STUDENT_WEB+'/message')
    await page.locator('.pending-actions a').filter({hasText:'图论复习'}).click()
    await page.getByText('接受邀请',{exact:true}).waitFor()
    await page.goto(STUDENT_WEB+'/activity/my-signup?tab=schedule')
    await page.getByText('今日简报',{exact:true}).waitFor()
    await page.getByText('课程 · 工程数学').first().waitFor()
    await page.getByText('交接 · 蓝牙耳机',{exact:false}).first().waitFor()
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.getByText('＋ 添加日程 / 导入课表').click()
    await page.getByText('批量导入课表').click()
    await page.locator('.plan-editor input[type=file]').setInputFiles({
      name:'课表.csv',mimeType:'text/csv',buffer:Buffer.from('高等代数,'+iso(15000).slice(0,10)+',08:00,09:40,明理园,考试')
    })
    await page.getByRole('button',{name:'确认导入',exact:true}).click()
    await page.getByText('已添加 1 项日程').first().waitFor()
    await page.getByText('管理全部课表与个人安排').click()
    await page.getByText('考试 · 高等代数').first().waitFor()
    assert.equal((await call('agenda/plans',a)).length,2)
    assert.equal((await call('agenda/plans',b)).length,0)
    await page.locator('.private-plans > div').filter({hasText:'高等代数'}).getByText('移除').click()
    await page.locator('.el-message-box__btns .el-button--primary').click()
    await page.getByText('考试 · 高等代数').waitFor({state:'detached'})
    assert.equal((await call('agenda/plans',a)).length,1)
    await page.goto(STUDENT_WEB+'/ai/chat?mode=guide&q='+encodeURIComponent('结合我的日程，规划未来七天可以报名的活动'))
    await page.locator('.brief').getByText('查看完整日程',{exact:false}).waitFor()
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.locator('.brief .pick').filter({hasText:pick.title}).getByText('生成报名卡').click()
    const card=page.locator('.activity-confirm-card').filter({hasText:pick.title})
    await card.getByText('确认提交报名').waitFor()
    assert.equal((await call('activity/'+pick.id,a)).mySignupStatus,null)
    await card.getByText('确认提交报名').click()
    await card.getByText('查看活动').waitFor()
    assert.equal((await call('activity/'+pick.id,a)).mySignupStatus,0)
    console.log('消息待办、课表导入、跨周移除、实时向导简报、报名确认通过')
    await page.goto(STUDENT_WEB+'/activity/detail/'+activity.id)
    await page.getByText('查看路线',{exact:false}).first().click()
    await page.waitForURL('**/campus-3d?place=library')
    await page.locator('.focus-place h3').filter({hasText:'图文信息中心'}).waitFor({timeout:60000})
    await page.locator('.near-campus a').filter({hasText:activity.title}).first().waitFor()
    console.log('手机日程与活动详情至室外地图通过')
    await signinCheck(page,a,b,live)
    assert.deepEqual(errors,[])
  } finally { await browser.close() }
}
main().catch(err=>{console.error(err);process.exitCode=1})
