# 厦门理工学院集美校区 · Cycles 工程

五个静帧共用一个米制模型。时间轴 1 到 5 帧分别绑定西南大门、三鉴湖、图文信息中心、林荫大道和校园鸟瞰的相机、太阳、天空、曝光与雾效。相机之间是切换，适合逐张渲染。打开生成的工程，选帧后按 F12 即可。编辑过的工程请另存，避免被下次生成覆盖。

## 从本仓库重建

在 Windows PowerShell 中进入仓库根目录。使用 Blender 5.2、Node.js 24、Python 3，以及本机的楷体和 Times New Roman Bold。默认使用 NVIDIA OptiX，未找到设备时使用 CPU。首次使用可在隔离的工作目录中准备依赖。

```powershell
$env:XMUT_ART = Join-Path (Split-Path $PWD) '集美校区-重新生成'
$blender = 'E:\blender\blender.exe'
$src = 'design-assets/xmut/cycles'
$work = Join-Path $env:XMUT_ART 'work'
New-Item -ItemType Directory -Path $work -Force | Out-Null
$env:PYTHONUTF8 = '1'
$env:PYTHONPATH = Join-Path $work 'fontlib'
python -m pip install --target "$work/fontlib" fonttools brotli
python -c "from fontTools.ttLib import TTFont;import os;f=TTFont('web/frontend/student/public/models/xmut/lettering.woff2');f.flavor=None;f.save(os.path.join(os.environ['XMUT_ART'],'work','lettering.ttf'))"
foreach ($step in 'prepare','assemble') {
  & $blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P "$src/$step.py"
  if ($LASTEXITCODE) { throw "$step failed" }
}
$env:XMUT_SHOTS = '1,2,3,4,5'
$env:XMUT_WIDTH = '3840'
$env:XMUT_SPP = '48'
$env:XMUT_DEST = '4K'
$env:XMUT_SAVE = 'yes'
& $blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P "$src/shoot.py"
```

小样可将宽度改成 960、采样上限改成 6，另选输出文件夹。只渲染第三张时，设置 `$env:XMUT_SHOTS = '3'`。如果要保留已保存的工程，在小样阶段移除 `XMUT_SAVE` 环境变量。更换字体可以设置 `XMUT_CJK` 和 `XMUT_LATIN`。

- `prepare.py` 以 `XMUT_STUDIO` 模式调用上级建模脚本，复用场地、建筑、地形和坐标，跳过网页端的顶点光照烘焙与资源写入。
- `assemble.py` 用 `campus.py`、`botany.py`、`streets.py` 和 `materials.py` 增加材质、几何字、树木、湿地和道路细节。
- `shoot.py` 设置相机与光照，打包项目自带的天空图，执行 Cycles 渲染。输出图为 16∶9 PNG。
- `bake_web.py` 用正交相机单独计算无方向的环境遮蔽，红通道对应既有地面接触图，绿蓝通道保留给草地与路缘。校名导出到局部坐标，运行时直接沿用原字牌的机位和朝向。

## 重建自由漫游光照

浏览器用 Three.js 渲染，运行时只读取静态资源。烘焙需要前面的 `work/campus.blend`、当前学生端的 GLB 和依赖，以及带 libwebp 的 FFmpeg。以下命令从仓库根目录运行。重新导出 GLB、更改布局、地形或建筑遮挡物后，同步重建场景和光照。最后的打包命令会更新学生端的五份光照文件。

```powershell
$env:XMUT_ART = Join-Path (Split-Path $PWD) '厦门理工学院-Cycles'
$blender = 'E:\blender\blender.exe'
$src = 'design-assets/xmut/cycles'
$env:XMUT_TEST_KIT = $null
$env:XMUT_LIGHT_SPP = $null
node "$src/lightmap.mjs"
if ($LASTEXITCODE) { throw 'Lightmap UVs failed' }
foreach ($pass in 'facades', 'ground') {
  $env:XMUT_PASS = $pass
  foreach ($sun in '', 'morning', 'noon', 'afternoon') {
    $env:XMUT_SOLAR = $sun
    & $blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P "$src/bake_light.py"
    if ($LASTEXITCODE) { throw "Cycles failed for $pass $sun" }
  }
}
$env:XMUT_SOLAR = $null
$env:XMUT_PASS = $null
node "$src/pack_light.mjs"
if ($LASTEXITCODE) { throw 'Lightmap packaging failed' }
node design-assets/xmut/check-models.mjs
npm.cmd --prefix web/frontend/student test
```

