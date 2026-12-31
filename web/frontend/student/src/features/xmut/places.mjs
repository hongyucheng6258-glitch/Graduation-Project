import { survey } from './grounds.mjs'

// Direct school photographs and their original article or gallery pages.
// Some sets depict a district rather than one numbered building, so keep
// a separate caption. The walk itself has no dependency on these websites.
const references = {
  lake: [
    '三鉴湖',
    'https://www.xmut.edu.cn/__local/4/B8/21/DED29A9D0B8E4AA381BFEDA14FD_90CFC704_257C6.jpg?e=.jpg',
    'https://www.xmut.edu.cn/xxgk/lgyx.htm',
  ],
  gate: [
    '西南大门',
    'https://www.xmut.edu.cn/__local/8/EC/41/33C56C8A5791E99260A6794639C_B0036A46_15F8B.jpg',
    'https://www.xmut.edu.cn/xxgk/lgyx.htm',
  ],
  library: [
    '图文信息中心',
    'https://www.xmut.edu.cn/__local/F/51/C7/0746CAB6B830105A486F98601B9_150D4C17_80F9.jpg?e=.jpg',
    'https://www.xmut.edu.cn/xxgk/lgyx/twxxzx.htm',
  ],
  tunnel: [
    '海翔大道地下通道',
    'https://www.xmut.edu.cn/__local/1/21/22/5E90A0FC47193ECE25C08E633C8_73F2A978_11493.jpg',
    'https://www.xmut.edu.cn/xxgk/lgyx/2.htm',
  ],
  path: [
    '环校健康步道',
    'https://www.xmut.edu.cn/__local/9/2E/3B/EA5C3107CEAB1F8C3434E8A02DB_A98B8CB2_27A81.jpg',
    'https://www.xmut.edu.cn/xxgk/lgyx/2.htm',
  ],
  office: [
    '行政楼',
    'https://www.xmut.edu.cn/__local/4/66/E3/892E32C3FCDD22832BC46BF2E3C_6EE17A30_2C733.jpg?e=.jpg',
    'https://www.xmut.edu.cn/xxgk/lgyx.htm',
  ],
  tower: [
    '综合楼',
    'https://www.xmut.edu.cn/__local/4/5E/2A/37675F8A424F07D554A7794D6A4_CAFF65E1_1BEEE.jpg',
    'https://www.xmut.edu.cn/xxgk/lgyx.htm',
  ],
  labs: [
    '实验楼群',
    'https://www.xmut.edu.cn/__local/5/67/AD/4C63319CA092CFFB7A3037AA080_05312AFA_2E249.jpg?e=.jpg',
    'https://www.xmut.edu.cn/xxgk/lgyx.htm',
  ],
  classes: [
    '教学楼群',
    'https://www.xmut.edu.cn/__local/2/BA/E5/BD13D0347566078CAF0D0F7CC0C_C5EB6AC7_1FA75.jpg',
    'https://www.xmut.edu.cn/xxgk/lgyx.htm',
  ],
  atrium: [
    '教学楼玻璃厅',
    'https://www.xmut.edu.cn/__local/1/6F/A2/CA3B7562AFAD6C5075649DB58D5_B3FADC97_112CE.jpg?e=.jpg',
    'https://www.xmut.edu.cn/xxgk/lgyx/jxl.htm',
  ],
  rotunda: [
    '实验楼圆楼',
    'https://www.xmut.edu.cn/__local/0/B7/77/1AF248EFEF0861E14B06073C9BA_1834A88D_155BC.jpg',
    'https://www.xmut.edu.cn/xxgk/lgyx/syl.htm',
  ],
  food: [
    '校内食堂',
    'https://www.xmut.edu.cn/__local/2/1B/6A/A80976619312BB76690120066C7_57338FCD_37230.jpg?e=.jpg',
    'https://www.xmut.edu.cn/xxgk/lgyx/st.htm',
  ],
  dorm: [
    '学生公寓区',
    'https://www.xmut.edu.cn/__local/4/BA/CE/27AC6EC22015D99C8A4EBC5CEA4_56EA4E59_25C7C.jpg?e=.jpg',
    'https://www.xmut.edu.cn/xxgk/lgyx/xsgy.htm',
  ],
  arts: [
    '艺术会堂',
    'https://www.xmut.edu.cn/__local/D/53/80/25A3182BBDB5E7EE3FD3F41F729_9CED5EEE_2778C.jpg',
    'https://www.xmut.edu.cn/xxgk/lgyx/ysht.htm',
  ],
  plaza: [
    '湖区与图文广场全景',
    'https://www.xmut.edu.cn/__local/D/FB/92/CF82359386C8C47EA6F5CB1C7D9_7515AF0D_22CF5.jpg',
    'https://www.xmut.edu.cn/xxgk/lgyx/qjt.htm',
  ],
  bee: [
    '蜂巢亭',
    'https://www.xmut.edu.cn/__local/9/42/EA/38DB5110FBC197605598D9228C0_90261236_31565.jpg',
    'https://www.xmut.edu.cn/xxgk/lgyx/2.htm',
  ],
  creative: [
    '创艺园',
    'https://www.xmut.edu.cn/__local/D/49/4F/C19DC2E8CA081F4FA6FF6E4DE96_6E914FFA_14DB4.jpg',
    'https://www.xmut.edu.cn/xxgk/lgyx/2.htm',
  ],
  motto: [
    '校训石',
    'https://www.xmut.edu.cn/__local/E/E4/14/14E1440A4C54F3D77BEBA7CA032_233E77CC_26D398.jpg?e=.jpg',
    'https://www.xmut.edu.cn/xxgk/lgyx/1.htm',
  ],
  arena: [
    '综合体育馆',
    'https://ty.xmut.edu.cn/__local/5/13/5A/043EAA5D8142A8BB7AEE34931CF_503A6276_57927.jpg',
    'https://ty.xmut.edu.cn/info/1083/1804.htm',
  ],
  gym: [
    '体育部入口',
    'https://ty.xmut.edu.cn/__local/2/F1/E7/AC0DEA12EFEA9088D4761EF4564_3CA32A5C_74535.jpg',
    'https://ty.xmut.edu.cn/info/1083/1804.htm',
  ],
  track: [
    '旧田径场',
    'https://ty.xmut.edu.cn/__local/4/B2/5D/F716865E7C72094E7F57460BE18_7DAA9D2F_C6CF5.png',
    'https://ty.xmut.edu.cn/info/1083/1804.htm',
  ],
  newTrack: [
    '新田径场',
    'https://ty.xmut.edu.cn/__local/F/E1/DA/AD252322B2319D874C0325FFD0C_A05091DE_C6CF5.png',
    'https://ty.xmut.edu.cn/info/1083/1804.htm',
  ],
  basketball: [
    '校园篮球场',
    'https://ty.xmut.edu.cn/__local/0/53/09/6A1CA89E2F0CB1ABD3C2D990EDA_139AB3AE_69013.jpg',
    'https://ty.xmut.edu.cn/info/1083/1804.htm',
  ],
  tennis: [
    '校园网球场',
    'https://ty.xmut.edu.cn/__local/8/AE/40/2F34B30EA83B25E9EB63D0F2B32_3D97042E_65C2C.jpg',
    'https://ty.xmut.edu.cn/info/1083/1804.htm',
  ],
  phaseSix: ['', '', 'https://www.chinacdc.com/2025/1342.html'],
  roseWall: ['', '', 'https://zw.xmut.edu.cn/info/1045/3113.htm'],
  axis: [
    '南大门中轴',
    'https://zw.xmut.edu.cn/__local/F/F2/72/32C231F338EACE083093B306F32_DF7F8652_6631.jpg?e=.jpg',
    'https://zw.xmut.edu.cn/info/1045/1596.htm',
  ],
  third: [
    '集美苑三期公寓',
    'https://zw.xmut.edu.cn/__local/D/BF/3B/D5C2955597C5FB39A52A7F5AC0B_0E0E034A_2C280.jpg?e=.jpg',
    'https://zw.xmut.edu.cn/info/1045/2236.htm',
  ],
}

