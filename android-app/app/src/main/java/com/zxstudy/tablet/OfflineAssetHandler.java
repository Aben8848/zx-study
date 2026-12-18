package com.zxstudy.tablet;

import android.content.res.AssetManager;

import androidx.webkit.WebViewAssetLoader;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

import android.webkit.WebResourceResponse;

/**
 * 把 APK 里的 assets/ 当成一个网站根目录来提供。
 *
 * 前端和离线后端用的都是站点绝对路径（/assets/bank.db、/assets/asr-worker.js…），
 * 所以这里注册在 "/" 前缀上：URL https://appassets.androidplatform.net/assets/bank.db
 * 就对应 APK 里的 assets/assets/bank.db。
 *
 * 不用系统 AssetsPathHandler 的原因：老 Android 的 MimeTypeMap 不认识 .wasm/.onnx，
 * 会返回 text/plain，这里按扩展名自己给准确的 Content-Type。
 */
public class OfflineAssetHandler implements WebViewAssetLoader.PathHandler {

    private final AssetManager assets;

    public OfflineAssetHandler(AssetManager assets) {
        this.assets = assets;
    }

    @Override
    public WebResourceResponse handle(String path) {
        String rel = path == null ? "" : path;
        while (rel.startsWith("/")) rel = rel.substring(1);
        if (rel.isEmpty()) rel = "index.html";

        InputStream in = openAsset(rel);
        if (in == null) return null; // 交给 WebView 当 404

        WebResourceResponse res = new WebResourceResponse(mimeOf(rel), "utf-8", in);
        Map<String, String> headers = new HashMap<>();
        // 资源随 APK 更新，禁止 WebView 拿旧缓存
        headers.put("Cache-Control", "no-cache");
        headers.put("Access-Control-Allow-Origin", "*");
        res.setResponseHeaders(headers);
        return res;
    }

    private InputStream openAsset(String rel) {
        try {
            return assets.open(rel, AssetManager.ACCESS_STREAMING);
        } catch (IOException e) {
            // 目录访问（比如 /）回落到 index.html
            if (!rel.contains(".")) {
                try {
                    return assets.open(rel + "/index.html", AssetManager.ACCESS_STREAMING);
                } catch (IOException ignored) {
                    return null;
                }
            }
            return null;
        }
    }

    private static String mimeOf(String p) {
        String s = p.toLowerCase();
        if (s.endsWith(".html") || s.endsWith(".htm")) return "text/html";
        if (s.endsWith(".js") || s.endsWith(".mjs")) return "text/javascript";
        if (s.endsWith(".css")) return "text/css";
        if (s.endsWith(".wasm")) return "application/wasm";
        if (s.endsWith(".json") || s.endsWith(".webmanifest") || s.endsWith(".map")) return "application/json";
        if (s.endsWith(".mp3")) return "audio/mpeg";
        if (s.endsWith(".wav")) return "audio/wav";
        if (s.endsWith(".png")) return "image/png";
        if (s.endsWith(".jpg") || s.endsWith(".jpeg")) return "image/jpeg";
        if (s.endsWith(".gif")) return "image/gif";
        if (s.endsWith(".svg")) return "image/svg+xml";
        if (s.endsWith(".ico")) return "image/x-icon";
        if (s.endsWith(".woff2")) return "font/woff2";
        if (s.endsWith(".woff")) return "font/woff";
        if (s.endsWith(".ttf")) return "font/ttf";
        if (s.endsWith(".txt")) return "text/plain";
        // .onnx / .db / .bin
        return "application/octet-stream";
    }
}
