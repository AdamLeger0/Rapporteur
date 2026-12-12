using System;
using System.Text;

namespace RapporteurDos
{
    public class DosPalette
    {
        public ConsoleColor CanvasBg { get; set; }
        public ConsoleColor PanelBg { get; set; }
        public ConsoleColor HeaderBg { get; set; }
        public ConsoleColor TextFg { get; set; }
        public ConsoleColor MutedFg { get; set; }
        public ConsoleColor UnBlueFg { get; set; }
        public ConsoleColor BorderFg { get; set; }
        public ConsoleColor ActiveBg { get; set; }
        public ConsoleColor ActiveFg { get; set; }
        public ConsoleColor ForFg { get; set; }
        public ConsoleColor AgainstFg { get; set; }
        public ConsoleColor ToFg { get; set; }
        public ConsoleColor ShadowFg { get; set; }
    }

    public class ScreenBuffer
    {
        private struct Cell
        {
            public char Ch;
            public ConsoleColor Fg;
            public ConsoleColor Bg;
        }

        public int Width { get; private set; }
        public int Height { get; private set; }
        public DosPalette Palette { get; private set; }

        private Cell[,] _next;
        private Cell[,] _prev;
        private bool _forceFullRedraw;

        public ScreenBuffer(int width, int height, DosTheme theme)
        {
            Resize(width, height);
            SetTheme(theme);
        }

        public void SetTheme(DosTheme theme)
        {
            DosPalette p = new DosPalette();
            if (theme == DosTheme.ClassicDosBlue)
            {
                p.CanvasBg = ConsoleColor.DarkBlue;
                p.PanelBg = ConsoleColor.DarkBlue;
                p.HeaderBg = ConsoleColor.Cyan;
                p.TextFg = ConsoleColor.White;
                p.MutedFg = ConsoleColor.Gray;
                p.UnBlueFg = ConsoleColor.Cyan;
                p.BorderFg = ConsoleColor.Cyan;
                p.ActiveBg = ConsoleColor.Cyan;
                p.ActiveFg = ConsoleColor.Black;
                p.ForFg = ConsoleColor.Green;
                p.AgainstFg = ConsoleColor.Red;
                p.ToFg = ConsoleColor.Yellow;
                p.ShadowFg = ConsoleColor.Black;
            }
            else
            {
                p.CanvasBg = ConsoleColor.Black;
                p.PanelBg = ConsoleColor.Black;
                p.HeaderBg = ConsoleColor.DarkCyan;
                p.TextFg = ConsoleColor.Gray;
                p.MutedFg = ConsoleColor.DarkGray;
                p.UnBlueFg = ConsoleColor.Cyan;
                p.BorderFg = ConsoleColor.DarkCyan;
                p.ActiveBg = ConsoleColor.DarkCyan;
                p.ActiveFg = ConsoleColor.White;
                p.ForFg = ConsoleColor.Green;
                p.AgainstFg = ConsoleColor.Red;
                p.ToFg = ConsoleColor.Yellow;
                p.ShadowFg = ConsoleColor.DarkGray;
            }
            Palette = p;
            _forceFullRedraw = true;
        }

        public void Resize(int width, int height)
        {
            int w = width < 80 ? 80 : width;
            int h = height < 24 ? 24 : height;
            if (w == Width && h == Height && _next != null) return;

            Width = w;
            Height = h;
            _next = new Cell[h, w];
            _prev = new Cell[h, w];
            _forceFullRedraw = true;
        }

        public void Clear()
        {
            for (int y = 0; y < Height; y++)
            {
                for (int x = 0; x < Width; x++)
                {
                    _next[y, x].Ch = ' ';
                    _next[y, x].Fg = Palette.TextFg;
                    _next[y, x].Bg = Palette.CanvasBg;
                }
            }
        }

        public void FillRect(int x, int y, int w, int h, char ch, ConsoleColor fg, ConsoleColor bg)
        {
            int xEnd = Math.Min(Width, x + w);
            int yEnd = Math.Min(Height, y + h);
            int xStart = Math.Max(0, x);
            int yStart = Math.Max(0, y);

            for (int py = yStart; py < yEnd; py++)
            {
                for (int px = xStart; px < xEnd; px++)
                {
                    _next[py, px].Ch = ch;
                    _next[py, px].Fg = fg;
                    _next[py, px].Bg = bg;
                }
            }
        }

        public void DrawText(int x, int y, string text, ConsoleColor fg, ConsoleColor bg)
        {
            if (string.IsNullOrEmpty(text)) return;
            if (y < 0 || y >= Height) return;

            for (int i = 0; i < text.Length; i++)
            {
                int px = x + i;
                if (px < 0) continue;
                if (px >= Width) break;
                char ch = text[i];
                if (ch == '\r' || ch == '\n' || ch == '\t') ch = ' ';
                _next[y, px].Ch = ch;
                _next[y, px].Fg = fg;
                _next[y, px].Bg = bg;
            }
        }

        public void DrawCentered(int x, int y, int w, string text, ConsoleColor fg, ConsoleColor bg)
        {
            if (string.IsNullOrEmpty(text)) return;
            string clipped = Calculations.Truncate(text, w);
            int offset = (w - clipped.Length) / 2;
            DrawText(x + offset, y, clipped, fg, bg);
        }

