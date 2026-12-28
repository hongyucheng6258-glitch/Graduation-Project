# 梧桐校园的 Blender 工程

六个可编辑的 .blend 工程保留在本机，Git 只保存建模脚本和导出的网页资源。首次克隆后如需编辑，请按下方「从脚本重新生成」的命令创建所需工程。手工修改的 .blend 请另行备份。网页加载导出的 GLB 和贴图，运行时无需安装 Blender。

## 第一期 · 梧桐广场和图书馆

打开同目录的 `梧桐广场.blend` 可以修改模型。文件里有相机、太阳、贴图和场地参照物。

| 集合 | 网页中的用途 |
| --- | --- |
| wutong | 广场主树备用模型，在第三期主树无法加载时使用 |
| tree-court | 176 片木条、座椅底座和四圈石材铺装 |
| library-hall | 图书馆正立面、门厅、阅览层、遮阳板、天窗和屋顶百叶 |
| study-kit | 书包、肩带、眼镜和展开的书 |

图书馆主体、台阶和地面在 Blender 中是尺寸参照物。网页负责生成这些结构、门牌文字、自动门、人物、碰撞和导航。道具在工程里摆在长椅上，网页会将它们挂到人物的胸部、头部或阅读姿势的局部坐标系。

## 第二期 · 校园建筑群

打开 `校园建筑群.blend` 后可从总览相机切换到各楼相机。场地只用来对照位置和尺度。四栋建筑在源工程中使用校园世界坐标，绿植和配饰在网页中以原型复用。

| 集合 | 主要内容 |
| --- | --- |
| campus-union | 学生活动中心的红砖展廊、露台、桌椅和遮阳伞 |
| campus-study | 教学楼双翼、连廊和遮阳构件 |
| campus-life | 生活服务中心的拱廊、储物柜、花槽和弧形玻璃顶 |
| campus-office | 行政楼的柱廊、钟面和刻度 |
| campus-garden | 垂柳、灌木、花序和草丛 |
| campus-style | 发型、耳机、围巾和帽子 |

保留物体名后缀 `-near`、`-back` 和 `-roof`，分别控制近景、背面和屋顶的可见性。网页在建筑局部坐标的正面 8.05 米处对齐门厅，中央横向各约 2.56 米留给入口。门牌、台阶、自动门、时钟指针由网页绘制。调整露台时同步更新 `campus-layout.js` 中的 `terrace`，每桌的第一把椅子留给玩家，第二把给读者。

## 第三期 · 人物与林荫

打开 `人物与林荫.blend`。相机里有「向导近景」「人物全身」「梧桐树冠」和「林荫树种」四个视角。人物与树木在工程中分开陈列，导出时自动移回各自的局部原点。

| 集合 | 作用 |
| --- | --- |
| people-denim、people-cream、people-student | 三种近景人物，包含发型、面部、手指和服装。每人一个蒙皮网格 |
| tree-plane | 广场中央的梧桐，含根、主干和细枝 |
| tree-camphor、tree-ginkgo | 香樟与银杏，网页沿主路和教学楼两侧重复布置 |

保留人物的 `Portrait` 材质、17 根骨骼的名称和顺序、顶点组与静止姿势。原有角色提供动画和远景网格。近景人物网格直接绑定同一套动作，模型缺失或骨骼不匹配时继续显示原角色。人物 UV 的 U 通道按 1/8 分区，用于皮肤、上衣、长裤、书包、眼睑和头发，V 通道记录闭眼位移。树冠使用对应的 `Crownplane`、`Crowncamphor`、`Crownginkgo` 材质和 3 × 3 叶簇图集。树干使用 `Platanus` 材质。

## 第四期 · 校园人物与动作

打开 `校园人物与动作.blend`。四台相机分别用于预览「全身与挥手」「校园向导」「图书管理员」「学习助教」。时间轴为 1–72 帧，每秒 24 帧。可在姿态模式下调整右臂、手腕和颈部的关键帧，在网格形态键中编辑眨眼、微笑和发束摆动。网页中向导用双手拿地图，只使用点头和表情部分。行走、跑步和坐姿由网页控制。

