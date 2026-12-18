package com.zxstudy.tablet;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.ProgressDialog;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.io.OutputStream;

/**
 * 正贤学习平台 · 平板离线版。
 *
 * 前端、题库、发音音频、语音识别模型全部打包在 APK 里，通过
 * https://appassets.androidplatform.net/index.html 这个安全源加载
 * （https 源是浏览器授予麦克风权限的前提）。
 *
 * 页面里跑的「离线后端」直接调 electron/ 的业务代码（sql.js + WASM 语音识别），
 * 因此不联网、也不需要电脑。
 */
public class MainActivity extends Activity {

    private static final String TAG = "ZXStudy";
    private static final String APP_ORIGIN = "https://appassets.androidplatform.net";
    private static final String APP_URL = APP_ORIGIN + "/index.html";
    private static final int REQ_MIC = 1001;

    /** 导出文件统一放到「下载/正贤学习」里，文件管理器能看到 */
    private static final String EXPORT_FOLDER = "正贤学习";
    private static final String MIME_PDF = "application/pdf";
    private static final String MIME_DOCX =
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

    private WebView web;
    private PermissionRequest pendingRequest;

    /** 导出流程状态：等待打印页渲染完成后才真正开始 */
    private String jobMode;
    private String jobTitle;
    private String jobBackHash;
    private String jobPrintHash;
    private ProgressDialog jobDialog;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        FrameLayout root = new FrameLayout(this);
        root.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        root.setBackgroundColor(Color.WHITE);

        web = new WebView(this);
        web.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        root.addView(web);
        setContentView(root);

