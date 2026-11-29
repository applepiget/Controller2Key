using System;
using System.Runtime.InteropServices;
using System.Threading;

/// <summary>
/// Controller2Key 全局键盘监听组件。
/// 只读取按键（WH_KEYBOARD_LL 低级钩子），从不注入或拦截，游戏输入完全不受影响。
/// 输出协议（每行一条，UTF-8）：
///   READY          启动成功
///   D &lt;vk&gt; &lt;ext&gt;   按下（vk 十进制，ext=1 表示扩展键）
///   U &lt;vk&gt; &lt;ext&gt;   松开
///   ERR &lt;msg&gt;     出错
/// 参数 --allow-injected 会允许上报模拟按键（仅用于自测）。
/// </summary>
public static class KeyHook
{
    private const int WH_KEYBOARD_LL = 13;
    private const int WM_KEYDOWN = 0x0100;
    private const int WM_KEYUP = 0x0101;
    private const int WM_SYSKEYDOWN = 0x0104;
    private const int WM_SYSKEYUP = 0x0105;
    private const int LLKHF_EXTENDED = 0x01;
    private const int LLKHF_INJECTED = 0x10;

    [StructLayout(LayoutKind.Sequential)]
    private struct KBDLLHOOKSTRUCT
    {
        public int vkCode;
        public int scanCode;
        public int flags;
        public int time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MSG
    {
        public IntPtr hwnd;
        public uint message;
        public IntPtr wParam;
        public IntPtr lParam;
        public uint time;
        public int ptX;
        public int ptY;
    }

    private delegate IntPtr LowLevelProc(int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr SetWindowsHookEx(int idHook, LowLevelProc lpfn, IntPtr hMod, uint dwThreadId);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool UnhookWindowsHookEx(IntPtr hhk);

    [DllImport("user32.dll")]
    private static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("kernel32.dll", CharSet = CharSet.Auto)]
    private static extern IntPtr GetModuleHandle(string lpModuleName);

    [DllImport("user32.dll")]
    private static extern int GetMessage(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);

    [DllImport("user32.dll")]
    private static extern bool TranslateMessage(ref MSG lpMsg);

    [DllImport("user32.dll")]
    private static extern IntPtr DispatchMessage(ref MSG lpMsg);

    private static LowLevelProc _proc;
    private static IntPtr _hook = IntPtr.Zero;
    private static bool _allowInjected = false;

    public static void Main(string[] args)
    {
        for (int i = 0; i < args.Length; i++)
        {
            if (args[i] == "--allow-injected") _allowInjected = true;
        }

        _proc = HookCallback;
        _hook = SetWindowsHookEx(WH_KEYBOARD_LL, _proc, GetModuleHandle(null), 0);
        if (_hook == IntPtr.Zero)
        {
            Console.Error.WriteLine("ERR 无法安装键盘钩子，错误码 " + Marshal.GetLastWin32Error());
            return;
        }

        // 父进程（Electron）退出后 stdin 会被关闭，借此自动结束自己，避免残留进程
        Thread watcher = new Thread(WatchStdin);
        watcher.IsBackground = true;
        watcher.Start();

        Console.Out.WriteLine("READY");
        Console.Out.Flush();

        MSG msg;
        while (GetMessage(out msg, IntPtr.Zero, 0, 0) > 0)
        {
            TranslateMessage(ref msg);
            DispatchMessage(ref msg);
        }

        UnhookWindowsHookEx(_hook);
    }

    private static void WatchStdin()
    {
        bool eof = false;
        try
        {
            while (Console.In.ReadLine() != null)
            {
            }
            eof = true;
        }
        catch (Exception)
        {
            // 没有可用的 stdin 管道时不做处理，避免误退出
        }
        if (eof) Environment.Exit(0);
    }

    private static IntPtr HookCallback(int nCode, IntPtr wParam, IntPtr lParam)
    {
        if (nCode >= 0)
        {
            KBDLLHOOKSTRUCT data = (KBDLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(KBDLLHOOKSTRUCT));
            int message = (int)wParam;
            bool isDown = message == WM_KEYDOWN || message == WM_SYSKEYDOWN;
            bool isUp = message == WM_KEYUP || message == WM_SYSKEYUP;
            bool isInjected = (data.flags & LLKHF_INJECTED) != 0;

            if ((isDown || isUp) && (!isInjected || _allowInjected))
            {
                bool extended = (data.flags & LLKHF_EXTENDED) != 0;
                Console.Out.WriteLine((isDown ? "D " : "U ") + data.vkCode + " " + (extended ? "1" : "0"));
                Console.Out.Flush();
            }
        }
        return CallNextHookEx(_hook, nCode, wParam, lParam);
    }
}