        public void DrawHLine(int x, int y, int w, char ch, ConsoleColor fg, ConsoleColor bg)
        {
            if (y < 0 || y >= Height) return;
            int xEnd = Math.Min(Width, x + w);
            for (int px = Math.Max(0, x); px < xEnd; px++)
            {
                _next[y, px].Ch = ch;
                _next[y, px].Fg = fg;
                _next[y, px].Bg = bg;
            }
        }

        public void DrawBox(int x, int y, int w, int h, string title, ConsoleColor borderFg, ConsoleColor bg, bool doubleLine, bool shadow)
        {
            if (w < 2 || h < 2) return;

            if (shadow)
            {
                FillRect(x + 1, y + h, w, 1, '░', Palette.ShadowFg, Palette.CanvasBg);
                FillRect(x + w, y + 1, 1, h, '░', Palette.ShadowFg, Palette.CanvasBg);
            }

            FillRect(x, y, w, h, ' ', Palette.TextFg, bg);

            char tl = doubleLine ? '╔' : '┌';
            char tr = doubleLine ? '╗' : '┐';
            char bl = doubleLine ? '╚' : '└';
            char br = doubleLine ? '╝' : '┘';
            char hz = doubleLine ? '═' : '─';
            char vt = doubleLine ? '║' : '│';

            DrawText(x, y, tl.ToString(), borderFg, bg);
            DrawText(x + w - 1, y, tr.ToString(), borderFg, bg);
            DrawText(x, y + h - 1, bl.ToString(), borderFg, bg);
            DrawText(x + w - 1, y + h - 1, br.ToString(), borderFg, bg);

            DrawHLine(x + 1, y, w - 2, hz, borderFg, bg);
            DrawHLine(x + 1, y + h - 1, w - 2, hz, borderFg, bg);

            for (int py = y + 1; py < y + h - 1; py++)
            {
                DrawText(x, py, vt.ToString(), borderFg, bg);
                DrawText(x + w - 1, py, vt.ToString(), borderFg, bg);
            }

            if (!string.IsNullOrEmpty(title) && w > 6)
            {
                string label = " " + Calculations.Truncate(title, w - 6) + " ";
                DrawText(x + 2, y, label, Palette.UnBlueFg, bg);
            }
        }

        public void DrawProgressBar(int x, int y, int w, int value, int max, ConsoleColor fillFg, ConsoleColor emptyFg, ConsoleColor bg)
        {
            if (w <= 0) return;
            int filled = 0;
            if (max > 0)
            {
                filled = (int)Math.Round(((double)value / max) * w);
                if (filled < 0) filled = 0;
                if (filled > w) filled = w;
            }
            for (int i = 0; i < w; i++)
            {
                bool isFill = i < filled;
                DrawText(x + i, y, isFill ? "█" : "░", isFill ? fillFg : emptyFg, bg);
            }
        }

        public void Flush()
        {
            if (Console.IsOutputRedirected)
            {
                _forceFullRedraw = false;
                return;
            }

            try
            {
                Console.CursorVisible = false;
            }
            catch { }

            ConsoleColor curFg = Console.ForegroundColor;
            ConsoleColor curBg = Console.BackgroundColor;

            for (int y = 0; y < Height; y++)
            {
                int x = 0;
                while (x < Width)
                {
                    // Skip bottom-right corner cell to avoid scrolling the Windows CMD buffer
                    if (y == Height - 1 && x == Width - 1)
                    {
                        break;
                    }

                    Cell c = _next[y, x];
                    Cell p = _prev[y, x];
                    if (!_forceFullRedraw && c.Ch == p.Ch && c.Fg == p.Fg && c.Bg == p.Bg)
                    {
                        x++;
                        continue;
                    }

                    int runStart = x;
                    ConsoleColor fg = c.Fg;
                    ConsoleColor bg = c.Bg;
                    StringBuilder sb = new StringBuilder();

                    while (x < Width)
                    {
                        if (y == Height - 1 && x == Width - 1) break;
                        Cell nc = _next[y, x];
                        Cell np = _prev[y, x];
                        bool changed = _forceFullRedraw || nc.Ch != np.Ch || nc.Fg != np.Fg || nc.Bg != np.Bg;
                        if (!changed || nc.Fg != fg || nc.Bg != bg) break;

                        sb.Append(nc.Ch);
                        _prev[y, x] = nc;
                        x++;
                    }

                    if (sb.Length > 0)
                    {
                        if (curFg != fg) { Console.ForegroundColor = fg; curFg = fg; }
                        if (curBg != bg) { Console.BackgroundColor = bg; curBg = bg; }
                        try
                        {
                            Console.SetCursorPosition(runStart, y);
                            Console.Write(sb.ToString());
                        }
                        catch { }
                    }
                }
            }

            _forceFullRedraw = false;
        }

        public string RenderPlainText()
        {
            StringBuilder sb = new StringBuilder();
            for (int y = 0; y < Height; y++)
            {
                for (int x = 0; x < Width; x++)
                {
                    sb.Append(_next[y, x].Ch);
                }
                sb.AppendLine();
            }
            return sb.ToString();
        }
    }
}
