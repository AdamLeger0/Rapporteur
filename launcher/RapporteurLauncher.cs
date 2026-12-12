using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using System.Threading;

namespace RapporteurLauncher
{
    internal static class Program
    {
        private static readonly Dictionary<string, byte[]> Assets =
            new Dictionary<string, byte[]>(StringComparer.OrdinalIgnoreCase);

        private static readonly Dictionary<string, string> MimeTypes =
            new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
            {
                { "/index.html", "text/html; charset=utf-8" },
                { "/manifest.webmanifest", "application/manifest+json; charset=utf-8" },
                { "/icon.svg", "image/svg+xml" },
                { "/sw.js", "application/javascript; charset=utf-8" },
            };

        private static byte[] ReadEmbeddedResource(Assembly asm, string suffix)
        {
            foreach (string name in asm.GetManifestResourceNames())
            {
                if (name.EndsWith(suffix, StringComparison.OrdinalIgnoreCase))
                {
                    using (Stream s = asm.GetManifestResourceStream(name))
                    {
                        if (s == null) return null;
                        using (MemoryStream ms = new MemoryStream())
                        {
                            s.CopyTo(ms);
                            return ms.ToArray();
                        }
                    }
                }
            }
            return null;
        }

        private static void LoadAssets()
        {
            Assembly asm = Assembly.GetExecutingAssembly();
            byte[] html = ReadEmbeddedResource(asm, "index.html");
            if (html == null)
            {
                throw new InvalidOperationException("Embedded index.html resource was not found.");
            }
            Assets["/index.html"] = html;

            byte[] manifest = ReadEmbeddedResource(asm, "manifest.webmanifest");
            if (manifest != null) Assets["/manifest.webmanifest"] = manifest;

            byte[] icon = ReadEmbeddedResource(asm, "icon.svg");
            if (icon != null) Assets["/icon.svg"] = icon;

            byte[] sw = ReadEmbeddedResource(asm, "sw.js");
            if (sw != null) Assets["/sw.js"] = sw;
        }

        private static void HandleClient(object state)
        {
            TcpClient client = (TcpClient)state;
            try
            {
                client.ReceiveTimeout = 5000;
                client.SendTimeout = 10000;

                using (NetworkStream stream = client.GetStream())
                using (StreamReader reader = new StreamReader(stream, Encoding.ASCII, false, 4096, true))
                {
                    string requestLine = reader.ReadLine();
                    if (string.IsNullOrEmpty(requestLine))
                    {
                        return;
                    }

                    // Drain remaining HTTP headers
                    string headerLine;
                    while (!string.IsNullOrEmpty(headerLine = reader.ReadLine()))
                    {
                    }

                    string[] parts = requestLine.Split(' ');
                    string method = parts.Length > 0 ? parts[0].ToUpperInvariant() : "GET";
                    string rawTarget = parts.Length > 1 ? parts[1] : "/";

                    int qIdx = rawTarget.IndexOf('?');
                    if (qIdx >= 0)
                    {
                        rawTarget = rawTarget.Substring(0, qIdx);
                    }

                    string path;
                    try
                    {
                        path = Uri.UnescapeDataString(rawTarget);
                    }
                    catch
                    {
                        path = "/";
                    }

                    if (string.IsNullOrEmpty(path) || path == "/")
                    {
                        path = "/index.html";
                    }

                    byte[] payload;
                    string mime;
                    if (!Assets.TryGetValue(path, out payload))
                    {
                        payload = Assets["/index.html"];
                        mime = "text/html; charset=utf-8";
                    }
                    else if (!MimeTypes.TryGetValue(path, out mime))
                    {
                        mime = "application/octet-stream";
                    }

                    string headers =
                        "HTTP/1.1 200 OK\r\n" +
                        "Content-Type: " + mime + "\r\n" +
                        "Content-Length: " + payload.Length + "\r\n" +
                        "Cache-Control: no-cache\r\n" +
                        "Connection: close\r\n\r\n";

                    byte[] headerBytes = Encoding.ASCII.GetBytes(headers);
                    stream.Write(headerBytes, 0, headerBytes.Length);
                    if (method != "HEAD")
                    {
                        stream.Write(payload, 0, payload.Length);
                    }
                    stream.Flush();
                }
            }
            catch
            {
                // Ignore client disconnect or socket timeout
            }
            finally
            {
                try { client.Close(); } catch { }
            }
        }

