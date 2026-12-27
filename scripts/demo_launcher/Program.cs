using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace LessThanThreeLauncher
{
    internal static class Program
    {
        private static readonly Dictionary<string, byte[]> Assets = new Dictionary<string, byte[]>(StringComparer.OrdinalIgnoreCase);
        private static volatile bool _running = true;
        private static TcpListener _listener;

        [STAThread]
        private static int Main(string[] args)
        {
            bool smokeTest = false;
            string readyFile = null;
            for (int i = 0; i < args.Length; i++)
            {
                if (string.Equals(args[i], "--smoke-test", StringComparison.OrdinalIgnoreCase))
                {
                    smokeTest = true;
                }
                else if (args[i].StartsWith("--ready-file=", StringComparison.OrdinalIgnoreCase))
                {
                    readyFile = args[i].Substring("--ready-file=".Length).Trim('"');
                }
            }

            try
            {
                LoadEmbeddedAssets();
            }
            catch (Exception ex)
            {
                if (!smokeTest)
                {
                    MessageBox.Show(
                        "Failed to load embedded game assets:\n" + ex.Message,
                        "Less Than Three (<3)",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error
                    );
                }
                return 1;
            }

            _listener = new TcpListener(IPAddress.Loopback, 0);
            _listener.Start();
            int port = ((IPEndPoint)_listener.LocalEndpoint).Port;
            string baseUrl = string.Format("http://127.0.0.1:{0}/", port);

            Thread serverThread = new Thread(ServerLoop);
            serverThread.IsBackground = true;
            serverThread.Start();

            if (smokeTest)
            {
                if (!string.IsNullOrEmpty(readyFile))
                {
                    File.WriteAllText(
                        readyFile,
                        string.Format("PORT={0}\nASSETS={1}\nURL={2}\n", port, Assets.Count, baseUrl),
                        Encoding.UTF8
                    );
                }
                int waited = 0;
                while (_running && waited < 30000)
                {
                    Thread.Sleep(100);
                    waited += 100;
                }
                StopServer();
                return 0;
            }

            string browserPath = FindChromiumBrowser();
            if (!string.IsNullOrEmpty(browserPath))
            {
                string profileDir = Path.Combine(
                    Path.GetTempPath(),
                    string.Format("LessThanThree_Run_{0}_{1}", Process.GetCurrentProcess().Id, Environment.TickCount & 0xFFFF)
                );
                try
                {
                    Directory.CreateDirectory(profileDir);
                    ProcessStartInfo psi = new ProcessStartInfo();
                    psi.FileName = browserPath;
                    psi.Arguments = string.Format(
                        "--app=\"{0}\" --window-size=1296,760 --no-first-run --no-default-browser-check --disable-background-timer-throttling --user-data-dir=\"{1}\"",
                        baseUrl,
                        profileDir
                    );
                    psi.UseShellExecute = false;

                    DateTime startedAt = DateTime.UtcNow;
                    using (Process proc = Process.Start(psi))
                    {
                        if (proc != null)
                        {
                            proc.WaitForExit();
                        }
                    }

                    // If Chromium handed off immediately to an existing browser process (< 2.5s),
                    // keep the local server alive with a small tray/status window so assets keep loading.
                    if ((DateTime.UtcNow - startedAt).TotalSeconds < 2.5)
                    {
                        RunFallbackControlWindow(baseUrl, false);
                    }
                }
                catch
                {
                    RunFallbackControlWindow(baseUrl, true);
                }
                finally
                {
                    StopServer();
                    TryDeleteDirectory(profileDir);
                }
            }
            else
            {
                RunFallbackControlWindow(baseUrl, true);
                StopServer();
            }

            return 0;
        }

        private static void LoadEmbeddedAssets()
        {
            Assembly asm = Assembly.GetExecutingAssembly();
            Stream resStream = asm.GetManifestResourceStream("LessThanThree.dist.zip");
            if (resStream == null)
            {
                throw new InvalidOperationException("Embedded resource LessThanThree.dist.zip not found.");
            }

            using (resStream)
            using (ZipArchive archive = new ZipArchive(resStream, ZipArchiveMode.Read))
            {
                foreach (ZipArchiveEntry entry in archive.Entries)
                {
                    if (string.IsNullOrEmpty(entry.Name))
                    {
                        continue;
                    }
                    string key = "/" + entry.FullName.Replace('\\', '/').TrimStart('/');
                    using (Stream entryStream = entry.Open())
                    using (MemoryStream ms = new MemoryStream())
                    {
                        entryStream.CopyTo(ms);
                        Assets[key] = ms.ToArray();
                    }
                }
            }

            if (!Assets.ContainsKey("/index.html"))
            {
                throw new InvalidOperationException("Embedded archive does not contain index.html.");
            }
        }

        private static void ServerLoop()
        {
            while (_running)
            {
                TcpClient client;
                try
                {
                    client = _listener.AcceptTcpClient();
                }
                catch
                {
                    break;
                }

                ThreadPool.QueueUserWorkItem(HandleClient, client);
            }
        }

        private static void HandleClient(object state)
        {
            TcpClient client = (TcpClient)state;
            using (client)
            {
                try
                {
                    client.ReceiveTimeout = 2500;
                    client.SendTimeout = 10000;
                    using (NetworkStream stream = client.GetStream())
                    {
                        string requestBlock = ReadHttpHeaders(stream);
                        if (string.IsNullOrEmpty(requestBlock))
                        {
                            return;
                        }

                        string[] lines = requestBlock.Split(new[] { "\r\n" }, StringSplitOptions.None);
                        if (lines.Length == 0)
                        {
                            return;
                        }

                        string[] reqParts = lines[0].Split(' ');
                        if (reqParts.Length < 2)
                        {
                            return;
                        }

                        string method = reqParts[0].ToUpperInvariant();
                        string rawTarget = reqParts[1];
                        int qIdx = rawTarget.IndexOf('?');
                        string rawPath = qIdx >= 0 ? rawTarget.Substring(0, qIdx) : rawTarget;
                        string path = Uri.UnescapeDataString(rawPath);

                        if (string.Equals(path, "/__health", StringComparison.OrdinalIgnoreCase))
                        {
                            byte[] okBody = Encoding.UTF8.GetBytes(string.Format("{{\"ok\":true,\"assets\":{0}}}", Assets.Count));
                            WriteResponse(stream, "200 OK", "application/json; charset=utf-8", okBody, 0, okBody.Length, okBody.Length, method == "HEAD", false);
                            return;
                        }

                        if (string.Equals(path, "/__shutdown", StringComparison.OrdinalIgnoreCase))
                        {
                            byte[] bye = Encoding.UTF8.GetBytes("{\"shutdown\":true}");
                            WriteResponse(stream, "200 OK", "application/json; charset=utf-8", bye, 0, bye.Length, bye.Length, method == "HEAD", false);
                            _running = false;
                            StopServer();
                            return;
                        }

                        if (path == "/" || string.IsNullOrEmpty(path))
                        {
                            path = "/index.html";
                        }

                        byte[] data;
                        if (!Assets.TryGetValue(path, out data))
                        {
                            byte[] notFound = Encoding.UTF8.GetBytes("404 Not Found");
                            WriteResponse(stream, "404 Not Found", "text/plain; charset=utf-8", notFound, 0, notFound.Length, notFound.Length, method == "HEAD", false);
                            return;
                        }

                        string contentType = GetContentType(path);
                        string rangeHeader = null;
                        for (int i = 1; i < lines.Length; i++)
                        {
                            if (lines[i].StartsWith("Range:", StringComparison.OrdinalIgnoreCase))
                            {
                                rangeHeader = lines[i].Substring("Range:".Length).Trim();
                                break;
                            }
                        }

                        if (!string.IsNullOrEmpty(rangeHeader) && rangeHeader.StartsWith("bytes=", StringComparison.OrdinalIgnoreCase))
                        {
                            int start;
                            int end;
                            if (TryParseRange(rangeHeader.Substring("bytes=".Length), data.Length, out start, out end))
                            {
                                int len = end - start + 1;
                                WriteResponse(stream, "206 Partial Content", contentType, data, start, len, data.Length, method == "HEAD", true, true);
                                return;
                            }
                        }

                        bool allowCache = path.StartsWith("/assets/", StringComparison.OrdinalIgnoreCase);
                        WriteResponse(stream, "200 OK", contentType, data, 0, data.Length, data.Length, method == "HEAD", false, allowCache);
                    }
                }
                catch
                {
                    // Ignore transient browser socket resets
                }
            }
        }

        private static string ReadHttpHeaders(NetworkStream stream)
        {
            byte[] buffer = new byte[4096];
            using (MemoryStream ms = new MemoryStream())
            {
                int total = 0;
                while (total < 16384)
                {
                    int read = stream.Read(buffer, 0, buffer.Length);
                    if (read <= 0)
                    {
                        break;
                    }
                    ms.Write(buffer, 0, read);
                    total += read;
                    byte[] arr = ms.ToArray();
                    string text = Encoding.ASCII.GetString(arr);
                    int idx = text.IndexOf("\r\n\r\n", StringComparison.Ordinal);
                    if (idx >= 0)
                    {
                        return text.Substring(0, idx);
                    }
                }
                return Encoding.ASCII.GetString(ms.ToArray());
            }
        }

        private static bool TryParseRange(string spec, int totalLength, out int start, out int end)
        {
            start = 0;
            end = totalLength - 1;
            if (totalLength <= 0)
            {
                return false;
            }

            int comma = spec.IndexOf(',');
            if (comma >= 0)
            {
                spec = spec.Substring(0, comma);
            }

            string[] parts = spec.Split('-');
            if (parts.Length != 2)
            {
                return false;
            }

            string sPart = parts[0].Trim();
            string ePart = parts[1].Trim();

            if (string.IsNullOrEmpty(sPart))
            {
                int suffix;
                if (!int.TryParse(ePart, out suffix) || suffix <= 0)
                {
                    return false;
                }
                start = Math.Max(0, totalLength - suffix);
                end = totalLength - 1;
                return true;
            }

            if (!int.TryParse(sPart, out start) || start < 0 || start >= totalLength)
            {
                return false;
            }

            if (string.IsNullOrEmpty(ePart))
            {
                end = totalLength - 1;
            }
            else
            {
                if (!int.TryParse(ePart, out end) || end < start)
                {
                    return false;
                }
                if (end >= totalLength)
                {
                    end = totalLength - 1;
                }
            }
            return true;
        }

        private static void WriteResponse(
            NetworkStream stream,
            string status,
            string contentType,
            byte[] body,
            int offset,
            int length,
            int totalLength,
            bool headOnly,
            bool isPartial,
            bool allowCache = false
        )
        {
            StringBuilder sb = new StringBuilder();
            sb.Append("HTTP/1.1 ").Append(status).Append("\r\n");
            sb.Append("Content-Type: ").Append(contentType).Append("\r\n");
            sb.Append("Content-Length: ").Append(length).Append("\r\n");
            sb.Append("Accept-Ranges: bytes\r\n");
            if (isPartial)
            {
                sb.AppendFormat("Content-Range: bytes {0}-{1}/{2}\r\n", offset, offset + length - 1, totalLength);
            }
            sb.Append(allowCache ? "Cache-Control: public, max-age=3600\r\n" : "Cache-Control: no-cache\r\n");
            sb.Append("Connection: close\r\n\r\n");

            byte[] headerBytes = Encoding.ASCII.GetBytes(sb.ToString());
            stream.Write(headerBytes, 0, headerBytes.Length);
            if (!headOnly && length > 0)
            {
                stream.Write(body, offset, length);
            }
            stream.Flush();
        }

        private static string GetContentType(string path)
        {
            string ext = Path.GetExtension(path).ToLowerInvariant();
            switch (ext)
            {
                case ".html":
                case ".htm":
                    return "text/html; charset=utf-8";
                case ".js":
                case ".mjs":
                    return "application/javascript; charset=utf-8";
                case ".css":
                    return "text/css; charset=utf-8";
                case ".json":
                    return "application/json; charset=utf-8";
                case ".png":
                    return "image/png";
                case ".jpg":
                case ".jpeg":
                    return "image/jpeg";
                case ".webp":
                    return "image/webp";
                case ".svg":
                    return "image/svg+xml";
                case ".ico":
                    return "image/x-icon";
                case ".mp3":
                    return "audio/mpeg";
                case ".wav":
                    return "audio/wav";
                case ".ogg":
                    return "audio/ogg";
                case ".woff2":
                    return "font/woff2";
                case ".md":
                case ".txt":
                    return "text/plain; charset=utf-8";
                default:
                    return "application/octet-stream";
            }
        }

        private static string FindChromiumBrowser()
        {
            string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
            string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
            string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);

            string[] candidates = new[]
            {
                Path.Combine(pf86, @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(pf, @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(pf, @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(pf86, @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(localApp, @"Google\Chrome\Application\chrome.exe")
            };

            for (int i = 0; i < candidates.Length; i++)
            {
                if (!string.IsNullOrEmpty(candidates[i]) && File.Exists(candidates[i]))
                {
                    return candidates[i];
                }
            }
            return null;
        }

        private static void RunFallbackControlWindow(string url, bool openBrowser)
        {
            if (openBrowser)
            {
                try
                {
                    Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
                }
                catch
                {
                    // User can still copy or click open button
                }
            }

            Application.EnableVisualStyles();
            Form form = new Form();
            form.Text = "Less Than Three (<3) · 小于三";
            form.ClientSize = new Size(420, 172);
            form.FormBorderStyle = FormBorderStyle.FixedDialog;
            form.MaximizeBox = false;
            form.StartPosition = FormStartPosition.CenterScreen;
            form.BackColor = Color.FromArgb(20, 25, 42);
            form.ForeColor = Color.FromArgb(245, 236, 220);

            Label title = new Label();
            title.Text = "《Less Than Three (<3) · 小于三》本地服务运行中";
            title.Font = new Font("Microsoft YaHei UI", 10.5f, FontStyle.Bold);
            title.AutoSize = false;
            title.Bounds = new Rectangle(20, 18, 380, 26);

            Label desc = new Label();
            desc.Text = "游戏已在浏览器中打开，游玩期间请保持此窗口开启。\n地址：" + url;
            desc.Font = new Font("Microsoft YaHei UI", 9f);
            desc.ForeColor = Color.FromArgb(200, 210, 230);
            desc.AutoSize = false;
            desc.Bounds = new Rectangle(20, 52, 380, 44);

            Button openBtn = new Button();
            openBtn.Text = "在浏览器打开游戏";
            openBtn.Bounds = new Rectangle(20, 114, 175, 36);
            openBtn.FlatStyle = FlatStyle.Flat;
            openBtn.BackColor = Color.FromArgb(196, 62, 82);
            openBtn.ForeColor = Color.White;
            openBtn.Click += delegate
            {
                try
                {
                    Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
                }
                catch
                {
                }
            };

            Button exitBtn = new Button();
            exitBtn.Text = "结束运行并退出";
            exitBtn.Bounds = new Rectangle(225, 114, 175, 36);
            exitBtn.FlatStyle = FlatStyle.Flat;
            exitBtn.BackColor = Color.FromArgb(46, 54, 78);
            exitBtn.ForeColor = Color.FromArgb(240, 234, 224);
            exitBtn.Click += delegate { form.Close(); };

            form.Controls.Add(title);
            form.Controls.Add(desc);
            form.Controls.Add(openBtn);
            form.Controls.Add(exitBtn);

            Application.Run(form);
        }

        private static void StopServer()
        {
            _running = false;
            try
            {
                if (_listener != null)
                {
                    _listener.Stop();
                }
            }
            catch
            {
            }
        }

        private static void TryDeleteDirectory(string path)
        {
            try
            {
                if (Directory.Exists(path))
                {
                    Directory.Delete(path, true);
                }
            }
            catch
            {
                // Non-fatal if Chromium still releases a lock file briefly
            }
        }
    }
}
