// Build with build.ps1. Only the official entry inside the generated workspace starts a clock.
using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("AI 搬家大作战 · 一键开赛")]
[assembly: AssemblyProduct("Moving Arena")]
[assembly: AssemblyVersion("1.5.1.0")]

internal static class Program
{
    [STAThread]
    static void Main()
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        bool first;
        using (var mutex = new Mutex(true, @"Local\MovingArena.1.5.1.Launcher", out first))
        {
            if (!first)
            {
                // A second double-click should bring the running launcher back.
                try { using (var ready = EventWaitHandle.OpenExisting(@"Local\MovingArena.1.5.1.Show")) ready.Set(); }
                catch (WaitHandleCannotBeOpenedException) { }
                return;
            }
            using (var show = new EventWaitHandle(false, EventResetMode.AutoReset, @"Local\MovingArena.1.5.1.Show"))
            using (var form = new Launcher(show)) Application.Run(form);
        }
    }

    static void VerifyPackage(string baseDir)
    {
        using (var manifest = new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream("checks"), Encoding.UTF8))
        using (var sha = SHA256.Create())
        {
            string line;
            while ((line = manifest.ReadLine()) != null)
            {
                var item = line.Split('|');
                var file = Path.Combine(baseDir, item[0]);
                if (!File.Exists(file)) throw new IOException("请先完整解压下载包，保留一键开赛.exe 和 moving 文件夹。缺少 " + item[0]);
                using (var stream = File.OpenRead(file))
                {
                    string digest = BitConverter.ToString(sha.ComputeHash(stream)).Replace("-", "");
                    if (!String.Equals(digest, item[1], StringComparison.OrdinalIgnoreCase))
                        throw new IOException("文件校验未通过，请重新完整解压。" + item[0]);
                }
            }
        }
    }

    internal static string Prepare(string root, bool fresh)
    {
        if (!Environment.Is64BitOperatingSystem) throw new IOException("请使用 64 位 Windows。");
        string source = Path.Combine(root, @"moving\competition");
        VerifyPackage(source);
        var info = new ProcessStartInfo(Path.Combine(source, @"runtime\node.exe"), "quick-room.cjs" + (fresh ? " --new" : ""));
        info.WorkingDirectory = source;
        info.UseShellExecute = false;
        info.CreateNoWindow = true;
        info.RedirectStandardOutput = info.RedirectStandardError = true;
        info.StandardOutputEncoding = info.StandardErrorEncoding = Encoding.UTF8;
        info.EnvironmentVariables.Remove("NODE_OPTIONS");
        info.EnvironmentVariables.Remove("NODE_PATH");
        using (var proc = Process.Start(info))
        {
            if (!proc.WaitForExit(60000))
            {
                proc.Kill();
                throw new IOException("准备时间超过一分钟，请检查本地目录的读写权限。");
            }
            string dir = proc.StandardOutput.ReadToEnd().Trim();
            string error = proc.StandardError.ReadToEnd().Trim();
            if (proc.ExitCode != 0 || !File.Exists(Path.Combine(dir, "开赛提示词.txt")))
                throw new IOException(error.Length > 0 ? error : "无法准备赛场，请完整解压后重试。");
            return dir;
        }
    }
}

internal sealed class Launcher : Form
{
    static readonly Color Ink = Color.FromArgb(20, 54, 49), Teal = Color.FromArgb(16, 105, 83),
        Mint = Color.FromArgb(224, 242, 232), Paper = Color.FromArgb(249, 250, 246),
        Dim = Color.FromArgb(75, 101, 94), Gold = Color.FromArgb(255, 199, 90);
    readonly Label title, stage, step2, message, note;
    readonly Button open, copy, another, results;
    readonly TextBox location;
    readonly EventWaitHandle show;
    readonly System.Windows.Forms.Timer pulse = new System.Windows.Forms.Timer();
    string room, prompt;
    int phase = -1;
    bool busy;