在没有 OptiX 的机器上可先设置 `$env:XMUT_DEVICE = 'CPU'`。试烘焙时，先设置 `$env:XMUT_TEST_KIT = 'Gate'` 和 `$env:XMUT_LIGHT_SPP = '32'`，再运行生成 UV 和 Blender 的步骤。试样保存在 `work/test-light`，正式中间文件在 `work/light`。

| 文件 | 用途 |
| --- | --- |
| `facades-uv.bin` | 用与浏览器相同的 Meshopt 解码器读取模型。按硬边分图块，存储归一化 UV 和复用建筑的横向步长。实例裁剪时同步更新索引。 |
| `facades.webp` | 4096 × 4096，192 采样。43 处建筑与构筑物的墙体、屋顶、玻璃和近景构件共 96 个部件，含重复放置共 116 个实例。 |
| `terrain.webp` | 3072 × 3072，80 采样。正交投影覆盖 X 从 −512 到 768 米，Z 从 −768 到 512 米。北在上。地形、道路、运动场、步道和水面参与采样。 |
| `facades-sun.webp` 和 `terrain-sun.webp` | 分别为 2048 × 2048 和 1536 × 1536，每时段 128 采样。R、G、B 依次存储 10:00、12:15、14:30 的太阳间接漫反射亮度。 |

天光和物体之间的反射使用线性 RGB，最多三次漫反射。方向光只烘焙反射分量，实际日照和移动阴影继续由级联阴影贴图计算。时段之间线性插值，范围外使用相邻时段，强度跟随太阳高度和天气，夜晚关闭太阳反射。树木、花草和设施根据位置从地面取样，随高度减弱。地道沿用内部照明，水面和玻璃保留实时反射逻辑。每个水平位置只记录一个地表高度，因此多层通道和树冠使用近似光照。

缺少 4096 纹理或 gzip 解压支持时，建筑沿用模型自带的顶点明暗。地面图不可用时，自动回退到接触遮蔽图。太阳反射图可独立缺失。触摸设备会缩小地面纹理。测试文件 `lightmaps.test.mjs` 会逐一加载当前 GLB，核对位置、展开范围、实例重排、天气权重与文件尺寸。

## 更新立体校名和备用接触遮蔽图

仅在需要更新网页效果时运行以下步骤。将先在工作目录中生成文件，核对后覆盖学生端的两份静态资源。

```powershell
npm.cmd install --prefix "$work/tools" --no-audit --no-fund gltfpack@0.23.0
& $blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P "$src/bake_web.py"
if ($LASTEXITCODE) { throw 'Bake failed' }
& "$work/tools/node_modules/.bin/gltfpack.cmd" -i "$work/letters.glb" -o "$work/gate-title.glb" -cc -kn -km -vp 15 -si 0.117
if ($LASTEXITCODE) { throw 'Compression failed' }
$dest = 'web/frontend/student/public/models/xmut/cycles'
Copy-Item "$work/gate-title.glb","$work/ground-ao.png" -Destination $dest
node design-assets/xmut/check-models.mjs
npm.cmd --prefix web/frontend/student test
```

## 还原范围与素材

布局数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，采用 ODbL 1.0。天空使用项目中 [Poly Haven 的 Kloofendal 48d Partly Cloudy Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) 的 WebP 版本，采用 CC0。校名取自项目中的 Ma Shan Zheng 字体子集，见 [OFL 许可](../../../web/frontend/student/public/models/xmut/OFL.txt)。建筑依据、近似尺寸和校徽示意说明见[校园建模记录](../README.md)。渲染新增的近景树位、灯光和水面参数用于表现，未进行现场测绘。