export const categories = ['地标', '教学', '生活', '餐饮', '运动', '交通']
export const places = []
const spellings = new Map()
const sites = new Map(survey.sites.filter((site) => site.name).map((site) => [site.name, site]))

// The pin is a tested arrival position, usually on the forecourt. Retain the
// actual building centre and footprint identity for aerial selection.
function add(
  id,
  name,
  category,
  spelling,
  [x, z, yaw = 0, pitch = 0.12],
  description,
  reference,
  aliases = [],
  site = name,
  focus,
) {
  const building = sites.get(site)
  const [buildingX, buildingZ] =
    focus ??
    (building
      ? building.outline.reduce(
          ([u, v], [a, b]) => [u + a / building.outline.length, v + b / building.outline.length],
          [0, 0],
        )
      : [x, z])
  const [
    photoLabel = '',
    photo = '',
    source = building ? 'https://www.openstreetmap.org/way/' + building.way : '',
  ] = references[reference] ?? []
  const initials = spelling
    .split(' ')
    .map((part) => (/^\d/.test(part) ? part : part[0]))
    .join('')
  const place = {
    id,
    name,
    category,
    x,
    z,
    yaw,
    pitch,
    description,
    source,
    photo,
    photoLabel,
    aliases,
    buildingX,
    buildingZ,
    site: building?.name ?? '',
  }
  places.push(place)
  spellings.set(id, [spelling.replaceAll(' ', ''), initials])
}

