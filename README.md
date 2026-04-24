# 平面设计风格库

这是一个本地静态网页，用来把一组平面设计风格图片整理成可浏览、可复刻、也方便 AI 读取的风格库。

## 打开方式

直接打开：

```text
index.html
```

如果要给只能读取 HTTP URL 的工具使用，可以在这个目录启动一个本地静态服务：

```bash
python3 -m http.server 5177
```

然后访问：

```text
http://127.0.0.1:5177/
```

## AI 读取入口

结构化数据在：

```text
data/ai-context.json
```

用户说“第一种风格”时，对应的是 `styleNumber: 1` 的“复古中国航天海报风格”。

## 增加新风格

1. 在 `assets/` 下放一组新图片。
2. 在 `data/styles.js` 增加一个新的 style 对象，并设置 `displaySize`。
3. 在 `data/ai-context.json` 增加同样的 AI 上下文。
