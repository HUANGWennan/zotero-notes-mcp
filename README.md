# Zotero Notes MCP

[中文](#chinese) · [English](#english)

<a name="chinese"></a>
## 中文

[下载 Zotero 10/11 插件 / Download XPI](https://github.com/HUANGWennan/zotero-notes-mcp/releases/download/v1.0.3/zotero-notes-mcp-1.0.3.xpi)

面向个人库的本地 MCP 服务。可以检索笔记、读取大纲、预览修改、跨笔记复制分支、校验 LaTeX 和恢复快照。服务端使用 stdio，插件通过本机 Zotero HTTP 接口核验随机令牌。只连接可信的 MCP 客户端，它能读写个人笔记。提交给模型的内容可能离开电脑。

### macOS 安装

需要 Python 3.10+ 和 Node.js。下载本仓库，在根目录执行下列命令。运行期间不要分享服务目录，其中可能包含笔记正文、历史、索引、图片和凭据。

```sh
set -e
umask 077
D="$HOME/.local/share/zotero-notes-mcp"
mkdir -p "$D"
cp server.py package.json "$D/"
cd "$D"
python3 -m venv .venv
.venv/bin/python -m pip install lxml
npm install --ignore-scripts
if [ ! -s token ]; then .venv/bin/python -c 'import secrets;print(secrets.token_urlsafe(48))' > token; fi
chmod 600 token
```

在 Zotero 插件管理器中从文件安装 XPI，启用本地 HTTP 服务（端口 23119）。在 MCP 客户端选择 stdio，命令填上述目录下 .venv/bin/python 的绝对路径，参数为 -B 和 server.py 的绝对路径。如果客户端找不到 node，将环境变量 ZNOTES_NODE 指向 node 的绝对路径。可选语义索引依赖本机 Ollama 的 bge-m3:latest。图片备份假定默认 Zotero/storage 路径。

先调用 status，再用测试笔记尝试 get_outline 和 preview_diff。编辑前重新读取 revision，遇版本冲突请刷新。请先备份资料库。重建插件可在 addon 目录执行 `zip -X ../notes.xpi manifest.json bootstrap.js`。

---

<a name="english"></a>
## English

[Download the Zotero 10/11 XPI](https://github.com/HUANGWennan/zotero-notes-mcp/releases/download/v1.0.3/zotero-notes-mcp-1.0.3.xpi)

Search personal notes, read outlines, preview edits, copy branches across notes, validate LaTeX and restore snapshots. The stdio server and local Zotero plugin authenticate with a random token. Use trusted clients only. They can read and write notes, and text shared with a model may leave the device. Keep snapshots, indexes, images and credentials private.

### macOS setup

Install Python 3.10+ and Node.js. Run these commands from the repository root.

```sh
set -e
umask 077
D="$HOME/.local/share/zotero-notes-mcp"
mkdir -p "$D"
cp server.py package.json "$D/"
cd "$D"
python3 -m venv .venv
.venv/bin/python -m pip install lxml
npm install --ignore-scripts
if [ ! -s token ]; then .venv/bin/python -c 'import secrets;print(secrets.token_urlsafe(48))' > token; fi
chmod 600 token
```

Install the XPI from file and enable the local Zotero HTTP server on port 23119. Configure the absolute path to `.venv/bin/python` in the directory above as the stdio command. Pass `-B` and the absolute path to `server.py` as separate arguments. Set `ZNOTES_NODE` to the absolute Node.js executable if needed. Optional semantic indexing uses local Ollama with `bge-m3:latest`. Image backup assumes the default `Zotero/storage` directory.

Back up the library. Run `status`, then `get_outline` and `preview_diff` on a test note. Read the revision before editing and refresh on conflict. Rebuild in `addon` with `zip -X ../notes.xpi manifest.json bootstrap.js`.