// Angles follow the walker camera. Looking along the negative Z axis is zero.
add(
  'gate',
  '西南大门',
  '交通',
  'xi nan da men',
  [0, 461, 0, 0.136],
  '从三孔门楼中央望进去，校训石和两列棕榈标出了校园大道的起点。沿中央步道可以走到三鉴湖。',
  'gate',
  ['校门', '正门', '南门', '南大门', '西南门', 'nanmen', 'xiaomen', 'gate'],
  '',
  [0, 426],
)
add(
  'lake',
  '三鉴湖',
  '地标',
  'san jian hu',
  [8, 115, 0.033, 0.076],
  '站在南岸的弧形木平台上，隔水可见图文信息中心和广场。左右两岸各有一座步行桥，可以绕湖走一圈。',
  'lake',
  ['三鉴湖南岸', '南岸弧台', '湖边', 'sanjianlake', 'lake'],
  '',
  [8, 79],
)
add(
  'library',
  '图文信息中心',
  '教学',
  'tu wen xin xi zhong xin',
  [5.4, -42.8, -0.03, 0.32],
  '图书馆入口面向图文广场。从弧形台阶望向湖面，可以看见两座斜桥和对岸的校园大道。',
  'library',
  ['图书馆', '图文中心', '图书馆正门', '图文', '图书', 'tushuguan', 'tsg', 'twzx', 'library'],
)
add(
  'motto',
  '校训石',
  '地标',
  'xiao xun shi',
  [0, 414, 0, 0.025],
  '石上刻有“明理精工，与时偕行”。从花坛两侧绕过石碑，前方步道在绿地中合拢。',
  'motto',
  ['校训', '明理精工', '与时偕行'],
  '',
  [0, 401],
)
add(
  'avenue',
  '校园大道',
  '交通',
  'xiao yuan da dao',
  // Stay on the garden walk from (10, 283) to (3, 260), facing along the paving.
  [3.61, 262, 0.04, 0.04],
  '校园大道连接西南大门和湖区。顺着两排棕榈之间的步道向前走，可以从三鉴湖南岸看见图文广场。',
  'axis',
  ['中轴线', '南门大道', '中央绿带', '主路', '校园主干道'],
)
add(
  'deck',
  '三鉴湖观景台',
  '地标',
  'san jian hu guan jing tai',
  [-79, 76, -1.01, 0.02],
  '西岸的浅色石台伸向湖面。沿岸边往西鉴桥走，能从桥头看到湖岸树丛与行政楼。',
  'lake',
  ['西岸', '西岸观景台', '观景平台', '西岸平台', 'guanjingtai'],
)
add(
  'westBridge',
  '西鉴桥',
  '交通',
  'xi jian qiao',
  [-48.5, 61.1, -0.686, 0.012],
  '这座斜桥连接西岸和图文广场。面向广场时，左侧是行政楼一带，身后可以沿湖走向观景台。',
  'plaza',
  ['西桥', '三鉴湖西桥'],
)
add(
  'eastBridge',
  '东鉴桥',
  '交通',
  'dong jian qiao',
  [59.15, 50.67, 0.843, 0.025],
  '东岸的步行桥通往图文广场。过桥后，沿广场环路可以走到图书馆前的台阶。',
  'plaza',
  ['东桥', '三鉴湖东桥'],
)
add(
  'plaza',
  '图文广场',
  '地标',
  'tu wen guang chang',
  [8, 22, 0.1, 0.14],
  '深色铺装环绕旗台，两座湖桥在这里汇入广场。弧形台阶上方是图文信息中心。',
  'plaza',
  ['图书馆广场', '升旗台', '旗台', '中心广场'],
  '',
  [0, 0],
)
add(
  'bee',
  '蜂巢亭',
  '地标',
  'feng chao ting',
  [-54, -161, 0.27, 0.18],
  '蜂巢花苑沿坡地铺开，山茶与樱花点缀林间小径。登上坡顶的蜂巢亭，可以回望图文信息中心方向。',
  'bee',
  ['蜂巢花苑', '山茶花', '樱花', 'fengchaohuayuan', '蜂巢山', '蜂巢山顶', '山顶', '亭子'],
  '',
  [-55.93, -168.96],
)
add(
  'rotunda',
  '精工园圆楼',
  '教学',
  'jing gong yuan yuan lou',
  [-158, 230, 0.025, 0.24],
  '圆形实验楼的廊柱围成一圈，弧面玻璃外沿有宽大的挑檐。从开敞底层可以走到圆楼中庭。',
  'rotunda',
  ['实验楼', '圆形实验楼', '圆楼', '精工园中庭', 'yuanlou'],
)
add(
  'tower',
  '综合楼',
  '教学',
  'zong he lou',
  [186, 5, -1.717, 0.29],
  '综合楼临近教学区的水池。沿入口前的平台移动，可以看到塔楼玻璃与浅色竖向墙面的交替。',
  'tower',
  ['综合大楼', '高楼'],
)
add(
  'atrium',
  '明理园中庭',
  '教学',
  'ming li yuan zhong ting',
  [88, 75, -2.36, 0.183],
  '教学楼之间的圆弧玻璃厅面向庭院。从庭院望去，可以分辨出两侧的外廊、窗带和门前棕榈。',
  'atrium',
  ['明理园玻璃厅', '玻璃大厅', '玻璃厅'],
)
add(
  'office',
  '行政楼',
  '教学',
  'xing zheng lou',
  [-71, -29.3, 1.114, 0.29],
  '行政楼位于图文广场西侧，沿湖边步道可达西鉴桥。请在楼前辨认门牌和入口。',
  'office',
  ['行政中心', '办公楼'],
)
add(
  'museum',
  '校史馆',
  '地标',
  'xiao shi guan',
  [-31.8, -29.1, 0.763, 0.31],
  '校史馆位于图文广场西侧的弧形建筑内。沿台阶可到达馆前，转身能看见广场与湖面。',
  'library',
  ['学校历史馆'],
)
add(
  'arts',
  '艺术会堂',
  '地标',
  'yi shu hui tang',
  [-195.3, 1.2, 0.818, 0.23],
  '艺术会堂入口前有一段开阔的台阶。留意白色墙面的深色题字和绿地旁的三角梅。',
  'arts',
  ['会堂', '大礼堂', '艺术礼堂', '礼堂'],
)
add(
  'yifu',
  '逸夫楼',
  '教学',
  'yi fu lou',
  [-267.8, 251.7, 2.36, 0.28],
  '逸夫楼靠近精工园西侧。导航停在楼前步道，可以从门牌核对楼名，沿路走回实验楼群。',
  'labs',
)
add(
  'creative',
  '创艺园1/2号楼',
  '教学',
  'chuang yi yuan',
  [202.5, 260.3, -2.346, 0.29],
  '创艺园位于明理园教学楼南侧。步道旁可以观察建筑外倾的框架、折线玻璃和斜柱。',
  'creative',
  ['创艺园', '创意园', '创艺园1号楼', '创艺园2号楼', '创艺楼'],
)
add(
  'auditorium',
  '学术报告厅',
  '教学',
  'xue shu bao gao ting',
  [168, 216, 0.05, 0.21],
  '报告厅与明理园教学楼相邻。导航停在弧形立面外侧，近旁是通往创艺园的步道。',
  'classes',
  ['报告厅'],
)
add(
  'track',
  '旧田径场',
  '运动',
  'jiu tian jing chang',
  [12, -359, 0.78, 0.08],
  '校园北侧的田径场由红色跑道围绕绿茵场。附近分布着篮球场和其他球场。',
  'track',
  ['田径场', '旧操场', '老操场', '操场', '运动场', '跑道', 'caochang', 'tianjingchang'],
)
add(
  'newTrack',
  '新田径场',
  '运动',
  'xin tian jing chang',
  [263, -200, 0.76, 0.07],
  '新田径场跑道内侧是条纹草坪，场边设有看台。沿外侧道路可以走到体育馆。',
  'newTrack',
  ['新操场', '新体育场', '操场', '新跑道'],
)
add(
  'stand',
  '新体育场看台',
  '运动',
  'xin ti yu chang kan tai',
  [217, -148, -0.78, 0.02],
  '看台沿新田径场的边线布置。在看台前方可以纵览跑道与内场草皮。',
  'newTrack',
  ['看台', '体育场看台'],
)
add(
  'gym',
  '体育馆',
  '运动',
  'ti yu guan',
  [186, -296, 0.754, 0.22],
  '体育馆正面的石材框架围合大片玻璃，入口附近设有体育部字牌。综合体育馆在校园更北侧。',
  'gym',
  ['篮球馆', '体育部', '体育部入口', '旧体育馆', 'gym'],
)
add(
  'arena',
  '综合体育馆',
  '运动',
  'zong he ti yu guan',
  [261, -350, -0.15, 0.2],
  '综合体育馆的竖向折板错落排列，玻璃幕墙向内收进。入口前的坡道与草坡相接。',
  'arena',
  ['新体育馆', '综合馆', '体育中心', 'arena'],
)
add(
  'basketball',
  '室外篮球场',
  '运动',
  'shi wai lan qiu chang',
  [-34, -308, -1.2, 0.04],
  '这片球场邻近旧田径场。通过围栏开口可以走到篮球架与彩色场地边线附近。',
  'basketball',
  ['篮球场', '篮球', 'lanqiuchang'],
)
add(
  'northBasketball',
  '北侧篮球场',
  '运动',
  'bei ce lan qiu chang',
  [128, -437, 1.3, 0.03],
  '这片篮球场靠近羽毛球场。沿围栏外侧可以走到附近的其他运动场地。',
  'basketball',
  ['篮球', '篮球场'],
)
add(
  'tennis',
  '网球场',
  '运动',
  'wang qiu chang',
  [268, -80, -0.15, 0.02],
  '网球场位于新田径场与教学区之间，场地之间设有围栏，沿边线可找到进出口。',
  'tennis',
  ['网球'],
)
add(
  'badminton',
  '羽毛球场',
  '运动',
  'yu mao qiu chang',
  [104, -390, 0.08, 0.04],
  '球场位于校园北部，靠近篮球场和旧田径场。地面标线和中间的球网可以帮助辨认场地。',
  null,
  ['羽毛球'],
)
add(
  'soccer',
  '足球场',
  '运动',
  'zu qiu chang',
  [64, -437, 0.5, 0.02],
  '北侧小型足球场靠近旧田径场。沿外围步道可以到达相邻的球场。',
  null,
  ['足球', '小足球场'],
)
add(
  'shade',
  '林荫大道',
  '交通',
  'lin yin da dao',
  [-161, -78, 0.053, 0.025],
  '成排行道树在道路上方合拢，路边是彩色步道。沿弯道步行可以进入教学和生活区。',
  'path',
  ['林荫路', '榕树大道', '环校健康步道', '环校步道'],
)
add(
  'northeast',
  '东北门',
  '交通',
  'dong bei men',
  [-90, -486, 0, 0.085],
  '校区北侧的天桥从这里起坡，步行过桥后可到达三期生活区。校外路段为示意复原。',
  null,
  ['北门', '校门', '天桥入口'],
)
add(
  'overpass',
  '东北门天桥',
  '交通',
  'dong bei men tian qiao',
  [-90, -533, 0, 0.02],
  '人行天桥跨向三期生活区。沿桥面走下坡道，即可进入示意复原的生活区步道。',
  null,
  ['天桥', '人行天桥', '跨线桥', 'tianqiao'],
)
add(
  'tunnel',
  '海翔大道地下通道',
  '交通',
  'hai xiang da dao di xia tong dao',
  [-356, -507, 0.42, 0.01],
  '从校内穿过地下通道，在西口右转，沿接驳步道可达集美苑三期。校外步道走向为示意。',
  'tunnel',
  ['地下通道', '海翔大道天马路地下通道', '天马路', '地下通道西口', '隧道', 'dixiatongdao'],
  '',
  [-299, -507],
)
add(
  'tunnelEast',
  '地下通道校内口',
  '交通',
  'di xia tong dao xiao nei kou',
  [-244, -507, 1.571, -0.08],
  '这是海翔大道地下通道的校内一端。向下走入坡道，穿过浅色侧墙之间的通道即到集美苑方向。',
  'tunnel',
  ['地下通道东口', '地下通道入口', '海翔大道'],
)
add(
  'third',
  '集美苑三期',
  '生活',
  'ji mei yuan san qi',
  [-90, -610, 0.34, 0.16],
  '集美苑三期可经东北门天桥或海翔大道地下通道抵达。七栋公寓及校外接驳步道按资料示意复原。',
  'third',
  ['三期', '集美苑', '集美苑接驳步道', '三期宿舍', '三期生活区', '宿舍', 'sanqi'],
  '',
  [-107, -637],
)
add(
  'residence',
  '学生公寓',
  '生活',
  'xue sheng gong yu',
  [342, -276, -0.04, 0.23],
  '公寓位于体育场馆附近，从楼前步道可以前往综合体育馆。周围宿舍体量为示意复原。',
  'dorm',
  ['新宿舍区', '公寓', '宿舍'],
)
add(
  'phaseSix',
  '学生公寓六期',
  '生活',
  'xue sheng gong yu liu qi',
  [238, -283, -0.87, 0.53],
  '六期学生公寓地上共 22 层，位于体育场馆和学生公寓之间。模型按公开楼层和高度资料复原，外立面与楼前步道为推定。',
  'phaseSix',
  ['六期', '六期公寓', '六期宿舍', '学生公寓6期', 'liuqi'],
  '',
  [281, -319],
)
add(
  'roseWall',
  '行政楼月季花墙',
  '地标',
  'xing zheng lou yue ji hua qiang',
  [-98.08, -52.6, 2.38, -0.1],
  '行政楼旁的石砌坡墙上种着藤本月季。沿着约 50 米的花墙走，可以从近处看枝叶顺着石面垂下。',
  'roseWall',
  ['月季', '花墙', '月季墙', '月季花带', '玫瑰墙'],
)
add(
  'canteen1',
  '知行一食堂',
  '餐饮',
  'zhi xing yi shi tang',
  [-244.5, -391.5, -1.708, 0.22],
  '知行苑宿舍附近的食堂。导航停在知行一食堂门前，沿路往北可到知行二食堂。',
  'food',
  [
    '一食堂',
    '知行1食堂',
    '知行食堂',
    '知行餐厅',
    '知行第一食堂',
    '餐厅',
    'shitang',
    'yishitang',
    'zhixing1shitang',
  ],
)
add(
  'canteen2',
  '知行二食堂',
  '餐饮',
  'zhi xing er shi tang',
  [-235.7, -472.1, -1.706, 0.22],
  '知行二食堂靠近校园北侧，从这里可以沿生活区道路前往知行苑或地下通道。',
  'food',
  [
    '二食堂',
    '知行2食堂',
    '知行餐厅',
    '知行食堂',
    '知行第二食堂',
    '餐厅',
    'shitang',
    'ershitang',
    'zhixing2shitang',
  ],
)
add(
  'boxueFood',
  '博学食堂',
  '餐饮',
  'bo xue shi tang',
  [-238.9, -50.4, 0.836, 0.23],
  '博学苑附近的食堂，靠近艺术会堂一带的校园道路。导航停在餐厅外侧步道。',
  'food',
  ['博学餐厅', '餐厅', 'shitang'],
)

