# 必读

**你配置 [EXPORT_FILE](https://github.com/yumu-bot/yumu-image/releases/download/v0.8.2/ExportFileV3.zip) 了吗？**

**下载解压 release 里提供的 ExportFileV3.zip，并解压到任意一个目录，并在启动的时候给程序指定它的位置！**

**不然渲染出来的图片会缺失素材！**

# 运行环境

## 必需

- bun v1.4.2

绘图程序默认会连接端口 `8388`（websocket 客户端）。

请确保端口不被其他程序占用。

## .env 文件配置

绘图模块提供多个环境变量导入，方便您自行调节。

缓存路径：node 获取您操作系统的缓存文件夹下的 n-bot 文件夹。如果您配置好了下面的环境变量，则不用考虑这个。

| 变量名称 | 默认值 | 解释 |
| :-: | :-: | :-: |
| EXPORT_FILE | /home/spring/work/img/ExportFileV3 | 资源文件的本地路径。**必需** |
| PORT | 8388 | 与主程序通信的端口。**一般不用改** |
| OSU_BUFFER_PATH | 缓存路径/osufile | 存储 .osu 文件的地方，可以与主程序相同。 |
| BUFFER_PATH | 缓存路径/buffer | 存储图像缓存的地方，采用了 sharp 压缩，预期每文件平均占用 70~200KB。<br />会默认存储 webp，保证存储空间和质量。不受 IMAGE_FORMAT 变量影响。 |
| USE_PROXY | false | 是否使用代理。 |
| OSUFILE_NO_PROXY | false | 是否禁用 osu 文件下载时的代理。<br />因为现在 ppy 拦掉了所有主站异常请求，所以您可能无法使用节点污染严重的代理下载 osu 文件。<br />此时需要设为 true。 |
| PROXY_SCHEME | http | 代理的协议类型。 |
| PROXY_HOST | 127.0.0.1 | 代理的地址。 |
| PROXY_PORT | 7890 | 代理的端口。 |
| FORCE_IPV4 | true | 是否强制出站流量只使用 IPv4。<br />适用于代理节点/中转没有 IPv6 出口、目标域名同时有 AAAA 记录时一直超时的情况。<br />开启后通过代理的请求会先在本地解析成 IPv4 再 CONNECT，并保留原始 SNI/Host；设为 false 可关闭。 |
| DIFF_SCHEME | http | 单图背景服务的协议。<br />与 DIFF_HOST、DIFF_PORT 一起配置；未配置 DIFF_HOST/DIFF_PORT 时不启用该服务，回退到 osu 直连。 |
| DIFF_HOST | - | 单图背景服务的地址。 |
| DIFF_PORT | - | 单图背景服务的端口。 |
| DIFF_AUTH | - | 单图背景服务的鉴权值，请求时发送 `Authentication: Bearer ...`。<br />可填 `admin xxx`，也可填完整的 `Bearer admin xxx`。 |
| IMAGE_FORMAT | jpg | 绘图模块返回的图片格式。可以使用 webp、jpg、png。<br />强烈推荐使用 webp，但是某些神秘 qq 客户端会出现缩略图预览问题。 |
| ADVANCED_FORMAT | webp | 部分需要玩家点开的超大面板（无需考虑缩略图预览问题时），会自动使用这个格式。**一般不用改** |
| CHROME_PROFILE_ROOT | ~/.cache/yumu-image/chrome-profiles | 每个 Bun 进程独享的 Chromium profile 根目录。**多进程部署建议指到服务数据盘**，不要放在 /tmp。 |
| SVG_RENDER_POOL_SIZE | 1 | 每个 Bun 进程的 WebView 页面池大小。主程序 `MAX_CONCURRENT` 为 1 时保持 1 即可。 |
| SVG_IDLE_KEEP | 1 | 空闲时最多保留的页面数，多余的页面会被关闭。 |
| SVG_IDLE_TIMEOUT | 60000 | 空闲页面保留多久后关闭（毫秒）。 |
| SVG_RENDER_TIMEOUT | 20000 | 单次渲染任务总超时（毫秒），应小于主程序的 30s 熔断。 |
| SVG_CHROME_ARGS | - | 追加给 Chromium 的启动参数（空格分隔），用于减少缓存写入等调优。 |
| SHUTDOWN_DRAIN_TIMEOUT | 15000 | 退出时等待在途任务结束的超时（毫秒）。 |
| SHUTDOWN_CLOSE_TIMEOUT | 15000 | 退出时等待关闭浏览器/profile 的总超时（毫秒）。 |

### Windows 运行

```bash
chcp 65001

set EXPORT_FILE="D:\ExportFileV3" <-- 自己改

yarn start
```

npm start 也行。

### Linux 运行

```bash
#!/usr/bin/zsh

set -e

cd /home/spring/code/nowbot_image/ || {
    echo "无法访问 image 目录"
    exit 1
}

export EXPORT_FILE=/home/spring/work/img/ExportFileV3
export PORT=8388
export USE_PROXY=true
export OSUFILE_NO_PROXY=true

echo "安装依赖..."
npm install --omit=dev
echo "依赖安装完成"

if pboss describe main > /dev/null 2>&1
then
  echo "重启现有集群"
  pboss reload main --update-env
  #pboss restart main.js
else
  echo "启动新集群"
  pboss start main.js --name "main" -i 2
  #pboss start main.js
fi
```

你配置 EXPORT_FILE 了吗？我刚刚好像没有提到。

可以使用 pboss 运行。你应该能自己解决。

不一定要集群运行，你自己运行的时候可直接 pboss start main.js。

### 多进程部署

Bun 的 chrome backend **每个 Bun 进程启动一个 Chromium 主进程**。本项目通过 `backend.url: false` 强制各进程使用自己的浏览器，避免自动连接到同一个 Chrome。生产环境起多个进程时：

- 每个进程会自动使用独立的 Chromium profile（`instance-<pid>-<随机串>`），互不干扰；
- 启动时只清理 `CHROME_PROFILE_ROOT` 下已退出或过期的实例，不会扫描或删除 `/tmp` 里其他实例的 `.bun-chrome`；
- profile 默认在 `~/.cache/yumu-image/chrome-profiles`，建议用 `CHROME_PROFILE_ROOT` 指到服务数据盘；
- 减少 Chromium 主进程数量的根本方式是减少 Bun 进程数；`SVG_RENDER_POOL_SIZE` 只影响每个进程里的页面/渲染进程数量；
- 如果改为单 Bun 进程 + 更高并发，可同时调大 `MAX_CONCURRENT` 和 `SVG_RENDER_POOL_SIZE`；
- 进程收到 `SIGINT` / `SIGTERM` 时会停止接收新任务、等待在途任务、关闭页面和 Chromium，并释放自己的 profile。

## 可选

简称你必然会踩到的坑

- 你配置 EXPORT_FILE 了吗？
- maimai 和 Chunithm 组件的歌曲背景，貌似会在特定情况和环境下，无法通过源站的 js 挑战。
  - 开发者在 windows 环境下可以正常补充下载，但是 linux 完全不行。
  - 这样下载到的图片会是挑战本身，而不是真正的歌曲背景。
  - 如果您要使用类似功能，可以在 ExportFileV3/Maimai/Cover 和 ExportFileV3/Chunithm/Cover 中，存放你获取到的歌曲背景。
  - 你需要自己找歌曲背景。

# 致谢和版权声明

- [EndfieldByButan.ttf](https://github.com/lhclbt/Endfield_Font)：
  - [鹰角网络 (HYPERGRYPH)](https://www.hypergryph.com/) 拥有该文字的最终解释权和所有权。
- 部分美术素材（歌曲封面）：
  - 来源：[落雪咖啡屋](https://maimai.lxns.net/docs)
  - 版权归世嘉 (SEGA) 和华立科技 (WAHLAP) 所有。

# 功能对应表

## 普通面板

- A: 没有额外功能区，只有卡片的面板，这种面板一般来说尺寸是 1920x1080。下面的可用空间是 790x1080。
  - A1: 好友面板 F
  - A2: 过审面板 Q
  - A3: 榜单 L
  - A4: 最好成绩（包括今日）T/B
  - A5: 多成绩 PS/RS
  - A6: 帮助和维基 MD/H/W
  - A7: 理论最好成绩 BF
  - A8: 猜歌 G
  - A9: 战队 TM
  - A10: 奖牌 BD
  - A11: 客串谱师 GD
  - A12: 最多游玩 E
  - A13: 探索谱面 E
  - A14: 玩家谱面 E
  - A15: 顶流成绩 TP
  - A16: 群内榜单 LG
  - A17: 群组统计 GF
- B: PPM 评分系统 PM
  - B1: PP- PM/PV
  - B2: 骂娘谱面解析 MM
  - B3: PP+ PP/PA/PX
  - K: 即现在的 K/KV
- C: MRA 斗力系统 RA (严格意义上说这也符合 A 类面板的标准，但是没纳入进去)
  - C2: SRA 斗力系统 SA
- D: 个人信息 IL
  - D2 老婆信息 IW
  - D3 新版个人信息 I
- E: 
  - E5: 新成绩 B/P/R/S
  - E7: 对局当前谱面 ST
  - E10: 封面成绩 BW/PW/RW/SW
- F: 比赛监控 MN
  - F4: 单次对局 MR/RR
- H: 图池系统 GP
- J: 最好成绩分析 BA V2
  - J2: 最好成绩分析 BA V3
- K: 技巧分析
- M: 
  - M2: 谱师信息 IM V2
- N: 提名流程 N
- R: 谱面信息 M V2
- S: 排位信息 RI
- T: 流行谱面 PU
- U: 最佳朋友 F
-
- MA: 舞萌最好成绩 X/MB
- MA2: 中二最好成绩 Y/CB
- MF: 舞萌歌曲筛选 MF
- ME: 舞萌最好单曲成绩 X/MB
- MS: 舞萌歌曲信息 MS
- MV: 舞萌牌子信息 MV

## 额外面板

- Alpha 文字面板
- Beta 一个超帅的新面板 // 但是为什么弃用了呢
- Gamma 成绩和信息简版 IC/PC
- Delta XinRan 比赛面板 KT
- Epsilon 截图用头像 OA
- Zeta 截图用头像 OC
- Eta 千变万化 B/P/R/S
- Theta 图表面板 CT

## 卡片

- A: 可以在默认大小 (A) 里铺 4x3 的卡片
  - A1: 个人信息 430x210
  - A2: 谱面信息 430x210
  - A3: 用于 Q（A2）面板的谱面卡片
  - A4: 用于 L（A3）面板的成绩卡片，915x62
  - A5: 用于搜索 O (A8) 面板的谱面卡片
- B: PPM 评分系统 (B) 的卡片
  - B1: 左边默认卡片
  - B2: 中间卡片
- C: 用于 RA、BP、TBP (C、A4) 面板的玩家或谱面卡片 900x110
  - C2: 用于 BD (A10) 面板的徽章卡片
- D: I (D) 面板的（最近成绩）谱面卡片 310x80
  - D0: 用于 I（D0）面板的（最好成绩）谱面卡片 70x50，已经弃用
  - D2: 用于 I（D2）面板的（最好成绩）谱面卡片 70x50
- F: 比赛监控 MN (F) 的对局卡片
  - F2: 用于单次对局 MR/RR (F3) 面板的卡片
  - F3: 同上
  - F4: 用于对局面板 (F4) 的小卡片（右队会交换上半区布局）
  - F5: 用于对局面板 (F4) 的大卡片，占 2x2 小卡片的位置
- H: 图池系统 MP (H) 的谱面卡片
- I: 
  - I3: 用于舞萌最好成绩 X/Y (MA) 面板的卡片
  - I4: 用于 osu! 大量成绩的小卡片 (A4/A5)
- J: 
- K: 用于 K (K) 面板的卡片
- MF: 用于舞萌歌曲 (MF) 的谱面卡片
- MS: 用于舞萌 (MS) 的成绩卡片

## 组件

- D: 重置版 I (D) 面板的拆分部分
- E: 重置版 PRS（E）面板的拆分部分
  - E1: 谱面信息部分
  - E2: 成绩部分
  - E3: 四维和密度部分
  - E4: 谱面 PP 分布
  - E5: 谱面信息
- J: 用于 BA（J）面板的统计部分，内含 I4
- IM: 谱师信息 IM 面板的拆分部分
- MD: 可以显示 Markdown 的成绩
