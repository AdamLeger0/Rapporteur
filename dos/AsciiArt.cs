using System;

namespace RapporteurDos
{
    public static class AsciiArt
    {
        // Earth globe with continents (#) cradled symmetrically by twin olive branches
        public static readonly string[] UnEmblem = new string[]
        {
            "               . - ~ ~ - .                 ",
            "           . '   \\  |  /   ' .             ",
            "     ,   /   . - ~ -|- ~ - .   \\   ,       ",
            "    (\\) /   /  ###  |   ##  \\   \\ (/)      ",
            "   ((\\) |  |  ####  |  ####  |  | (//)     ",
            "   (\\\\| |  |--------+--------|  | |///)    ",
            "   ((/) |  |   ###  |  ###   |  | (\\\\)     ",
            "    (/) \\   \\  ##   |   #   /   / (\\)      ",
            "     '   \\   ' - ~ -|- ~ - '   /   '       ",
            "       \\  ' .    /  |  \\    . '  /         ",
            "        '\\    ' - ._|_. - '    /'          ",
            "           ' - . _     _ . - '             ",
            "                  '==='                    "
        };

        public static void DrawUnEmblem(ScreenBuffer sb, int boxX, int topY, int boxW)
        {
            DosPalette pal = sb.Palette;
            for (int r = 0; r < UnEmblem.Length; r++)
            {
                string line = UnEmblem[r];
                int startX = boxX + Math.Max(0, (boxW - line.Length) / 2);
                for (int c = 0; c < line.Length; c++)
                {
                    char ch = line[c];
                    if (ch == ' ') continue;
                    ConsoleColor fg;
                    if (ch == '#')
                    {
                        fg = pal.ForFg;
                    }
                    else if (c >= 11 && c <= 31 && ch != '(' && ch != ')' && ch != '=')
                    {
                        fg = pal.UnBlueFg;
                    }
                    else
                    {
                        fg = ConsoleColor.White;
                    }
                    sb.DrawText(startX + c, topY + r, ch.ToString(), fg, pal.CanvasBg);
                }
            }
        }

        public static readonly string[] RapporteurBanner = new string[]
        {
            " ____  ____  ____  ____   ___  ____  _____ _____ _   _ ____  ",
            "|  _ \\|  _ \\|  _ \\|  _ \\ / _ \\|  _ \\|_   _| ____| | | |  _ \\ ",
            "| |_) | |_) | |_) | |_) | | | | |_) | | | |  _| | | | | |_) |",
            "|  _ <|  _ <|  __/|  __/| |_| |  _ <  | | | |___| |_| |  _ < ",
            "|_| \\_\\_| \\_\\_|   |_|    \\___/|_| \\_\\ |_| |_____|\\___/|_| \\_\\"
        };

        private static readonly string[][] BigDigits = new string[][]
        {
            new string[] { " ### ", "#   #", "#   #", "#   #", " ### " },
            new string[] { "  #  ", " ##  ", "  #  ", "  #  ", " ### " },
            new string[] { " ### ", "#   #", "  ## ", " #   ", "#####" },
            new string[] { "#### ", "    #", " ### ", "    #", "#### " },
            new string[] { "#   #", "#   #", "#####", "    #", "    #" },
            new string[] { "#####", "#    ", "#### ", "    #", "#### " },
            new string[] { " ### ", "#    ", "#### ", "#   #", " ### " },
            new string[] { "#####", "   # ", "  #  ", " #   ", " #   " },
            new string[] { " ### ", "#   #", " ### ", "#   #", " ### " },
            new string[] { " ### ", "#   #", " ####", "    #", " ### " },
            new string[] { "     ", "  #  ", "     ", "  #  ", "     " }
        };

        public static string[] RenderBigClockLines(string clockText)
        {
            string[] lines = new string[5];
            for (int r = 0; r < 5; r++) lines[r] = "";

            for (int i = 0; i < clockText.Length; i++)
            {
                char ch = clockText[i];
                int idx = -1;
                if (ch >= '0' && ch <= '9') idx = ch - '0';
                else if (ch == ':') idx = 10;

                if (idx >= 0)
                {
                    for (int r = 0; r < 5; r++)
                    {
                        if (i > 0) lines[r] += " ";
                        lines[r] += BigDigits[idx][r];
                    }
                }
            }
            return lines;
        }
    }
}
