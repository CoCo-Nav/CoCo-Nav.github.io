# CoCo 项目主页

浏览器可直接打开 `index.html`。页面默认显示英文，右上角可切换中文。静态文件可部署到任意子目录，建议服务器支持 HTTP Range 以便快速定位视频。网页运行使用本地字体、图像、H.264 视频和 JavaScript。外部 GitHub 链接需要网络。

在 项目根目录启动本地预览

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory .project_page
```

[英文版](http://127.0.0.1:8000/) · [中文版](http://127.0.0.1:8000/?lang=zh)

当前工作区的 Git 忽略规则包含 `.project_page`。发布静态站点时复制入口、脚本、样式和整个 `assets` 目录。浏览器无需安装仿真器。要导出单文件离线版，可运行 `python .project_page/tools/portable.py /tmp/CoCo-Interactive.html`。可加 `--media 目录` 使用同名的轻量 MP4、PDF 副本。替换视频应保持帧率和总帧数。

## 访客体验

- **首屏**　20 秒的 Blender 动画演示绕开交谈人群、礼让骑行者、等灯过街与绕行施工区。点图标切换场景，点技能名查看对应情境的 Python 函数。动画中的名称为界面简写，源码面板显示技能库注册名。
- **测试回放**　点击首屏的“观看实测”，可选择 CityNav 或 ABotN-Bench。两个基准各有三条完整路线，依次连播。CityNav 默认按仿真时间 6 倍速播放，ABotN 默认按展示视频原速播放。可拖动时间轴或跳至关键时刻。暂停后点击“查看当前生效的技能”，读取这一控制步激活的全部技能。抵达画面对应最后一次控制决策后的状态。
- **方法**　五组单步输入展示多项技能如何协同控制速度、间距和横向偏移。可以查看当前技能或 34 项完整技能库。
- **CityNav**　六段穿越镜头共 30 秒。可直接跳转地点、全屏播放或切换到论文中的十种风格图。启用系统“减少动态效果”后，视频等待手动播放。滚动离开、切到后台或打开弹窗时自动暂停视频。
- **导航挑战**　两关都以橙色旗为终点。点击开始后用方向键或 WASD 操控，空格或 P 暂停。手机可点按地图设置目标或按住拖动。切出窗口、滚动离开会暂停游戏。最高通关分保存在浏览器本地。
- **结果与资源**　可按数据集和指标切换排序。回放区右上角链接直达相应分集的结果，结果区可返回对应的 ABotN 案例。支持下载 CityNav 和 ABotN 实验 CSV、英文论文、技能库与 BibTeX。资源区提供 [GitHub](https://github.com/CoCo-Nav/CoCo.git) 和 [Project Page](https://github.com/CoCo-Nav/CoCo-Nav.github.io) 入口，arXiv 显示“即将上线”。三维查看器支持旋转、缩放和传感器布局查看。

## 游戏计分

每关初始 100 分。路口限时 32 秒，街市限时 36 秒。行进中进入行人或交谈人群的蓝色区域扣 6 分，碰到行人另扣 12 分。路口红灯进入车道扣 18 分，偏离斑马线扣 12 分，碰车扣 20 分并回到路缘。连续接触同一对象只计一次。前 7 秒免计时扣分，之后每满 2 秒扣 1 分。超时得 0 分。游戏采用独立计分，论文数据由 CityNav 评测器产生。

## 录像和实验数据

### CityNav

三条回放使用 CoCo v105 在 CityNav 500 条测试任务上的成功记录。原始测试每 10 秒保存一张图片。这里从控制日志重放动作，在 CityNav-Streets 的电影光照下为每个决策步与最终状态重新渲染前置相机。

| 路线 | 引导 | 仿真时间 | 安全分 | 视频帧数 |
| --- | --- | ---: | ---: | ---: |
| plaza-08-s08 | C | 331.15 s | 100 | 3,313 |
| clinic-08-s19 | B | 285.25 s | 80 | 2,854 |
| boulevard-08-s09 | A | 291.30 s | 90 | 2,914 |

重放校验包含位姿、终止时刻、到达状态、安全分和步数。位姿误差容限为 0.0001 米和 0.0001 弧度。仿真每秒 10 次决策，视频以 30 fps 编码，原生播放速度为仿真时间的 3 倍。网页时间轴显示仿真时间。灰线为本次完整实走轨迹，橙线为已走部分。检测框取自原始日志，限前向距离 10 米内、置信度至少 0.5 的检测。技能与速度均来自对应决策步。

CityNav 全集上，CoCo 安全完成 168 条，Qwen3.8-27B Plan 完成 80 条。首页的 2.10 倍来自这两组安全成功率。各方法按报告中的引导和控制器配置运行。稀疏目标匹配子集单列于 Track A。技能示意和风格图来自论文配图。详见[素材与授权](assets/credits.md)。

### ABotN-Bench

案例均为 CoCo v105 在对应 3DGS 场景中重新执行的闭环任务，碰撞计数均为零。视频逐段连接真实决策位姿，并在原场景内渲染过渡视角，每秒 24 帧。相机画面、方向箭头和直线距离随展示视角变化。步数和技能只在决策点更新。时间轴按视频时长显示，右侧 SPL 对应单条任务，分集成功率来自原始全量评测。

| 分集 | 场景与任务 | 决策步数 | 终点距离 | 单条 SPL |
| --- | --- | ---: | ---: | ---: |
| PointBench Outdoor | cross1 / traj_11 | 53 | 0.1044 m | 97.96% |
| PointBench Indoor | 0813_841249 / traj_11 | 42 | 0.4989 m | 96.23% |
| POIBench | 20260212163520 / traj_2 | 12 | 1.6009 m | 100% |

两条 PointBench 复跑的任务结果与原始结果逐字段一致。POIBench 原记录的终点距离为 1.5992 米，与视频复跑相差约 1.7 毫米，步数、成功判定、碰撞数和 SPL 一致。[628 条任务数据](assets/data/ABotN-results.csv)保留原始全量评测记录。

POIBench 对照数据来自 [ABot-N1 报告表 5](https://arxiv.org/abs/2607.10383)。† 表示单任务版本。CoCo 使用入口坐标，ABot-N1 使用店名和三视角图像。由视觉智能体定位入口并提供航点属于未来工作。

## 重新导出

下列命令在 项目根目录执行。生成素材需要项目的原始数据、视觉资产、Node.js、Python 及带 libx264 和 WebP 的 FFmpeg。可用 `FFMPEG` 指定可执行文件。使用新工作目录可避免重用上一轮的图像。

```sh
work=$(mktemp -d)
python .project_page/tools/refresh.py
```

`refresh.py` 同步英文 PDF、实验表、技能库与情境记录。更新实验后请同时核对首页统计与文案。

### 首屏动画和三维网格

使用带 bpy 4.5.3 的 Python 3.11、Liberation 字体、项目的 `assets/visual` 和支持 OptiX 的显卡。可用 `GPU` 指定显卡序号，用 `TEST=9` 渲染指定帧。仅导出网格时无需显卡。

```sh
python .project_page/tools/hero.py mesh
for shot in 0 1 2 3
do
  HERO_DEST="$work" GPU=0 python .project_page/tools/hero.py "$shot"
