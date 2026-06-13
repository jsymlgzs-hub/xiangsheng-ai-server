# Render 最简单部署步骤

## 1. 准备

你需要：

- 一个 GitHub 账号
- 一个 Render 账号：https://render.com
- 你的 OpenAI API Key

## 2. 上传代码到 GitHub

把 `xiangsheng-ai-server` 这个目录上传成一个 GitHub 仓库。

仓库名建议：

```text
xiangsheng-ai-server
```

## 3. 在 Render 创建服务

1. 打开 Render。
2. 点 `New +`。
3. 选择 `Web Service`。
4. 连接 GitHub 仓库 `xiangsheng-ai-server`。
5. 设置：

```text
Name: xiangsheng-ai-server
Runtime: Node
Build Command: npm install
Start Command: npm start
```

## 4. 填环境变量

在 Render 的 Environment 里添加：

```text
OPENAI_API_KEY=你的 OpenAI API Key
```

不要把 Key 发给别人。

## 5. 部署完成

Render 会给你一个网址，类似：

```text
https://xiangsheng-ai-server.onrender.com
```

打开这个网址，如果看到：

```json
{"ok":true}
```

说明后端启动成功。

## 6. 填回小程序

打开：

```text
virtual-human-miniprogram/pages/index/config.js
```

把：

```js
apiBaseUrl: 'https://your-server-domain.example.com'
```

改成你的 Render 地址。

## 7. 微信后台配置合法域名

小程序正式上线前，需要进入微信公众平台：

```text
开发管理 → 开发设置 → 服务器域名
```

把你的 Render 域名填到：

```text
request 合法域名
uploadFile 合法域名
downloadFile 合法域名
```

开发者工具测试时，可以先勾选“不校验合法域名”。
