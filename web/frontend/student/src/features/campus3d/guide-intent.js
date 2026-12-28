import { SERVICES, getRoomProfile } from './campus-data.js'
import { places, placeFor } from './campus-layout.js'

const byId = new Map(SERVICES.map((service) => [service.id, service]))
const normalize = (text) =>
  String(text ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s，。？、！,.?!·「」“”]+/g, '')

// Specific tasks take priority over incidental locations, e.g. “我在图书馆丢了校园卡”.
const tasks = [
  [
    'lost',
    /遗失|丢了|弄丢|丢失|找不到.{0,4}(卡|书包|手机|雨伞|钥匙|钱包)|捡到|拾到|招领|失物|认领|寻物|校园卡/,
  ],
  [
    'partner',
    /搭子|结伴|同伴|找.{0,6}(伙伴|一起|同学)|一起.{0,8}(学习|学|复习|练|考研|自习|备考|刷题)|组队|学习小组|学习伙伴|自习/,
  ],
  ['drawgame', /画我猜|画画|猜词|绘画游戏|玩游戏/],
  ['code', /代码|编程|纠错|调试|debug|bug|程序报错|编译错误/],
  ['wrong', /错题|复习提纲|刷题|错题集|知识点掌握/],
  ['idle', /二手|闲置|买卖|收购|想买|想卖|转卖|转让|淘货|换物/],
  ['message', /私信|聊天记录|未读|收件箱|我的消息|发消息|联系同学/],
  ['notice', /公告|通知|教务|奖学金|校历|放假/],
  ['square', /动态|帖子|发帖|朋友圈|新鲜事|话题|评论/],
  ['activity', /活动(?!中心)|比赛|报名|签到|讲座|志愿|社团|招新|演出|读书会|分享会|周末.{0,4}(玩|安排|做什么)/],
  ['aichat', /ai|答疑|人工智能|解题|讲解|问一道题/],
  ['qa', /提问|问答|问同学|互助|回答问题/],
  ['portal', /门户|首页|总览|信息大厅/],
]

const landmarks = [
  ['lake', /湖边|湖畔|栈道|看水|看湖|散步/],
  ['field', /体育场|操场|跑步|跑道|踢球|打球|锻炼/],
  ['hub', /广场|梧桐树|大树|校园中心/],
  ['library', /图书|借书|看书|阅览/],
  ['union', /活动中心|学生活动楼/],
  ['office', /行政|办公楼/],
  ['life', /生活中心|生活服务|服务中心/],
  ['study', /教学|教室|上课/],
]

const prompts = {
  hub: ['找个学习搭子', '周末有什么活动？', '去湖边散步'],
  library: ['找人一起学习 Java', '向同学提问', '整理错题'],
  union: ['周末有什么活动？', '发布动态', '玩你画我猜'],
  office: ['最新校园公告', '查看未读消息', '回梧桐广场'],
  study: ['代码报错了', '找 AI 答疑', '整理错题'],
  life: ['校园卡丢了', '想买二手书', '发布闲置'],
  field: ['去跑步', '最近有什么比赛？', '回梧桐广场'],
  lake: ['去湖边散步', '去图书馆', '回梧桐广场'],
}

const greetings = {
  hub: '你好！想找人一起学习，还是到湖边走走？告诉我你想做什么，我来带路。',
  library: '想找个学习搭子，还是有问题想请教同学？我可以带你去图书馆的学习协作室或讨论空间。',
  union: '欢迎来学生活动中心！想参加社团活动、分享校园动态，还是和朋友玩一局你画我猜？',
  study: '教学楼里可以向 AI 提问、检查代码或复习错题。你想先做哪一件？',
  office: '查教务公告和个人消息都可以来行政楼。你想看哪一类信息？',
  life: '想转让闲置，或是有东西丢了？我可以带你去校园交换站或物品服务台。',
  field: '这里是运动场。想跑步或是了解近期比赛，都可以问我。',
  lake: '湖畔栈道适合散步。想换个地方逛逛，也可以告诉我。',
}

export function guideWelcome(placeId = 'hub') {
  const id = placeFor(placeId)?.id || 'hub'
  return { greeting: greetings[id], prompts: prompts[id] }
}

const dataServices = new Set(['activity', 'idle', 'lost', 'notice', 'square'])
const asksForData =
  /什么|哪些|有没有|推荐|本周|周末|今天|近期|最近|最新|这周|下周|我的|我报名的|我参加的|多少|几点|时间/

// Only suggest destinations from the scene's own directory. Free-form AI output
// must never supply an arbitrary URL, service ID or action.
export function resolveGuideIntent(input, contextId = 'hub') {
  const text = normalize(input)
  const exactService = SERVICES.find(
    (s) =>
      text.includes(normalize(s.name)) ||
      (s.id !== 'portal' && text.includes(normalize(s.room))) ||
      text.includes(normalize(getRoomProfile(s.id).type)),
  )
  const task = tasks.find(([, pattern]) => pattern.test(text))
  const service = exactService || byId.get(task?.[0])
  if (service) {
    const place = placeFor(service.id)
    const profile = getRoomProfile(service.id)
    return {
      place,
      service,
      reply: `去${place.name}的${profile.type}，可以${profile.prompt}。`,
      askAI: dataServices.has(service.id) && asksForData.test(text) && !/怎么去|带我|导航|入口|在哪/.test(text),
    }
  }
  const place =
    places.find((p) => text.includes(normalize(p.name))) ||
    placeFor(landmarks.find(([, pattern]) => pattern.test(text))?.[0]) ||
    (/^(这里|这儿|那里|那儿|这栋楼)?(有什么|能做什么|提供什么|有啥|有什么服务|都有什么|有哪些服务|怎么走|怎么去)$|^带我(过去|去那[里儿])$/.test(
      text,
    ) &&
      placeFor(contextId))
  if (place) {
    const services = place.services.map((id) => byId.get(id).name)
    const reply = services.length
      ? `${place.name}有${services.join('、')}。想先去哪里？`
      : place.id === 'field'
        ? '想跑步可以去运动场，我可以带你到跑道旁。'
        : '去湖畔栈道走走吧，我可以带你到湖边。'
    return { place, reply, askAI: false }
  }
  if (/^(你好|您好|嗨|你是谁|你能做什么|你是做什么的|你能帮我做什么)$/.test(text)) {
    return { reply: guideWelcome(contextId).greeting, askAI: false }
  }
  return { reply: '还没找到对应的地点。可以换个说法，或告诉我你要找的楼名、服务名或房间号。', askAI: false }
}