        // 去掉系统标题栏：平板界面上不要浏览器式的顶栏+菜单，维护入口都在 App 的“设置”页
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);

        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .setDomain("appassets.androidplatform.net")
                .addPathHandler("/", new OfflineAssetHandler(getAssets()))
                .build();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setLoadsImagesAutomatically(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setUserAgentString(s.getUserAgentString() + " ZXStudyTablet/2.0");
        // 平板上的系统字号缩放会撑坏页面布局，锁定 100%
        s.setTextZoom(100);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            s.setSafeBrowsingEnabled(false);
        }
        // 允许 chrome://inspect 连上来排查问题
        WebView.setWebContentsDebuggingEnabled(true);

        // 原生能力：导出 PDF / 导出 Word / 调用系统打印
        web.addJavascriptInterface(new NativeBridge(), "__zxNative");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // 这是离线单页应用，站外链接一律不跳走
                String host = request.getUrl().getHost();
                if (host != null && host.equalsIgnoreCase("appassets.androidplatform.net")) {
                    return false;
                }
                Log.w(TAG, "blocked navigation: " + request.getUrl());
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                view.setVisibility(View.VISIBLE);
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> handleWebPermission(request));
            }

            @Override
            public boolean onConsoleMessage(ConsoleMessage cm) {
                Log.d(TAG, cm.message() + " @" + cm.sourceId() + ":" + cm.lineNumber());
                return true;
            }
        });

        if (savedInstanceState != null) {
            web.restoreState(savedInstanceState);
        } else {
            web.loadUrl(APP_URL);
        }
    }

    // ---------------------------------------------------------------- 导出能力

    /** 网页里通过 window.__zxNative.xxx 调用 */
    public class NativeBridge {
        /** 把打印预览页生成为 PDF，存到「下载/正贤学习」并弹出分享 */
        @JavascriptInterface
        public void exportPdf(String token, String title) {
            runOnUiThread(() -> beginJob("pdf", token, title));
        }

        /** 调用安卓系统打印（无线打印机 / 保存为 PDF） */
        @JavascriptInterface
        public void printPaper(String token, String title) {
            runOnUiThread(() -> beginJob("print", token, title));
        }

        /** 保存 Word（docx）文件到「下载/正贤学习」并弹出分享 */
        @JavascriptInterface
        public void saveWord(String base64, String fileName) {
            runOnUiThread(() -> saveWordFile(base64, fileName));
        }

        /** 打印页数据渲染完成后由前端回调，native 据此开始生成 */
        @JavascriptInterface
        public void printDocumentReady() {
            runOnUiThread(MainActivity.this::onPrintDocReady);
        }

        @JavascriptInterface
        public void toast(String text) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, text, Toast.LENGTH_SHORT).show());
        }
    }

    private void beginJob(String mode, String token, String title) {
        if (jobMode != null) {
            Toast.makeText(this, "正在导出上一份文件，请稍候", Toast.LENGTH_SHORT).show();
            return;
        }
        jobMode = mode;
        jobTitle = (title == null || title.trim().isEmpty()) ? "正贤学习" : title.trim();
        jobBackHash = currentHash();

        jobDialog = new ProgressDialog(this);
        jobDialog.setMessage("正在准备打印页…");
        jobDialog.setCancelable(false);
        jobDialog.show();

        // 让页面切到“纯打印”路由：先回首页再进打印页，强制重新挂载，
        // 这样打印页是干净的一页（没有预览工具条），排版才和纸上一致
        String hash = "#/print?token=" + Uri.encode(token) + "&local=1";
        jobPrintHash = hash;
        web.evaluateJavascript(
                "location.hash = '#/home'; setTimeout(function(){ location.hash = "
                        + JSONObject.quote(hash) + "; }, 220);",
                null);
        // 兜底：万一前端没回调 ready，也不能一直卡着
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            if (jobMode != null) onPrintDocReady();
        }, 8000);
    }

    private String currentHash() {
        String url = web.getUrl();
        if (url == null) return "";
        int index = url.indexOf('#');
        return index >= 0 ? url.substring(index) : "";
    }

    private void onPrintDocReady() {
        if (jobMode == null) return;
        // 等一帧，确保纸张排版（字体、表格）都稳定了再交给系统
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            dismissJobDialog();
            startSystemPrint();
        }, 600);
    }

    /** 系统打印对话框：能选无线打印机，也能选安卓自带的「另存为 PDF」存到平板目录 */
    private void startSystemPrint() {
        try {
            PrintManager manager = (PrintManager) getSystemService(PRINT_SERVICE);
            String name = jobTitle == null ? "正贤学习" : jobTitle;
            PrintDocumentAdapter adapter = web.createPrintDocumentAdapter(name);
            android.print.PrintJob job = manager.print(name, adapter, new PrintAttributes.Builder()
                    .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                    .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                    .build());
            // 打印任务在用户确认后才真正取页面，完成或取消之前不要离开当前页
            pollPrintJob(job, 0);
        } catch (android.content.ActivityNotFoundException missing) {
            Log.w(TAG, "no print service", missing);
            finishJob();
            Toast.makeText(this,
                    "这台平板没有系统打印服务：可以改用「导出 Word」，再在 WPS 里打印或分享",
                    Toast.LENGTH_LONG).show();
        } catch (RuntimeException error) {
            Log.w(TAG, "system print failed", error);
            finishJob();
            Toast.makeText(this, "调用系统打印失败：" + error.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    private void pollPrintJob(final android.print.PrintJob job, final int attempt) {
        if (job == null) {
            finishJob();
            return;
        }
        if (job.isCompleted() || job.isCancelled()) {
            Toast.makeText(this, job.isCompleted() ? "打印任务已提交" : "已取消打印", Toast.LENGTH_SHORT).show();
            finishJob();
            return;
        }
        if (attempt > 240) {
            finishJob();
            return;
        }
        new Handler(Looper.getMainLooper()).postDelayed(() -> pollPrintJob(job, attempt + 1), 1000);
    }

    private void finishJob() {
        jobMode = null;
        dismissJobDialog();
        String back = jobBackHash;
        jobBackHash = null;
        jobTitle = null;
        String printHash = jobPrintHash;
        jobPrintHash = null;
        if (back != null && !back.isEmpty() && !back.equals(printHash)) {
            // 先回首页再回原页面：同一个路由只换参数不会重新挂载，两步走才能真的刷新
            web.evaluateJavascript(
                    "location.hash = '#/home'; setTimeout(function(){ location.hash = "
                            + JSONObject.quote(back) + "; }, 200);",
                    null);
        }
    }

    private void dismissJobDialog() {
        if (jobDialog != null) {
            try {
                jobDialog.dismiss();
            } catch (RuntimeException ignored) {
                // 页面已经销毁时忽略
            }
            jobDialog = null;
        }
    }

    // ---------------------------------------------------------------- 文件保存 / 分享

    private void saveWordFile(String base64, String fileName) {
        try {
            byte[] data = Base64.decode(base64, Base64.DEFAULT);
            String name = fileName == null || fileName.isEmpty() ? "试卷.docx" : fileName;
            if (!name.toLowerCase().endsWith(".docx")) name = name + ".docx";
            Uri uri = saveToDownloads(data, name, MIME_DOCX);
            showSavedDialog(uri, MIME_DOCX, name);
        } catch (IllegalArgumentException error) {
            Toast.makeText(this, "Word 文件内容无效", Toast.LENGTH_LONG).show();
        } catch (IOException error) {
            Log.w(TAG, "save docx failed", error);
            Toast.makeText(this, "保存 Word 失败：" + error.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    /** 写到系统「下载」目录下的「正贤学习」子目录，返回可分享的 Uri */
    private Uri saveToDownloads(byte[] data, String displayName, String mime) throws IOException {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, displayName);
            values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            values.put(MediaStore.MediaColumns.RELATIVE_PATH,
                    Environment.DIRECTORY_DOWNLOADS + "/" + EXPORT_FOLDER);
            values.put(MediaStore.MediaColumns.IS_PENDING, 1);
            Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) throw new IOException("无法创建文件");
            try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                if (out == null) throw new IOException("无法写入文件");
                out.write(data);
                out.flush();
            }
            values.clear();
            values.put(MediaStore.MediaColumns.IS_PENDING, 0);
            getContentResolver().update(uri, values, null, null);
            return uri;
        }

        // Android 9 及以下：写到 App 自己的外部目录，用 FileProvider 分享
        File dir = new File(getExternalFilesDir(null), EXPORT_FOLDER);
        if (!dir.exists() && !dir.mkdirs()) throw new IOException("无法创建目录");
        File target = new File(dir, displayName);
        try (OutputStream out = new java.io.FileOutputStream(target)) {
            out.write(data);
        }
        return FileProvider.getUriForFile(this, getPackageName() + ".exports", target);
    }

    private void showSavedDialog(Uri uri, String mime, String fileName) {
        new AlertDialog.Builder(this)
                .setTitle("已保存")
                .setMessage("文件已存到「下载/" + EXPORT_FOLDER + "/" + fileName + "」\n可以分享到微信、QQ、邮件，或直接用 WPS 打开编辑。")
                .setPositiveButton("分享/转发", (dialog, which) -> shareFile(uri, mime))
                .setNeutralButton("打开", (dialog, which) -> openFile(uri, mime))
                .setNegativeButton("完成", null)
                .show();
    }

    private void shareFile(Uri uri, String mime) {
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType(mime);
        send.putExtra(Intent.EXTRA_STREAM, uri);
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            startActivity(Intent.createChooser(send, "分享到"));
        } catch (RuntimeException error) {
            Toast.makeText(this, "这台平板上没有可分享的应用", Toast.LENGTH_SHORT).show();
        }
    }

    private void openFile(Uri uri, String mime) {
        Intent open = new Intent(Intent.ACTION_VIEW);
        open.setDataAndType(uri, mime);
        open.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            startActivity(open);
        } catch (RuntimeException error) {
            Toast.makeText(this, "没有能打开该文件的应用，可以先分享到 WPS", Toast.LENGTH_LONG).show();
        }
    }

    // ---------------------------------------------------------------- 权限 / 生命周期

    private void handleWebPermission(PermissionRequest request) {
        boolean wantsAudio = false;
        for (String r : request.getResources()) {
            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) wantsAudio = true;
        }
        if (!wantsAudio) {
            request.deny();
            return;
        }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
        } else {
            pendingRequest = request;
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_MIC);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode != REQ_MIC) return;
        boolean granted = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
        if (pendingRequest != null) {
            if (granted) {
                pendingRequest.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            } else {
                pendingRequest.deny();
                Toast.makeText(this, "没有麦克风权限，跟读评分用不了；可在系统设置里打开", Toast.LENGTH_LONG).show();
            }
            pendingRequest = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (web != null) web.saveState(outState);
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onDestroy() {
        dismissJobDialog();
        if (web != null) {
            web.loadUrl("about:blank");
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