// Use the nearest accessible exterior for enclosed courts and the outward ends of the other forecourts,
// ordered by the number on each Blender sign, not by the kit's mesh order.
function numbered(prefix, district, spelling, category, group, reference, arrivals) {
  for (const [idx, point] of arrivals.entries()) {
    const n = idx + 1
    const name = district + n + '号楼'
    const north = prefix === 'mingli' && n >= 8
    const near = north
      ? '这两栋教学楼位于明理园北区。'
      : prefix === 'jinggong'
        ? '沿楼外步道可以前往精工园圆楼。'
        : prefix === 'mingli'
          ? '沿外廊步道可以走到相邻的教学楼。'
          : '生活区步道与附近的食堂相连。'
    add(
      prefix + n,
      name,
      category,
      spelling + ' ' + n + ' hao lou',
      [...point, 0.28],
      name +
        '是' +
        (district || '校园内') +
        '的' +
        group +
        '。' +
        near +
        (prefix === 'mingli' && [1, 4, 6].includes(n)
          ? '内院入口未核实，导航停在建筑外侧道路。'
          : '导航停在楼前，请按门牌核对楼号。'),
      reference,
      [
        group,
        group + n + '号楼',
        district + n + '栋',
        district.slice(0, 2) + n,
        spelling.split(' ').slice(0, 2).join('') + n,
        ...(north ? ['明理园北区'] : []),
      ],
    )
  }
}
numbered('mingli', '明理园', 'ming li yuan', '教学', '教学楼', 'classes', [
  [98, 136, -2.32],
  [144.1, 190, 0.797],
  [147.4, 84.8, -2.349],
  [236, 104, 1.71],
  [262.2, 128.8, 0.779],
  [260, 190, 0.764],
  [167.4, 236.3, -2.345],
  [-150.7, -178.5, 0.788],
  [-209.1, -229.9, -2.35],
])
numbered('jinggong', '精工园', 'jing gong yuan', '教学', '实验楼', 'labs', [
  [-60.4, 214.8, 0.803],
  [-123.6, 158.2, -2.341],
  [-126.7, 157.3, 0.803],
  [-184.2, 95.4, -2.359],
  [-198.4, 110.4, 0.797],
  [-297.5, 150, -2.353],
  [-191.3, 163.3, 0.806],
  [-261.4, 167.1, -2.337],
  [-188, 178.8, 2.375],
  [-178.3, 273.8, -2.345],
  [-101.5, 329.5, 0.797],
  [-193.5, 391, -1.715],
])
numbered('zhixing', '知行苑', 'zhi xing yuan', '生活', '宿舍', 'dorm', [
  [-175.4, -457.5, -2.355],
  [-125.6, -408.3, 0.792],
  [-146.2, -385.7, -2.344],
  [-111.5, -336.9, 0.789],
  [-219.5, -314, -2.344],
  [-184.9, -265.3, 0.789],
  [-114, -318.1, -2.36],
])
numbered('boxue', '博学苑', 'bo xue yuan', '生活', '宿舍', 'dorm', [
  [-185.6, -80.4, 0.813],
  [-259.1, -125.7, -2.293],
  [-275.1, -207.1, -2.35],
])
for (const [i, pose] of [
  [41, -132, -0.9],
  [86, -115, 0.36],
  [105, -104, 0.3],
].entries()) {
  const name = 'A' + (i + 1) + '号楼'
  add(
    'annex' + (i + 1),
    name,
    '教学',
    'a ' + (i + 1) + ' hao lou',
    pose,
    name + '位于图文信息中心后侧的楼群中。导航定位到室外步道，具体用途以现场标识为准。',
    null,
    ['A区'],
  )
}

