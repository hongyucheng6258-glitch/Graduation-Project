# 厦门理工学院集美校区 · 室外漫游

学生端入口为 `/campus-3d`。页面公开访问，运行需要 WebGL 2。学校官网的[理工映像](https://www.xmut.edu.cn/xxgk/lgyx.htm)、[图文信息中心](https://www.xmut.edu.cn/xxgk/lgyx/twxxzx.htm)、[校园全景](https://3d.xmut.edu.cn/)、[蜂巢亭相关报道](https://www.xmut.edu.cn/info/1111/12662.htm)和[学校标识](https://www.xmut.edu.cn/xxgk/xxbs.htm)用于人工比对建筑、校训和视线关系。项目没有随包分发学校照片、全景图或官方模型。

本版以集美校区为对象，按米制坐标重建室外空间，提供室外自由漫游、地图导航、自动游览、航拍与摄影。室内、人物和业务弹窗未加载。校门圆章和文字为示意绘制。业务功能仍从普通学生端进入。

## 还原依据与范围

- [校区底图](https://www.openstreetmap.org/way/1059873383)和周边数据来自 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)。经投影、简化和分类的[布局数据](../../web/frontend/student/src/features/xmut/survey.json)按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 共享。漫游时右下角有署名，暂停面板的“布局数据”可下载同一份 JSON。源数据保留道路和建筑的 way 编号。坐标原点约为北纬 24.626325、东经 118.082265，以东、南为两轴的局部坐标顺时针换轴约 40.05°，正 Z 指向西南大门。
- 数据中有 58 组建筑及看台轮廓，含明理园 1 至 9 号楼、精工园 1 至 12 号楼、知行苑、博学苑、食堂、图文信息中心和体育场馆等。另有 73 段底图道路、两座斜桥、三鉴湖和两片田径场等。另补绘了 31 段道路及步道，其中 8 段连通集美苑及周边，局部调整路口及桥头以保证通行。校园东侧边缘空地并未逐栋核实。
- [校门、广场及连廊航拍](https://www.douyin.com/video/7582230359225814329)与[较早的环绕航拍](https://www.douyin.com/video/7152070233312808200)用于对照门洞、校训石、综合楼相对方向、双桥、扇形屋面和圆楼中庭。[第一视角](https://www.douyin.com/video/7654847986056449322)、[骑行](https://www.douyin.com/video/7657228936765541666)与[车行片段](https://www.douyin.com/video/7219609699019164939)用于观察楼间遮挡、开敞走廊、林荫路、隔离栏和过街标线。[新宿舍近景](https://www.douyin.com/video/7660749227731173499)与[东北门至三期](https://www.douyin.com/video/7683383909288204901)分别作为双层阳台外框、青色天桥顶棚的外观参考。按片段人工对照，未打包或转载视频。
- 未取得学校测绘图、点云、立面尺寸或树木清单。层数、外墙细节、门洞、桥面标高、山坡、植被和新增宿舍位置含估算。东北门天桥用连续坡面连接，三期和校外背景为示意。两处底图道路与明理园楼体相交的位置按首层通道处理。资料年代不同，不能保证与当前校园逐处一致，不宜用作导航。

## 实景对照与估算

本轮从资料索引补查 293 个照片条目，其中 287 条有实景，另有 3 条占位、3 条非实景。另对照了 3 张地图，历史总图只用于辨认区域。35 个视频条目中，32 条已核对公开预览片段，1 条实际为图集，2 条原标 AI 且页面无可核对素材。时间点只代表实际看到的片段，部分短片只能核对片头。航拍用于判断相对位置和比例，地面照片用于比对开间、材质和视线。

| 区域 | 参考资料和模型处理 |
| --- | --- |
| 西南大门 | 对照[校门正面](https://www.xmut.edu.cn/__local/7/50/39/610BD36CB20471728352947AE90_0E2A3A7C_14B405.jpg?e=.jpg)调整门柱分缝、侧窗、檐下构件和金色校名。按[门前实拍开场](https://www.vjshi.com/watch/38307008.html)分组布置花钵，花、钵和碰撞体共用位置，中间留出通道。 |
| 图文信息中心 | 参考[弧形台阶](https://www.xmut.edu.cn/__local/F/51/C7/0746CAB6B830105A486F98601B9_150D4C17_80F9.jpg?e=.jpg)、[挑檐与花坛](https://www.xmut.edu.cn/__local/4/04/45/8FFE70D79DE2001F76516122850_17D5D389_296C9.jpg)及[东端玻璃厅](https://www.xmut.edu.cn/__local/E/7A/C0/A0DF53ED78114D9D057E2460FA8_DAED87E0_4E3F2.jpg?e=.jpg)重建带天窗的弧形屋面、外倾幕墙、图书馆和校史馆门廊。对照[东端航拍 01:12](https://www.vjshi.com/watch/35469960.html)补上放射状圆顶。模型采用 16 级台阶，行走时按连续坡面计算视点高度。 |
| 图文广场 | 按[学校全景图](https://www.xmut.edu.cn/xxgk/lgyx/qjt.htm)和[俯拍 00:44](https://www.vjshi.com/watch/35470289.html)重画偏心双环、两侧弧形绿岛和双排棕榈，把旗台移回内圈。保留横向穿行缺口。 |
| 三鉴湖 | [后勤处校园介绍](https://zw.xmut.edu.cn/info/1045/1596.htm)记载东鉴桥、西鉴桥和红绿人行道。根据[湖岸全景](https://www.xmut.edu.cn/__local/C/2F/8B/6A686E85500D4375C4A9233229E_A93AB172_2130A.jpg)布置波浪形铺装，桥栏采用[浅色版本](https://www.xmut.edu.cn/__local/A/50/68/4264060A7B6DAC9A5946A1DA609_5FF8698F_43DE65.jpg?e=.jpg)。西岸观景台按[学校 2025 年改造报道](https://zw.xmut.edu.cn/info/1045/3113.htm)给出的 413 平方米拟合，另按[湖岸航拍 00:20](https://www.vjshi.com/watch/24507433.html)补绘南岸浅色弧台。两处平台的弧度和端点均为估算。 |
| 明理园与精工园 | 按[教学楼照片](https://www.xmut.edu.cn/xxgk/lgyx/jxl.htm)还原明理园临湖双翼的灰墙、白竖格栅和上窄下宽的青色玻璃厅。对照[实验楼实拍](https://www.xmut.edu.cn/xxgk/lgyx/syl.htm)与[圆楼航拍 00:55](https://www.vjshi.com/watch/35470111.html)抬高圆楼挑檐，区分上层玻璃与下层外廊。 |
| 创艺园 | 根据[校方近景](https://www.xmut.edu.cn/xxgk/lgyx/xyyj.htm)补入上部外挑的红褐色框架、折线玻璃幕墙和斜撑。 |
| 蜂巢亭与艺术会堂 | 对照[亭子正侧面](https://www.xmut.edu.cn/xxgk/lgyx/2.htm)重建错层瓦坡、檐下木椽与侧边石座。按[会堂正面](https://www.xmut.edu.cn/xxgk/lgyx/ysht.htm)调整方孔窗、横向窗带、雨篷和门前台阶。 |
| 场馆与操场 | 按[体育部场地实拍](https://ty.xmut.edu.cn/info/1083/1804.htm)区分综合体育馆的浅色折板竖鳍和体育部入口的石材矩形外框。参考[两馆航拍 00:39](https://www.vjshi.com/watch/35470246.html)，为综合体育馆补灰色三角分片屋面，为体育馆补暖色条带弧顶，弧高与分片数量按画面拟合。两个田径场分别绘制跑道、草坪条带和场线，篮球场补红色禁区和中圈。 |
| 三期生活区 | 对照[宿舍航拍 00:11](https://www.vjshi.com/watch/35470383.html)制作分段红坡顶、深色楼梯间和竖向窗带。[集美融媒图集](https://www.sina.cn/news/detail/5339085318392129.html)记载共 7 栋，每栋 9 层。天桥以北布置 7 栋九层公寓。楼间距和朝向由可见屋脊、步道和场地边界估算。 |
| 学生公寓六期 | [建发集团项目介绍](https://www.chinacdc.com/2025/1342.html)给出 22 层及邻近体育场馆的关系。[项目资料](https://jy-datafile.oss-cn-beijing.aliyuncs.com/6d747abae3b74d1c8fc07964d4cdb5d05d006ed875f1e3c641d56cb6178af121.pdf#page=2)中的 81.2 米用作消防高度基准，屋面附属体另建。楼位、开间和入口均为推定。模型总高约 84.5 米。 |
| 海翔大道天马路地下通道 | 依据[福建省教育厅报道](https://jyt.fj.gov.cn/jyyw/xx/202309/t20230913_6256191.htm)和[校方照片](https://www.xmut.edu.cn/__local/1/21/22/5E90A0FC47193ECE25C08E633C8_73F2A978_11493.jpg)，封闭段取长 56.6 米、宽 6 米、高 3.2 米。两端各补 24 米坡道，出入口位置、坡度和通往集美苑方向的接驳区为示意。 |

[小堡大王《一镜到底漫游厦门理工》](https://www.douyin.com/video/7721838983977782568)在抖音标注为 AI 生成。仅参考约 00:04 的圆楼轮廓、00:24–00:28 的校门到湖面视线和 00:34–00:44 的图文广场构图。道路、楼位和植栽仍按底图及实拍判断。

## 街景和植被

### 校门、蜂巢花苑和三鉴湖绿化

- 参照[厦门理工学院西南门实拍](https://www.xmut.edu.cn/__local/7/50/39/610BD36CB20471728352947AE90_0E2A3A7C_14B405.jpg?e=.jpg)，移除遮住校训石的两株高盆栽，保留环形石钵和低矮红花，中央留出通行空间。
- [2023 年学校揭牌报道](https://www.xmut.edu.cn/info/1111/12662.htm)记载了香樟和山茶花捐植，[2025 年学院游园记录](https://mks.xmut.edu.cn/info/1035/3293.htm)确认了山茶花园与樱花园。模型在两条山径旁分层放置山茶、樱花与香樟，按坡度调整接地阴影，保留亭前广场和转角视线。场景以春季花景为参考，植株数量和位置按可见范围与步道净空估算。
- 依据[总务处 2025 年校园景观改造报道](https://zw.xmut.edu.cn/info/1045/3113.htm)，在行政楼后沿现有道路外缘拟合约 50 米的石砌月季墙，石块错缝，花丛高低错落。墙体走向、端点与砌石尺寸缺少实测数据。三鉴湖沿岸在原有水生植物和灌木之间增加低草，避开桥头及观景平台。
- 三种花木与原有花坛共用贴图图集和实例批次，湖岸低草复用近景草丛。新增石墙使用一个按距离裁剪的实例批次。自动化验证覆盖道路净空、石墙碰撞和接缝、花木高程、桥头与平台避让。

### 街景与材质

- 明理园等教学建筑和宿舍共用分层外廊构件。网页端对墙面和树皮使用多尺度纹理，玻璃反射强度随观察角度变化。圆楼栏杆和屋顶校名字牌为近似复原。
- 按[后勤处道路照片](https://zw.xmut.edu.cn/info/1045/1596.htm)在部分路段铺设红绿相间的曲线步道。按门牌朝向布置 42 处前坪，艺术会堂另按门厅坐标布置一处，共 43 处。另补 26 条楼前连接线。41 处道路过街点和广场环路的 6 处过街点为示意定位。前者与路缘坡口、隔离栏和行道树共用位置数据。22 辆自行车按车架方向设置碰撞，长椅和垃圾箱按可用空间放置。
- [植被布局](../../web/frontend/student/src/features/xmut/planting.mjs)用固定种子生成。按树群调整香樟和榕树的冠幅、倾斜和色调，远景树图集按根部位置对齐。参考[校训石两端花木](https://zw.xmut.edu.cn/info/1045/2146.htm)，在石旁、台阶花坛及部分建筑入口分组布置三角梅，花盆和树干参与碰撞检测。林下和湖岸分簇布置草丛，浅水区补卵石，避开桥头和平台。
- [detail.mjs](../../web/frontend/student/src/features/xmut/detail.mjs) 兼容压缩前和压缩后的节点命名。棕榈按低、中、高三个细节等级在 48、76、108 米处切换，每株从 2,886 个源三角面切换到 249 个。直线路段合并同坡度采样点，路口、弯道和坡度转折处保留细分。远处模型每批加载 4 个。
- [水面倒影](../../web/frontend/student/src/features/xmut/lake.js)由两处湖池和近地水洼共用。干燥时按湖池可见性裁剪，下雨时靠近地面且视野可能包含路面才启用水洼倒影。流畅档使用天空色近似反光。树丛、花卉等[近景实例](../../web/frontend/student/src/features/xmut/site.js)保留未变的矩阵和颜色，只上传变化的区间。相关回归用例见[渲染测试](../../web/frontend/student/src/features/xmut/render.test.mjs)。

## 漫游

- 从西南大门进入，从校训石任一侧绕行，沿中央绿带步道到三鉴湖。先走上南岸弧台，沿湖向西可达观景台。经西鉴桥或东鉴桥到广场，绕过旗台，沿弧形台阶从图文信息中心中部穿行。
- 到校园北侧后，可经东北门天桥前往三期生活区，也可从海翔大道地下通道西口沿新步道直接走到三期，校外路段依照[通行报道](https://fj.people.com.cn/n2/2023/0913/c181466-40569138.html)的连通关系搭建。两条路线的校外部分均为局部示意。
- 电脑使用 WASD 移动，按住 Shift 加速，按住鼠标拖动环视。上下方向键移动，左右方向键转向。Esc 暂停或恢复，支持全屏的浏览器可按 F 进入或退出全屏。
- 触屏使用左侧摇杆移动，同时在右侧拖动视角。暂停菜单可切换自动画质、流畅、高清和极致，也可回到西南大门。
- 页面失焦、转入后台时停止移动和渲染。图形设备中断、模型加载失败或 WebGL 2 不可用时提供重新加载与返回首页。

### 第三人称

- 默认从第一人称进入。按 V 或点击右上角的人物图标切换视角，保留当前位置与朝向。在「人物」中可选背包男生、短发女生和盘发女生，每人有四种面容与发型，穿搭可选米白、松绿、砖红、海蓝和冬装。换装时人物转向镜头，拖动画面可环看，关闭面板后继续漫游。手机竖屏把预览留在上方。
- 第三人称默认快走，约 1.78 米/秒。「人物 → 步速与镜头」可切换慢走（1.32 米/秒）、快走及跑步（4.55 米/秒），也能用 Shift 临时跑步。可选左肩、居中、右肩和 50% 到 200% 的转向灵敏度。拖动环视，滚轮或「跟随距离」调节镜头。手机左侧摇杆移动，右侧滑动环视，点步行或跑步切换速度。空格或向上箭头按钮跳跃。跳跃保留地面碰撞边界，无法越墙或跳入水中。
- 自动行走与导览沿用原路线，按空格暂停或继续，按移动键或使用摇杆接管。航拍将人物留在起飞点，远离后停止绘制，返航恢复地面跟随。摄影面板可选择是否让人物入镜，以及自然、看镜头、招手或看手机。收藏机位会一并记录人物设置。
- [跟随镜头](../../web/frontend/student/src/features/xmut/walkerMotion.js)沿镜头伸出的方向采样墙体和树干，偏肩时额外检查两侧，受阻时拉近，空间不足时临时转为眼高视角，离开障碍后平滑拉远。地道和天桥上限单独处理。碰撞使用校园平面轮廓，细小装饰和树叶可能有局部穿插。
- [人物动作](../../web/frontend/student/src/features/xmut/walkerPose.js)按移动距离推进步态，上下肢使用双骨骼逆向运动学。脚底分别采样地形，落脚事件同步触发脚步声、雪地脚印和积水波纹。开声音时有轻微的布料和背包声。较高画质下，落脚处满足路面蓄水条件时会溅起水滴。用同一张地面高度图估算水深，忽略只在片元着色器中使用的路缘和细小孔隙。站立时人物可眨眼、呼吸、整理背带或看手机。下雨时在露天撑伞，进入遮挡区收伞，降雪时自动换冬装。伞面遮雨使用随手部移动的曲面近似，落地阴影由关节投影生成。
- 首屏不下载人物模型，切换时才加载所选人物和共享道具。根据画面内的估算人物高度切换四档细节。距离很远时使用约 5800 到 6900 个三角面的剪影，常规中景约 1.1 万到 1.24 万面，近景约 4.7 万到 5.5 万面，近距离高画质及摄影再叠加约 1.3 万到 2 万面的发丝。低画质漫游限制在中景以内。升降档有 12% 的回差，避免在临界距离反复切换。远景和发丝按需下载，下载前沿用相邻级别。模型请求失败时保留可用人物或退回第一人称，可原地重试。

### 地图与导览

- 点击小地图或按 M 查看全校，按 / 直接搜索。可拖动、滚轮或双指缩放，旋转地图后仍可用“我的位置”回到当前位置。[地点目录](../../web/frontend/student/src/features/xmut/places.mjs)含 75 个地点，支持中文、简称和拼音检索。步行时点选主要建筑也能打开介绍。卡片内的图为本项目渲染的到达视角。标有“实景”的链接通向学校网站，有些照片展示的是所在片区。查看外部资料需要联网。
- 选定目的地后可直接前往、按指引步行、自动行走或环绕航拍。距离优先偏好较短的道路，风景优先增加沿湖、林荫道等路段的权重。[寻路模块](../../web/frontend/student/src/features/xmut/navigationGrid.mjs)在 Web Worker 中按需构建一米网格，使用 A* 搜索，随后按场景碰撞体检查路径。当浏览器禁用 Worker 时在主线程回退计算。移动时显示路线、转弯方向和预计时间，偏离路线会重新规划。路线与距离仅适用于模型内漫游。
- 自动游览有新生入学、三鉴湖风光、教学科研、校园生活四条步行线路和一条全景航拍线路。航拍含 14 个机位，标准速度的轨迹约 92 秒，另计起降。环绕视点和飞越净空采用 Blender 导出的 17 处楼顶包围盒，其他楼体沿用底图层数估计。沿途展示文字介绍，可暂停、切换站点或调整为 0.5、1、1.5、2 倍速。按移动键或操作摇杆可接管。航拍可自由移动、环绕和返航，电脑用 E、Q 升降，触屏长按箭头。返航回到起飞点。

### 摄影与环境

- 按 P 进入摄影，再按一次拍照。可调焦距、曝光补偿、对焦距离和背景虚化，支持三分线、经典机位与最多 12 个本地收藏机位。按 H 隐藏界面，轻点画面或再次按 H 恢复。导出 PNG 时只保存场景，保持画面比例。长边可选 1920 或 3840 像素，资源受限时自动降低尺寸。
- 时间可设为固定时刻、自动流逝或北京时间。自动流逝模式约八分钟经过一个昼夜。点击“环境”可选晴天、多云、阴天、小雨、大雨、雨后初晴、晨雾、小雪、大雪。日夜和天气联动影响云雾、树影、灯光、地表和湖面。风力与飞鸟、落叶、蝴蝶可调。
- [天气过渡](../../web/frontend/student/src/features/xmut/weather.js)采用压缩时间。地面先湿润再积水，转晴后积水消退，路面逐渐变干。雪花随风飘落，草地、硬质铺装、树冠、屋顶的积雪程度不同。雪停后可看到融雪和水迹。面板里“天气”右侧显示当前地表状态。雪景是模拟的季节效果，没有接入实时气象。
- 点扬声器或在环境设置中开启声音。使用 Web Audio 实时合成风雨、鸟鸣、脚步声和校园环境音，随时段、方位、地面与附近区域变化，可分别调节音量。初始静音，暂停或切到后台时停止播放。雨声在有遮挡的地方减弱，湿石板和雪地使用不同的脚步声。

## 模型与渲染

- [build.py](./build.py) 用 Blender 4.5 LTS 构建建筑、灯具、榕树根系、棕榈、花钵、校训石与路牌。脚本输出可编辑的 `厦门理工学院.blend`、44 个独立 GLB 和 `layout.json`。[preview.mjs](./preview.mjs) 调用同一套布局函数，在导出后为 Blender 工程补充道路、桥面、观景台、弧形台阶、地下通道、水面、地形及树位代理，便于检查布局。[plaza.mjs](../../web/frontend/student/src/features/xmut/plaza.mjs) 供 Blender 预览和网页共用，定义广场环带、种植岛和南岸弧台。网页另行绘制树冠、字牌、栏杆和水面反射。本机工程采用链接实例，按仓库现有约定不纳入 Git。重新生成前请另存手工修改。
- [网页资源](../../web/frontend/student/public/models/xmut/)使用 gltfpack 0.23.0 和 Meshopt 压缩。模型内的 LOD0 为基础结构，LOD1 为近景叠加细节，棕榈另有替换基础结构的 LOD2 远景简模。布局清单保存米制坐标、碰撞体、立面文字和三角面统计。[资源预算测试](../../web/frontend/student/src/features/xmut/layout.test.mjs)要求各模型所有细节层合计少于 30 万个源三角面，模型、贴图、字体、布局数据和全部地点预览图合计小于 5 MiB。实际每帧绘制量受实例数和视距影响。坐标原点位于图文信息中心广场，正 Z 指向西南大门。Blender 的 Z 轴向上，网页的 Y 轴向上。
- [运行时](../../web/frontend/student/src/features/xmut/)通过 Three.js 生成道路、桥、操场、地形、水面、植被分布和字牌。[岸线、桥面、台阶](../../web/frontend/student/src/features/xmut/grounds.mjs)与[地下通道](../../web/frontend/student/src/features/xmut/tunnel.mjs)的渲染和行走共用几何参数。静态建筑和植物使用实例渲染，远景树使用图集。先加载主轴建筑，再加载远处生活区等模型。在首帧前预编译地表材质的屏幕着色器，避免走近草丛与湖岸卵石时同步链接程序。倒影在首帧预热，视角静止时复用上次结果。暂停菜单切换画质或窗口尺寸时立即刷新倒影。自动画质按持续帧率调整分辨率、细节距离、阴影与倒影。

### 光照、材质与画质

- [daylight.py](./daylight.py) 由构建脚本调用。Blender Cycles 以 48 个采样烘焙漫射天光和一次间接反射，合入模型顶点色。本版烘焙覆盖 33 组构件、256,992 个顶点。重复构件共用结果。太阳直射和投影留给浏览器计算。
- [日照与天空](../../web/frontend/student/src/features/xmut/sunlight.js)默认采用午后 14:30 的光向，随时间和天气更新日照、天空与雾色，配合 ACES 色调映射。近、远两级阴影分别随步行约 6 米和 24 米刷新，并将阴影中心对齐到纹素。原地转向时复用阴影。天空以 WebP 全景图为底，太阳方向和雾色由着色器匹配，未使用校内实测的 HDR 环境图。
- [建筑材质](../../web/frontend/student/src/features/xmut/finishes.js)按墙面方向和视距叠加石材颗粒、分缝、粗糙度与凹凸细节。[mineral.mjs](./mineral.mjs) 生成 512 × 512 的 BC1 纹理，含 10 级渐远纹理。浏览器支持 S3TC 时可直接上传 KTX2 内的压缩数据，不支持或文件异常时复用已有纹理。玻璃使用加载时在湖畔和林荫路采集的两组立方体贴图近似反射，支持时用半浮点格式。水面另用平面反射。
- [雨雪遮挡](../../web/frontend/student/src/features/xmut/shelter.js)把基础建筑三角面和连廊、地道等的顶面高度写入单通道贴图，保留天井等开口。分辨率约为每格 0.8 米，细小挑檐和复合楼层的遮挡为近似值。
- [地面着色](../../web/frontend/student/src/features/xmut/precipitation.js)用固定的世界坐标噪声、坡度和路缘距离估计积水位置，不含排水管网或实测水深。雨滴在水洼和湖面激起波纹。[行走反馈](../../web/frontend/student/src/features/xmut/footfalls.js)用一张 256 × 256 的单通道贴图记录脚边 8 米见方的雪印，同时保留最近三次踩水的波纹。航拍、切换机位时清空局部足迹。
- 自动画质为默认选项，根据持续帧率先调整像素密度，再切换细节等级。流畅和高清分别固定在低、高细节等级。极致保留高细节，近景阴影提升至 3072 × 3072，画布预算由高清的 235 万像素提高到 305 万像素，并启用[屏幕空间接触阴影](../../web/frontend/student/src/features/xmut/photograph.js)、边缘平滑和轻微暗角。极致也会按负载降低像素密度。核显或移动设备建议先用自动画质。

### 重新生成

- 重新生成时需要 Blender 4.5、Node.js 22.12+ 和 gltfpack。请保证 `node` 在 PATH 中或用环境变量 `NODE` 指定其路径。从仓库根目录执行以下命令。生成好的网页资源可直接用来构建学生端，正常运行无需 Blender、MCP 服务或额外的 AI 模型。

```sh
npm ci --prefix web/frontend/student
node design-assets/xmut/mineral.mjs
npm install --prefix /tmp/xmut-tools --no-save gltfpack@0.23.0
GLTFPACK=/tmp/xmut-tools/node_modules/.bin/gltfpack blender --background --factory-startup --python-exit-code 1 --python design-assets/xmut/build.py
```

使用 Blender 4.5、gltfpack 0.23 和 Python 3，在仓库根目录运行[人物构建脚本](./walker_build.py)。它从本地授权底模重建 12 套造型，在临时目录生成工作室和四档 Meshopt 模型，沿用 `relief.ktx2` 皮肤与织物贴图。原版的 `光影与服饰.blend` 会保留。[服装与道具脚本](./walker.py)负责冬装、雨伞、手机、腕表、背包饰片和发束导出。设置 `WALKER_BLEND` 可另存可编辑工程。再启动下文的 Vite 服务，运行[头像脚本](./walker-portraits.cjs)从实际角色生成三张 WebP。

[步态脚本](./stride_studio.py)为每类角色建立三项循环动作。Blender 中从前到后依次预览快走、慢走、跑步和快走。每项动作含十条控制曲线及关节关键帧。脚本把控制曲线每周期采样 48 次，按毫米和毫弧度写入 `strides.json`。网页按速度在相邻步态间混合，用实际的位移驱动相位，在支撑期锁定脚掌，遇到急转、制动或传送时释放。起跳和落地、转头、手持物、风吹与衣物惯性由网页运行时合成。修改脚本后重新构建即可同步网页资源。

```sh
BLENDER=blender GLTFPACK=gltfpack WALKER_BLEND=/tmp/校园人物与步态.blend python3 design-assets/xmut/walker_build.py
CAMPUS_VITE_URL=http://127.0.0.1:15275 node design-assets/xmut/walker-portraits.cjs
```

[地点预览脚本](./views.mjs)使用下文路线测试的 Vite 服务与 Playwright，在各个可通行的到达点渲染 288 × 168 的 WebP。修改地点坐标或建模后可从仓库根目录执行 `node design-assets/xmut/views.mjs` 重新生成，也可以在命令后追加地点标识以更新指定地点。生成的预览保存在学生端 `public/atlas/`，按需加载。

## 同机位复核

参考 [Campus 3D Modeling](https://github.com/suhao1314/campus-3d-modeling)、[Blender Game Skills](https://github.com/majidmanzarpour/blender-game-skills) 与 [OpenGIS Skills](https://github.com/znlgis/opengis-skills) 的资产复验、相片对齐和空间检查方法。工程的建模和运行均不依赖这些技能。

- [校准脚本](./calibrate.py)在校方正面图的 1127 × 720 像素坐标中手工选取 12 处柱角，固定行人视点高程 1.78 米，用针孔模型拟合位置、偏航、俯仰和垂直视场角。像素距离的均方根为 7.89，未参与拟合的圆章和校名中心偏差分别为 7.09 与 4.65 像素。该结果仅描述一个视角的构图。真实尺寸、相机内参和镜头畸变未知。Blender 打开后可切到“实拍对照 · 西南大门”相机，网页对照脚本读取相同的[相机参数](./cameras.json)。
- GeoPandas 以校区原点建立局部等距方位投影。把三期、六期及相邻补绘公寓的 9 个碰撞轮廓与 58 个底图轮廓相交检查，导出标记为估算的 WGS84 GeoJSON。地形、校外接驳、宿舍外立面和绿化为视觉参考，模型没有现场高程测量。坐标和净距不适用于实际选址。
- [模型检查](./check-models.mjs)使用 Three.js 和 Meshopt 重新解码每个 GLB，检查网格名、顶点有限性、楼顶高度和世界坐标范围。当前 44 个 GLB、109 个网格共 255,429 个三角面。与 Blender 顶点逐栋比对，17 处包围盒最大差约 0.0063 米，属于序列化和量化误差。
- 将 Vite 服务启动在下方路线测试所用的端口。用相同的 [compare.mjs](./compare.mjs) 和相机文件对两版服务各执行一次，将输出目录分开。未指定机位名时输出全部机位与每帧的画质、绘制调用及地面通行状态。俯视与悬空机位可以位于地面禁行区的上空。

```sh
node design-assets/xmut/check-models.mjs
python3 -m venv /tmp/xmut-gis
/tmp/xmut-gis/bin/pip install geopandas==1.0.1 shapely==2.0.7 scipy==1.13.1
/tmp/xmut-gis/bin/python design-assets/xmut/calibrate.py /tmp/xmut-review
CAMPUS_TEST_OUTPUT=/tmp/xmut-review REVIEW_CAMERAS=/tmp/xmut-review/cameras.json node design-assets/xmut/compare.mjs
```

## 素材来源

- 三套学生人物和预览图基于项目已有的 `atelier` 系列，原型来自 [vinish.dev](https://vinish.dev/free-3d-models/casual-people)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。人物面部、发型、蒙皮和服饰在项目中有修改，本次另增加冬装、道具、姿势与跟随动作。详见[人物素材清单](../../web/frontend/student/public/models/campus/CREDITS.txt)。

- 地面、山体和天空源自 Poly Haven，按 [CC0](https://polyhaven.com/license) 使用。[Grey Stone Path](https://polyhaven.com/a/grey_stone_path)、[Grass Path 2](https://polyhaven.com/a/grass_path_2)、[Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock)、[Asphalt 02](https://polyhaven.com/a/asphalt_02) 转为 768 像素 WebP。[Kloofendal 48d Partly Cloudy Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) 使用宽度 3072 像素的 WebP。
- 字牌使用 [Ma Shan Zheng](https://github.com/googlefonts/mashanzheng) 本地字体子集，附 [OFL 1.1 许可](../../web/frontend/student/public/models/xmut/OFL.txt)。缺字时回退到系统字体。
- 香樟模型与树叶贴图沿用本项目的 `tree-camphor.glb` 和 `camphor.webp`。远景 `grove.webp` 由 CC0 树木模型渲染生成，详见[素材清单](../../web/frontend/student/public/models/campus/CREDITS.txt)。Docker 学生端构建只保留共享的树木、人物模型、微表面贴图和署名文件。

## 验证

从仓库根目录执行。请将地址替换成正在运行的学生端。浏览器测试需要已安装项目的 Playwright 和 Chromium。若需指定浏览器，可设置 `PLAYWRIGHT_CHROMIUM_EXECUTABLE`。

```sh
npm --prefix web/frontend/student test
npm --prefix web/frontend/student run build
export E2E_STUDENT_WEB_URL=http://127.0.0.1:15173
node tests/browser/system-campus-walker.cjs
node tests/browser/system-campus-experiences.cjs
node tests/browser/system-campus-weather.cjs
node tests/browser/system-campus-outdoors.cjs
node tests/browser/system-campus-exploration.cjs
node tests/browser/system-campus-tour.cjs
E2E_CAMPUS_ULTRA=1 node tests/browser/system-campus-tour.cjs
node tests/browser/system-scene-and-fallback.cjs
```

[人物测试](../../web/frontend/student/src/features/xmut/walker.test.mjs)解码实际 GLB，检查骨架兼容、蒙皮权重、三角面预算、坡面步态、跳跃、镜头避障与异步切换。[浏览器人物测试](../../tests/browser/system-campus-walker.cjs)覆盖无人物首屏、失败重试、桌面和触屏输入、雨雪、自动行走、游览、航拍返航和人物照片导出。帧时来自浏览器动画帧回调，触屏模拟不能代替真机测试。

[雨雪测试](../../web/frontend/student/src/features/xmut/weather.test.mjs)检查干湿过渡、积雪、遮挡、脚印、环境音和粒子预算。[浏览器天气测试](../../tests/browser/system-campus-weather.cjs)在桌面和高像素密度触屏模拟中操作环境菜单，用键盘和虚拟摇杆分别在大雪、大雨下行走，记录截图和帧间隔。触屏模拟共用电脑的图形硬件。

[导览测试](../../web/frontend/student/src/features/xmut/journey.test.mjs)覆盖校门到全部地点的两种路线、四条完整步行游线、导航接管与重算、飞行返航、环境音和天气资源释放。[浏览器体验测试](../../tests/browser/system-campus-experiences.cjs)从真实控件操作搜索、地图、游览、天气、环境音和摄影，检查下载图像尺寸，并分别记录导航、雨夜、环绕和航拍游览的帧间隔。

单元测试以约 18 厘米间隔采样道路中心线，设隔离栏的道路检查左右两条车道。另测过街点横向通行、楼前台阶、补绘连接线、压缩模型细节层切换、两处穿楼通道、三座桥往返、护栏、湖岸、建筑、边界、球场角点、主要区域连通性、地下通道净空与坡道、植被位置和 5 MiB 资源预算。渲染测试还检查阴影缓存、压缩贴图及回退、倒影裁剪和后处理资源释放。浏览器脚本检查四档画质、键鼠和双指输入、旧业务隔离、全屏、图形故障恢复与多次进出场景。性能脚本记录从入口走到三鉴湖的动画帧间隔并保存截图，可用 `CAMPUS_TEST_OUTPUT` 指定输出目录。测试浏览器还统计直行采样阶段调用 WebGL 程序链接的次数（`shaderLinks`），用于发现首次显示材质时的停顿。模拟手机视口复用电脑 GPU，结果不能代表手机真机。

### 复杂路线性能复测

先启动本机 Vite 开发服务，在另一个终端执行路线测试。[路线脚本](../../tests/browser/system-campus-routes.cjs)仅在当次 Playwright 页面响应中挂接测试相机，以 9.4 米/秒分别走过 14 条路线，新增地道西口到集美苑、体育馆到六期公寓、行政楼到月季花墙三段。其余路线覆盖两段弯道、明理园穿楼通道、两座湖桥、东北门天桥、海翔大道地下通道、图文中心台阶与穿廊、西岸观景台、南岸弧台和图文广场旗台东侧通道。脚本逐帧检查碰撞，将各段的帧率、帧间隔分位数、超过 50 毫秒的帧数、画质档位及碰撞计数写入 `routes.json`。分段起点预热 600 毫秒。此项用于测渲染负载，实际按键行走请看生产版的 `system-campus-tour.cjs`。帧间隔来自浏览器动画回调。

```sh
npm --prefix web/frontend/student run dev -- --host 127.0.0.1 --port 15275 --strictPort
# 另一个终端
CAMPUS_VITE_URL=http://127.0.0.1:15275 node tests/browser/system-campus-routes.cjs
```