- 保留集合 `cast-denim`、`cast-cream`、`cast-student`。每组包含一个蒙皮网格和一套骨架。保留 `CampusCast` 材质、顶点组、静止姿势和 19 根骨骼。两根新骨骼 `Fingers_L`、`Fingers_R` 必须分别是对应手腕的子骨骼。
- 近景使用 `Blink`、`Smile`、`Sway` 三个形态键。导出脚本每隔一帧采样右上臂、右前臂、右手、颈部和形态键，将 36 组数据写入 GLB 节点自定义属性 `greeting`。调整动作时保留帧段和四元数旋转模式。导出器在内存中恢复静止姿势，不会改写源工程。
- `cast_face.py` 和 `cast_hair.py` 在头部局部坐标中以毫米雕刻轮廓，Y 轴向上，Z 轴向前。UV 的 U 分区由 `cast_studio.py` 中的 `Actor.vertex` 编码。第 5 区保留眼部局部坐标，第 6 区沿发束展开，网页着色器据此绘制虹膜和发丝反光。
- 每人导出近景和中景（`-mid`）两份 GLB，共享骨架与材质。远景使用原始轻量角色。两份新模型均不可用时会尝试第三期人物，再回退到原始角色。网页的虹膜、发丝光泽、眼镜和手持道具请在校园内预览。

## 第五期 · 光影与服饰

打开 `光影与服饰.blend`，选择「服饰与人物总览」相机看全组，或切到第一排的向导、管理员、助教相机查看细节。三列分别沿用牛仔外套、宽松毛衣和短袖背包的基础骨架，每列四个造型。每人一套独立可编辑的姿态、网格、形态键和权重。时间轴与第四期一致。

| 编辑内容 | 约定 |
| --- | --- |
| 集合 | 保留 `atelier-denim-0` 到 `atelier-denim-3`，以及同编号的 `atelier-cream` 和 `atelier-student`。保留网格自定义属性 `look`，它决定服饰和发型编号 |
| 骨架 | 同列四人保留同一份静止骨架、19 个关节名称及层级。导出时共享第一套骨架，预览用的阵列位置不会写入运行时模型 |
| 形态键 | 保留 `Blink`、`Smile`、`Sway`、`Flex_L`、`Flex_R`。后两个键在网页根据左右肘和膝的弯曲程度调节褶皱 |
| 材质 | 保留 `CampusCast`、顶点颜色 `Tint`、分区 UV 和内嵌图像 `Campus relief`。Blender 用 Principled BSDF 预览皮肤和微表面。修改网格对象的视图显示颜色可预览上衣配色，这项设置仅供建模参考。浏览器使用共享图集、实时光照、肤色和服饰染色，最终观感以实机为准 |

`atelier.py` 在原始蒙皮上细分布料，定位肩、肘、腰、膝和裤脚受力点，沿衣物表面投射缝线、拉链和口袋，再以短距离射线把遮蔽烘入顶点颜色。`textile.py` 离线计算受压布片的起伏，烘焙毛孔、针织、斜纹和细棉布的切线偏移及明暗。左右上肢和下肢各自一侧共用一个褶皱权重，网页不运行实时布料解算。

每列导出一对 GLB。近景保留表情，中景保留骨骼和服装，远处使用原始人物生成的简化网格。近中景同时缺失时依次尝试第四期、第三期和原始人物。材质图集异步解码，未就绪时仍可探索校园。桌面端点选人物或靠近后按 E 打开对话，关闭后恢复原镜头。舒适模式关闭对话运镜。

## 第六期 · 林下花境和校园采光

打开 `林下花境.blend`，默认相机展示三组原型。保留集合 `campus-borders`、材质 `Hydrangea`（绣球）、`Woodland`（地被）、`FountainGrass`（观赏草）以及各网格的顶点颜色和 UV。原点放在根部，导出时清除横向陈列间距。生成脚本为 `borders.py`，首次创建使用 `python3 build.py --borders --generate`。只有需要重建且已备份手工修改时才加 `--replace`。