    internal Launcher(EventWaitHandle signal)
    {
        show = signal;
        SuspendLayout();
        Text = "AI 搬家大作战　·　一键开赛";
        Icon = Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
        FormBorderStyle = FormBorderStyle.FixedSingle;
        MaximizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Paper;
        ClientSize = new Size(610, 428);
        AutoScaleDimensions = new SizeF(96F, 96F);
        AutoScaleMode = AutoScaleMode.Dpi;
        var header = new Panel { BackColor = Ink, Bounds = new Rectangle(0, 0, 610, 112) };
        Controls.Add(header);
        header.Controls.Add(new PictureBox { Image = Icon.ToBitmap(), SizeMode = PictureBoxSizeMode.Zoom, Bounds = new Rectangle(29, 21, 28, 28) });
        LabelAt(header, "AI 搬家大作战    /    独立参赛", 67, 21, 340, 28, 10.5F, Gold, true);
        title = LabelAt(header, "正在准备赛场…", 28, 51, 400, 45, 19, Color.White, true);
        stage = LabelAt(header, "正赛规则  v1.5.1", 445, 56, 134, 34, 10, Ink, true);
        stage.TextAlign = ContentAlignment.MiddleCenter;
        stage.BackColor = Gold;
        LabelAt(this, "1   用 AI 编程助手打开下方「选手工作区」", 30, 130, 550, 31, 12, Ink, true);
        var pathPanel = new Panel { BackColor = Mint, Bounds = new Rectangle(30, 170, 423, 40) };
        location = new TextBox { BorderStyle = BorderStyle.None, ReadOnly = true, BackColor = Mint, ForeColor = Ink,
            Bounds = new Rectangle(10, 10, 403, 22), Font = FontOf(10,false), AccessibleName = "选手工作区完整路径" };
        pathPanel.Controls.Add(location);
        Controls.Add(pathPanel);
        open = ActionButton("打开文件夹", 463, 170, 116, 40, false);
        open.Click += delegate { Browse(Workspace); };
        LabelAt(this, "只打开这个文件夹，避免 AI 读到其他选手的程序。", 30, 214, 550, 25, 10, Dim, false);
        step2 = LabelAt(this, "2   在新对话中按 Ctrl + V 粘贴并发送", 30, 247, 550, 33, 12, Ink, true);
        message = LabelAt(this, "正在核对开赛文件和收卷工具…", 30, 284, 550, 28, 10.5F, Teal, false);
        note = LabelAt(this, "AI 首次启动后开始计时，120 分钟可交卷，150 分钟自动收卷。", 30, 312, 552, 30, 10, Dim, false);
        another = ActionButton("另开一场", 30, 360, 110, 43, false);
        another.Click += delegate {
            if (MessageBox.Show(this, "新建独立赛场并切换到新目录？原赛场会保留，已开始的计时会继续。", "另开一场",
                MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2) == DialogResult.Yes) LoadRoom(true);
        };
        results = ActionButton("查看收卷", 152, 360, 111, 43, false);
        results.Click += delegate { Browse(Path.Combine(room, @"计时与收卷\最终提交")); };
        results.Visible = false;
        copy = ActionButton("复制开赛提示词", 389, 360, 190, 43, true);
        copy.Click += delegate { if (room == null) LoadRoom(false); else CopyPrompt(); };
        open.Enabled = another.Enabled = copy.Enabled = false;
        Shown += delegate { LoadRoom(false); pulse.Start(); };
        pulse.Interval = 700;
        pulse.Tick += delegate {
            if (show.WaitOne(0))
            {
                WindowState = FormWindowState.Normal;
                Activate();
                if (!busy && room != null) { UpdatePhase(); if (phase != 2) CopyPrompt(); Browse(phase == 2 ? room : Workspace); }
            }
            if (room != null && !busy) UpdatePhase();
        };
        FormClosed += delegate { pulse.Dispose(); };
        ResumeLayout(false);
    }
    string Workspace { get { return Path.Combine(room, "选手工作区"); } }
    static Font FontOf(float pt, bool bold)
    {
        return new Font("Microsoft YaHei UI", pt, bold ? FontStyle.Bold : FontStyle.Regular);
    }
    static Label LabelAt(Control owner, string text, int x, int y, int w, int h, float pt, Color fg, bool bold)
    {
        var label = new Label { Text = text, Font = FontOf(pt, bold), ForeColor = fg, TextAlign = ContentAlignment.MiddleLeft,
            AutoEllipsis = true, UseMnemonic = false, Bounds = new Rectangle(x,y,w,h) };
        owner.Controls.Add(label);
        return label;
    }
    Button ActionButton(string caption, int x, int y, int w, int h, bool primary)
    {
        var b = new Button { Text = caption, FlatStyle = FlatStyle.Flat, Bounds = new Rectangle(x,y,w,h), Font = FontOf(10.5F,true),
            ForeColor = primary ? Color.White : Teal, BackColor = primary ? Teal : Mint, Cursor = Cursors.Hand };
        b.FlatAppearance.BorderSize = 0;
        Controls.Add(b);
        return b;
    }
    void Browse(string dir)
    {
        try { Process.Start(new ProcessStartInfo(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "explorer.exe"), "\"" + dir + "\"") { UseShellExecute = false }); }
        catch { MessageBox.Show(this, "请手动打开以下目录\r\n" + dir); }
    }
    void CopyPrompt()
    {
        try
        {
            Clipboard.SetDataObject(new DataObject(DataFormats.UnicodeText, prompt), true, 10, 100);
            message.Text = "开赛提示词已复制。切换到 AI 对话框即可粘贴。";
        }
        catch
        {
            message.Text = "剪贴板正忙，请重试或打开「开赛提示词.txt」复制。";
            Browse(room);
        }
    }
    void UpdatePhase()
    {
        var state = File.Exists(Path.Combine(room, @"计时与收卷\最终提交\收卷回执.json")) ? 2 :
                    File.Exists(Path.Combine(room, @"计时与收卷\本场记录\start.json")) ? 1 : 0;
        if (state == phase) return;
        phase = state;
        title.Text = state == 0 ? "赛场准备好了" : state == 1 ? "继续当前赛场" : "本场已交卷";
        stage.Text = state == 0 ? "尚未计时" : state == 1 ? "已开始计时" : "已收卷";
        results.Visible = state == 2;
        copy.Visible = state != 2;
        step2.Text = state == 2 ? "2   打开「查看收卷」核对最终程序和回执" :
                     state == 1 ? "2   回到原对话，或在新对话中粘贴开赛提示词" : "2   在新对话中按 Ctrl + V 粘贴并发送";
        note.Text = state == 2 ? "如需重新比赛，请点击「另开一场」。原文件会保留。" :
                    state == 1 ? "重复启动不会重置计时。以比赛工具显示的时间和回执为准。" :
                    "AI 首次启动后开始计时，120 分钟可交卷，150 分钟自动收卷。";
        if (state == 2) message.Text = "已锁定提交，后续改动不会替换收卷文件。";
        if (state == 1) message.Text = "120 分钟可交卷，150 分钟自动收卷。";
    }
    void LoadRoom(bool fresh)
    {
        if (busy) return;
        busy = true;
        open.Enabled = another.Enabled = copy.Enabled = results.Enabled = false;
        title.Text = "正在准备赛场…";
        var task = new BackgroundWorker();
        task.DoWork += delegate(object sender, DoWorkEventArgs args) {
            string dir = Program.Prepare(AppDomain.CurrentDomain.BaseDirectory, fresh);
            args.Result = new[] { dir, File.ReadAllText(Path.Combine(dir, "开赛提示词.txt"), Encoding.UTF8) };
        };
        task.RunWorkerCompleted += delegate(object sender, RunWorkerCompletedEventArgs args) {
            task.Dispose();
            if (IsDisposed) return;
            busy = false;
            another.Enabled = copy.Enabled = copy.Visible = results.Enabled = true;
            if (args.Error != null)
            {
                room = null;
                title.Text = "赛场准备未完成";
                stage.Text = "请检查文件";
                location.Text = "";
                message.Text = "请先完整解压到本地 NTFS 磁盘，再点击重试。";
                results.Visible = false;
                copy.Text = "重试";
                MessageBox.Show(this, args.Error.Message, Text, MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return;
            }
            string[] values = (string[])args.Result;
            room = values[0];
            prompt = values[1];
            phase = -1;
            location.Text = Workspace;
            location.Select(location.TextLength, 0);
            location.ScrollToCaret();
            open.Enabled = true;
            copy.Text = "重新复制开赛提示词";
            UpdatePhase();
            if (phase != 2) { CopyPrompt(); Browse(Workspace); }
        };
        task.RunWorkerAsync();
    }
}
