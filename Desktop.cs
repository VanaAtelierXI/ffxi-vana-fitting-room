using System;
using System.IO;
using System.Diagnostics;
using System.Windows.Forms;
using System.Drawing;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

class Desktop : Form {
    readonly WebView2 view = new WebView2();
    readonly Timer watch = new Timer { Interval = 250 };
    readonly Process parent;
    readonly bool test;
    readonly string settingsPath;
    bool maximized;

    static Rectangle Fit(Rectangle bounds, Rectangle area) {
        int w = Math.Min(area.Width, Math.Max(800, bounds.Width));
        int h = Math.Min(area.Height, Math.Max(560, bounds.Height));
        return new Rectangle(Math.Max(area.Left, Math.Min(bounds.Left, area.Right-w)),
            Math.Max(area.Top, Math.Min(bounds.Top, area.Bottom-h)), w, h);
    }

    void RestoreWindow() {
        Rectangle area = Screen.PrimaryScreen.WorkingArea;
        Rectangle bounds = Fit(new Rectangle(area.Left, area.Top, 1280, 800), area);
        bounds.Offset((area.Width-bounds.Width)/2, (area.Height-bounds.Height)/2);
        maximized = true;
        try {
            string[] fields = File.ReadAllLines(settingsPath);
            int x,y,w,h;
            if (fields.Length == 6 && int.TryParse(fields[0],out x) && int.TryParse(fields[1],out y)
                && int.TryParse(fields[2],out w) && int.TryParse(fields[3],out h)
                && Math.Abs((long)x)<1000000 && Math.Abs((long)y)<1000000
                && w>0 && h>0 && w<100000 && h<100000 && (fields[4]=="0" || fields[4]=="1")) {
                bounds = new Rectangle(x,y,w,h);
                Screen screen = Screen.FromRectangle(bounds);
                foreach (Screen candidate in Screen.AllScreens)
                    if (candidate.DeviceName == fields[5]) screen = candidate;
                area = screen.WorkingArea;
                bounds = Fit(bounds,area);
                maximized = fields[4]=="1";
            }
        } catch (IOException) {} catch (UnauthorizedAccessException) {}
        StartPosition = FormStartPosition.Manual;
        MinimumSize = new Size(Math.Min(800,area.Width),Math.Min(560,area.Height));
        Bounds = bounds;
        WindowState = maximized ? FormWindowState.Maximized : FormWindowState.Normal;
        Resize += delegate {
            if (WindowState != FormWindowState.Minimized)
                maximized = WindowState == FormWindowState.Maximized;
        };
    }

    void SaveWindow() {
        Rectangle r = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
        if (r.Width<=0 || r.Height<=0) return;
        try {
            Directory.CreateDirectory(Path.GetDirectoryName(settingsPath));
            string tmp = settingsPath + ".tmp";
            File.WriteAllLines(tmp,new string[]{r.X.ToString(),r.Y.ToString(),r.Width.ToString(),
                r.Height.ToString(),maximized?"1":"0",Screen.FromRectangle(r).DeviceName});
            if (File.Exists(settingsPath)) File.Replace(tmp,settingsPath,null);
            else File.Move(tmp,settingsPath);
        } catch (IOException) {} catch (UnauthorizedAccessException) {}
    }

    Desktop(int pid, bool testing) {
        parent = Process.GetProcessById(pid);
        test = testing;
        Text = "FFXI Vana Fitting Room";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(9,23,46);
        settingsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Vana Atelier XI", test ? "window-test.txt" : "window.txt");
        RestoreWindow();
        view.DefaultBackgroundColor = BackColor;
        view.Dock = DockStyle.Fill;
        Controls.Add(view);
        watch.Tick += delegate { if (parent.HasExited) Close(); };
        watch.Start();
        Shown += StartView;
    }
    async void StartView(object sender, EventArgs args) {
        try {
            var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "Vana Atelier XI", test ? "TestProfile" : "FittingRoom");
            var env = await CoreWebView2Environment.CreateAsync(null,profile);
            if (IsDisposed) return;
            await view.EnsureCoreWebView2Async(env);
            if (IsDisposed) return;
            var core = view.CoreWebView2;
            var url = test ? "http://127.0.0.1:18847/" : "http://127.0.0.1:18761/";
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.NewWindowRequested += (s,e) => e.Handled = true;
            core.NavigationStarting += (s,e) => e.Cancel = e.Uri != url;
            core.NavigationCompleted += (s,e) => {
                if (!e.IsSuccess && !parent.HasExited && e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled) Fail();
            };
            core.ProcessFailed += (s,e) => {
                if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited ||
                    e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) Fail();
            };
            core.Navigate(url);
        } catch (Exception) { if (!IsDisposed) Fail(); }
    }
    void Fail() {
        Environment.ExitCode = 2;
        Close();
    }
    protected override void OnFormClosed(FormClosedEventArgs e) {
        if (Environment.ExitCode == 0) SaveWindow();
        watch.Dispose();
        view.Dispose();
        parent.Dispose();
        base.OnFormClosed(e);
    }
    [STAThread]
    static void Main(string[] args) {
        int pid;
        if (args.Length != 2 || !int.TryParse(args[0],out pid)) return;
        Application.EnableVisualStyles();
        Application.Run(new Desktop(pid,args[1]=="test"));
    }
}