`campus-planting.js` 复用模型，在树池、圆形花坛、主路和湖边布置实例。远景只保留大株灌木和林冠，丢失花境模型时保留原有绿化。修改花坛中心时同步检查 `campus-layout.js` 的 `planters` 和寻路。日光、地面阴影和水面反射使用 `campus-rendering.js` 的同一套太阳方向。建筑窗格的光带和景物反射来自 `campus-glazing.js`，室内灯光和反射均为实时近似。

## 第七期 · 实景巡游与人物阴影

从首页或鸟瞰工具条选择「实景巡游」。每站 6 秒，使用方向键、触屏横滑或底部站点切换。舒适模式默认暂停，播放时使用静态机位。按 Esc 返回原来视角，点「从这里探索」进入本站的步行位置。可切换时段或保存无界面的 PNG。切换时段沿用校园全局设置。

`campus-tour.js` 记录九个场景的相机起止位置、方向、垂直视角和地面落脚点。增改站点时检查两个端点、运动中点和竖屏视角。落脚点会检查碰撞，默认使用第一人称。人物的关节投影和足底接触阴影由 `campus-contact.js` 合批，夜间保留脚下遮蔽。

## 第八期 · 分批加载与帧率

优先使用中景人物搭建校园。渲染首帧后异步加载纹理和三套近景人物，在同一骨架上替换细节。中景包缺失时先加载对应的近景包，两个级别都不可用时再尝试旧模型。手动画质保持选定的像素预算，自动画质根据连续采样窗口的平均帧率与慢帧占比调整分辨率。后台标签页暂停巡游。

在学生端目录执行 `npm test` 和 `npm run build`。用预览服务器启动生产包后，在项目的 `tests/browser` 下运行 `E2E_STUDENT_WEB_URL=http://127.0.0.1:4173 node system-campus-tour.cjs`。将地址替换为实际预览端口。脚本模拟近景人物下载延迟，覆盖九个站点、暂停、键盘、竖屏点选、下载、落地和退出。其余室内外回归见同目录下的 `system-campus-outdoors.cjs` 和 `system-campus-exploration.cjs`。

## 修改后导出

使用 Blender 4.5 LTS、Python 3 和 Node.js。先保存 Blender 文件，再在本目录执行以下命令。

```sh
# 第一期
python3 build.py
# 第二期
python3 build.py --districts
# 第三期
python3 build.py --habitat
# 第四期
python3 build.py --cast
# 第五期
python3 build.py --atelier
# 第六期
python3 build.py --borders
```

脚本优先使用环境变量 `BLENDER` 指定的可执行文件，也会查找系统路径和 macOS 的应用程序目录。压缩工具优先使用 `GLTFPACK` 或系统路径中的 gltfpack，否则通过 npm exec 运行 gltfpack 0.23.0。离线环境可把 `GLTFPACK` 指向本地可执行文件。

第五期还需要 Basis Universal 编码器。优先使用环境变量 `BASISU` 或系统中的 `basisu`，其余情况由 npm exec 调用 `@gpu-tex-enc/basis@1.16.4` 中对应平台的程序。

六条命令只读各自的源工程，按需选择其中一条即可。脚本检查集合、材质、顶点颜色和 UV，将对应的模型压缩后写入 `../../web/frontend/student/public/models/campus/`。重新加载学生端的 `/campus-3d` 页面即可查看。开发模式下可用以下命令启动学生端和运行模型检查。

```sh
cd ../../web/frontend/student
node --test src/features/campus3d/campus-landmarks.test.mjs src/features/campus3d/campus-performance.test.mjs src/features/campus3d/campus-conversation.test.mjs src/features/campus3d/campus-tour.test.mjs
npm run dev
```

## 编辑约定

