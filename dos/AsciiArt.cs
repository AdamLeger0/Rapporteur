using System;

namespace RapporteurDos
{
    public static class AsciiArt
    {
        public static readonly string[] UnEmblem = new string[]
        {
            "           _.._----_.._           ",
            "        .-'   .-\"\"-.   '-.        ",
            "      .'  \\  /  ||  \\  /  '.      ",
            "     / \\   |/---++---\\|   / \\     ",
            "    | \\ \\  |--(+)(+)--|  / / |    ",
            "    |  \\ \\ |\\---++---/| / /  |    ",
            "     \\  \\ '\\ \\   ||   / /' /  /    ",
            "      '. \\ '\\ '.__.' /' / .'     ",
            "        '.'\\ '------' /'.'        ",
            "          '-._      _.-'          ",
            "              \"\"\"\"\"\"              "
        };

        public static readonly string[] CompactUnBadge = new string[]
        {
            "   .-''''-.   ",
            "  / \\ || / \\  ",
            " | --(+)(+)--|",
            "  \\ / || \\ /  ",
            "   '-....-'   "
        };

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
            // 0
            new string[] { " ### ", "#   #", "#   #", "#   #", " ### " },
            // 1
            new string[] { "  #  ", " ##  ", "  #  ", "  #  ", " ### " },
            // 2
            new string[] { " ### ", "#   #", "  ## ", " #   ", "#####" },
            // 3
            new string[] { "#### ", "    #", " ### ", "    #", "#### " },
            // 4
            new string[] { "#   #", "#   #", "#####", "    #", "    #" },
            // 5
            new string[] { "#####", "#    ", "#### ", "    #", "#### " },
            // 6
            new string[] { " ### ", "#    ", "#### ", "#   #", " ### " },
            // 7
            new string[] { "#####", "   # ", "  #  ", " #   ", " #   " },
            // 8
            new string[] { " ### ", "#   #", " ### ", "#   #", " ### " },
            // 9
            new string[] { " ### ", "#   #", " ####", "    #", " ### " },
            // : (index 10)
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
