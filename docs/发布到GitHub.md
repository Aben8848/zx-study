# 以后怎么发新版本

第一次发布（0.2.0）已经做完，这里是下次改完代码后的固定流程，照着做就行。

## 1. 改完代码，本地提交

```bash
cd "/Users/benz/Documents/同步盘/03_软件研发/教育/zx-study"
git status                      # 看改了哪些文件
git add -A
git commit -m "feat: 说明这次改了什么"
```

## 2. 推送到 GitHub

本机到 github.com 的 443 端口时通时不通（这条线路的问题，不是仓库的问题）。推之前先确认凭据：

```bash
gh auth status          # 显示登录状态；未登录先执行下面一条
gh auth login --web     # 按提示打开 github.com/login/device 输入 8 位代码授权
```

登录成功后推主分支：

```bash
git push origin main
```

如果卡在连接 github.com（`Could not connect` / `Empty reply from server`），说明这台机器连不上 443，换 SSH 通道：

```bash
# 首次：把公钥加到账号（GitHub → Settings → SSH and GPG keys → New SSH key）
cat ~/.ssh/id_ed25519.pub

git remote set-url origin ssh://git@ssh.github.com:443/Aben8848/zx-study.git
git push origin main
```

> `ssh.github.com:443` 走的是 443 端口的 SSH，比 github.com 直连稳，适合国内网络。

## 3. 打 tag，发 Release

```bash
# 先把 APK 复制成纯英文文件名，再上传（原因见下面第一条）
cp 正贤学习-离线平板.apk zx-study-tablet-v0.2.1.apk

git tag -a 0.2.1 -m "0.2.1"
git push origin 0.2.1
gh release create 0.2.1 zx-study-tablet-v0.2.1.apk \
  --title "0.2.1 · 一句话亮点" --notes-file 发布说明.md --latest
```

以后给已有 Release 追加附件用 `gh release upload 0.2.1 zx-study-tablet-v0.2.1.apk`。

注意两点：

- **文件名只用英文字母、数字、点和横线**。GitHub 会把文件名里的中文直接抹掉：`正贤学习-离线平板.apk` 上传后变成 `-.apk`（`path#label` 这种写法也救不回来，它只改显示名不改真实文件名）。传错了可以用 `gh api -X PATCH repos/<用户名>/<仓库>/releases/assets/<附件ID> -f name=xxx.apk` 改名。
- APK 一律走 Release 附件（上限 2GB），不要 `git add` 进仓库——GitHub 单文件超过 100MB 会直接拒收。

## 4. 发布说明写什么

参考 `CHANGELOG.md` 的写法：这一版加了什么、修了什么、装法有没有变、已知限制。`Release` 正文支持 Markdown，可以直接贴截图。

## 5. 提交前的自检清单

```bash
# 有没有把不该传的东西加进来
git ls-files | grep -iE "\.(apk|jks|keystore|pem|key)$|^data/|^node_modules/" 

# 单个文件是否超过 50MB（超过会警告，超过 100MB 会被拒）
git ls-files -z | xargs -0 ls -l | sort -k5 -n | tail -3
```

`data/`（真实学习记录）、`certs/`（含私钥的自签证书）、`*.jks`（签名文件）、`dist-*`（构建产物）都已经在 `.gitignore` 里，正常情况下不会误传。

## 6. 常用查看命令

```bash
gh release list                 # 看过往版本
gh repo view --web              # 直接打开仓库网页
git log --oneline -10           # 看最近提交
```
