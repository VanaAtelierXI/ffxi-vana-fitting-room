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
    Desktop(int pid, bool testing) {
        parent = Process.GetProcessById(pid);
        test = testing;
        Text = "FFXI Vana Fitting Room";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(9,23,46);
        MinimumSize = new Size(800,560);
        WindowState = FormWindowState.Maximized;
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