- 1 个单位等于 1 米。建模函数使用 Three.js 的坐标系，`meshkit.py` 将 (x, y, z) 转为 Blender 的 (x, -z, y)。
- 保留集合和材质名、UV 图层及顶点颜色 `Tint`。保留用于切换远近细节的对象名后缀 `-detail` 和 `-roof`。玻璃的顶点颜色记录各扇窗的明暗差异。
- 图书馆中心位于网页坐标 (34, 0, -5)，绕竖轴旋转 -1.02 弧度。一层中间横向 ±4.08 米预留给自动门。改变建筑位置时同步检查 `campus-layout.js`、`campus-world.js` 和 `campus-entrances.js`。
- 树下座面高 0.581 米，交互点半径 4.16 米。若调整半径，请检查 `campus-pins.js` 的空位、`campus-life.js` 的读者位置和 `campus-layout.js` 的碰撞圆。
- 网页复用项目内的树皮、叶片、木纹和阅览室贴图。网页的风、玻璃反射与日夜灯光在 Three.js 中计算。若某个 GLB 无法解码，场景会单独启用对应的备用模型。

## 从脚本重新生成

`grove.py` 建立主树和座椅，`library.py` 建立图书馆，`props.py` 建立道具。`meshkit.py` 包含截面放样、体素重构及顶点环境遮蔽计算。`make.py` 负责组装工程和调用 Blender 导出器。

源文件缺失时运行 `python3 build.py --generate`。已有源文件时，只有 `python3 build.py --generate --replace` 会覆盖它。覆盖会丢失手动修改，请先另存副本。

`district_scene.py` 组装第二期工程，`districts.py`、`planting.py`、`wardrobe.py` 分别生成建筑、植被和配饰。创建第二期工程时使用 `python3 build.py --districts --generate`。只有需要从脚本重建并覆盖第二期源文件时才使用 `python3 build.py --districts --generate --replace`，这会丢失该文件内手动完成的修改。

`habitat.py` 组装第三期工程。`students.py` 读取本地原始模型的骨架和服装，`portraits.py` 生成人物面部和头发，`arboretum.py` 生成树木。署名和许可见网页模型目录下的 `CREDITS.txt`。需要更新香樟或银杏的叶簇时，先在本目录执行 `node leaf-atlas.cjs`，使用项目已有的 Playwright 与 Chromium 重绘两张 WebP。Blender 中的贴图为内嵌副本，手动修改的工程应同步替换并重新打包贴图。

首次生成第三期工程用 `python3 build.py --habitat --generate`。附加 `--replace` 会覆盖已有的 `人物与林荫.blend`，如有人工修改先备份。日常导出只需 `python3 build.py --habitat`。导出后运行上方的模型检查，验证网格、权重、骨骼矩阵、叶片 UV 和面数。

第四期由 `cast_studio.py` 组装，复用本地原始角色的骨架和服饰。首次生成时运行 `python3 build.py --cast --generate`。若要用脚本覆盖已有的 `校园人物与动作.blend`，先备份手工修改，再运行 `python3 build.py --cast --generate --replace`。日常修改后只需保存并执行 `python3 build.py --cast`。

第五期首次创建用 `python3 build.py --atelier --generate`。日常编辑后用 `python3 build.py --atelier` 读取已保存的源文件并生成六份 GLB 和一份带 11 层 mip 的 `relief.ktx2`。如需从脚本覆盖整套造型和贴图，先另存手工修改，再执行 `python3 build.py --atelier --generate --replace`。其余源工程均保持独立。

## 湖岸倒影

`shore.webp` 是从湖心水面向外渲染的环形贴图。水面根据观察位置修正采样方向，随风和时段变化。人物不会出现在倒影里。低画质和贴图尚未加载时使用程序生成的水面。

如果移动了岸边树木或建筑，先重新导出 GLB，再启动学生端 Vite 开发服务器。脚本使用 `tests/browser` 的 Playwright 和 Chromium，在本目录执行 `node bake-shore.cjs` 可更新贴图。默认连接 `http://127.0.0.1:5173`，也可以用 `E2E_STUDENT_WEB_URL` 指定本地开发地址。仅修改人物或室内陈设时无需更新。
