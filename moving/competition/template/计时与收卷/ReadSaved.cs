// v1.5.1. Windows .NET Framework. No contestant code is loaded or executed.
// Each stdin line requests a snapshot of one fixed file. Parent exit closes the pipe.
using System;
using System.IO;
class ReadSaved {
    static string Sample(string src) {
        try {
            byte[] bytes;
            using (var f = new FileStream(src, FileMode.Open, FileAccess.Read, FileShare.Read))
            using (var mem = new MemoryStream()) {
                f.CopyTo(mem);
                bytes = mem.ToArray();
            }
            return "ok " + Convert.ToBase64String(bytes);
        } catch (IOException err) {
            int code = err.HResult & 65535;
            return (code == 32 || code == 33) ? "writing" : "unavailable";
        } catch { return "unavailable"; }
    }
    static int Main() {
        var dir = AppDomain.CurrentDomain.BaseDirectory;
        var src = Path.Combine(dir, "..", "..", "选手工作区", "bot.cjs");
        try {
            while (Console.ReadLine() != null) Console.WriteLine(Sample(src));
            return 0;
        } catch (IOException) { return 1; }
    }
}
