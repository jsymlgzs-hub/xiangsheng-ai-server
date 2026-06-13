# 像生AI后端

这是给微信小程序用的海外后端。它用“任务模式”生成图片，避免微信云函数 60 秒超时。

## 工作方式

```text
小程序上传图片
后端立刻返回 taskId
后端慢慢调用 OpenAI 生成图片
小程序每 2 秒查询一次结果
完成后显示图片
```

## 本地运行

1. 安装 Node.js 18 或更高版本。
2. 进入这个目录：

```bash
cd xiangsheng-ai-server
```

3. 安装依赖：

```bash
npm install
```

4. 复制环境变量文件：

```bash
copy .env.example .env
```

5. 打开 `.env`，填入你的 OpenAI API Key：

```text
OPENAI_API_KEY=sk-你的key
```

6. 启动：

```bash
npm run dev
```

看到这个就表示启动成功：

```text
xiangsheng-ai-server listening on port 3000
```

## 部署建议

推荐先用 Render 或 Railway，选择 Node 服务，部署这个目录。

如果你是第一次部署，直接看 `RENDER_DEPLOY.md`。

需要配置环境变量：

```text
OPENAI_API_KEY=你的 OpenAI API Key
```

部署成功后会得到一个 HTTPS 地址，例如：

```text
https://xiangsheng-ai-server.onrender.com
```

把这个地址填到小程序的 `pages/index/config.js` 里。

## 接口

创建任务：

```text
POST /api/tasks
```

表单字段：

- `image`：图片文件
- `mode`：`realistic`、`id_photo`、`avatar`
- `featureHint`：用户补充描述

查询任务：

```text
GET /api/tasks/:id
```

状态：

- `processing`：生成中
- `done`：完成
- `failed`：失败

## 注意

当前版本把任务结果存在内存里，适合 MVP 测试。服务器重启后任务会丢失。正式商业化时建议改成数据库和对象存储。