        private static void OpenUrl(string url)
        {
            try
            {
                Process.Start(new ProcessStartInfo
                {
                    FileName = url,
                    UseShellExecute = true,
                });
            }
            catch
            {
                // Ignore browser launch errors
            }
        }

        private static int Main(string[] args)
        {
            int startPort = 4173;
            bool noOpen = false;

            foreach (string arg in args)
            {
                if (string.Equals(arg, "--no-open", StringComparison.OrdinalIgnoreCase))
                {
                    noOpen = true;
                }
                else if (arg.StartsWith("--port=", StringComparison.OrdinalIgnoreCase))
                {
                    int parsed;
                    if (int.TryParse(arg.Substring("--port=".Length), out parsed) && parsed > 0 && parsed < 65536)
                    {
                        startPort = parsed;
                    }
                }
            }

            try
            {
                LoadAssets();
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine("Startup error: " + ex.Message);
                return 1;
            }

            TcpListener listener = null;
            int boundPort = startPort;

            for (int p = startPort; p <= startPort + 50; p++)
            {
                TcpListener candidate = new TcpListener(IPAddress.Loopback, p);
                try
                {
                    candidate.Start();
                    listener = candidate;
                    boundPort = p;
                    break;
                }
                catch
                {
                    try { candidate.Stop(); } catch { }
                }
            }

            if (listener == null)
            {
                Console.Error.WriteLine("Error: Could not bind a local port between " + startPort + " and " + (startPort + 50) + ".");
                return 1;
            }

            string url = "http://localhost:" + boundPort + "/";
            Console.Title = "Rapporteur - MUN Committee Console (" + url + ")";
            Console.WriteLine();
            Console.WriteLine("==================================================");
            Console.WriteLine("  RAPPORTEUR - MUN Committee Console");
            Console.WriteLine("==================================================");
            Console.WriteLine("  Running at: " + url);
            Console.WriteLine("  Keep this window open while chairing.");
            Console.WriteLine("  Press [O] to reopen browser, [Q] to quit.");
            Console.WriteLine("==================================================");
            Console.WriteLine();

            if (!noOpen)
            {
                OpenUrl(url);
            }

            ManualResetEvent stopEvent = new ManualResetEvent(false);

            Thread acceptThread = new Thread(() =>
            {
                while (!stopEvent.WaitOne(0))
                {
                    try
                    {
                        TcpClient client = listener.AcceptTcpClient();
                        ThreadPool.QueueUserWorkItem(HandleClient, client);
                    }
                    catch
                    {
                        break;
                    }
                }
            });
            acceptThread.IsBackground = true;
            acceptThread.Start();

            Console.CancelKeyPress += (sender, e) =>
            {
                e.Cancel = true;
                stopEvent.Set();
            };

            if (!Console.IsInputRedirected)
            {
                Thread keyThread = new Thread(() =>
                {
                    while (!stopEvent.WaitOne(0))
                    {
                        try
                        {
                            ConsoleKeyInfo key = Console.ReadKey(true);
                            if (key.Key == ConsoleKey.Q)
                            {
                                stopEvent.Set();
                                break;
                            }
                            if (key.Key == ConsoleKey.O)
                            {
                                OpenUrl(url);
                            }
                        }
                        catch
                        {
                            break;
                        }
                    }
                });
                keyThread.IsBackground = true;
                keyThread.Start();
            }

            stopEvent.WaitOne();
            try
            {
                listener.Stop();
            }
            catch { }

            return 0;
        }
    }
}