const byId = new Map(places.map((p) => [p.id, p]))
export const placeById = (id) => byId.get(id)
const numerals = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二']
function normalized(text) {
  return String(text)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/十二|十一|[一二三四五六七八九十]/g, (n) => numerals.indexOf(n))
    .replace(/[\s/_.·-]/g, '')
    .replace(/(\d)(号楼|号|栋|楼|haolou|hao|dong)/g, '$1')
}
const keywords = places.map((place) => {
  const [latin, initials] = spellings.get(place.id)
  return {
    place,
    words: [place.name, latin, initials, place.id, ...place.aliases, place.category].map(normalized),
  }
})
function rank(word, q) {
  if (word === q) return 0
  if (word.startsWith(q)) return 1
  if (word.includes(q)) return 2
  if (q.length < 2) return 9
  let i = 0
  for (const c of word) if (c === q[i]) i++
  if (i === q.length) return 3
  // Accept one misspelled latin letter in longer pinyin searches.
  if (q.length >= 5 && /^[a-z]+$/.test(q) && word.length >= q.length) {
    let different = 0
    for (let j = 0; j < q.length; j++) if (q[j] !== word[j] && ++different > 1) return 9
    return 4
  }
  return 9
}
export function searchPlaces(query = '', category = '全部') {
  const q = normalized(query)
  const matches = []
  for (const { place, words } of keywords) {
    if (category && category !== '全部' && category !== place.category) continue
    const score = q ? Math.min(...words.map((word, i) => rank(word, q) * 10 + (i === 0 ? 0 : 1))) : 0
    if (score < 90) matches.push({ place, score })
  }
  return matches.sort((a, b) => a.score - b.score).map((m) => m.place)
}