done
bash .project_page/tools/films.sh skills "$work"
```

### 测试回放和穿越镜头

使用项目的 CityNav-Streets 本地渲染服务。在独立终端运行 `bash tools/visual/run.sh --native --photo-gpu 0 --port 22310`。抓帧脚本依赖 requests 和 NumPy。测试日志位于 `.eden/results/citynav_coap_v105_test/coap`。

```sh
python .project_page/tools/replays.py "$work" --capture --gpu 0
node .project_page/tools/flight.mjs "$work"
python .project_page/tools/flight.py "$work" "$work/flight"
python .project_page/tools/capture.py "$work/flight" 0
bash .project_page/tools/films.sh flight "$work/flight"
```

已有完整帧和轨迹校验结果时，`python .project_page/tools/replays.py "$work"` 仅重建回放数据。

### ABotN-Bench 复跑与回放

需要父项目的 ABotN 运行环境、3DGS 数据和 v105 评测结果。先在一个终端运行 `ABOTN_RENDER_GPUS=0 bash scripts/run_abotn_render_server.sh`，再在另一个终端执行

```sh
source tools/eden/env.sh
work=$(mktemp -d)
CUDA_VISIBLE_DEVICES=0 COAP_VISION_GPU=0 HF_HUB_OFFLINE=1 \
  "$EDEN_PY" .project_page/tools/abotn.py "$work" --capture --port 7036
```

脚本在新工作目录中生成任务结果、位姿、技能调用记录和 3DGS 相机帧。它核对原始任务的步数、成功判定、碰撞、SPL、路程和终点距离，再导出三条视频、封面与 `assets/data/abotn.js`。已有完整素材时可省略 `--capture`，仅更新数据时使用 `--data-only`。
