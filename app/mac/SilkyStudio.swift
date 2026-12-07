// "Silky Studio.app": a Dock icon around app/Silky Studio.command. The script still does the real work: it starts the editor
// server, opens the editor in its own Chrome window, and stops the server when that window is gone.
//   click          runs the script, without a Terminal window
//   click again    brings the open editor window forward (no second window)
//   Quit           stops what this app started
// Build with app/mac/build.sh. Test runs may set SILKY_PORT, SILKY_APPDATA, SILKY_LOG (the script reads them too).
import AppKit

let env = ProcessInfo.processInfo.environment
let project = env["SILKY_PROJECT"] ?? (Bundle.main.object(forInfoDictionaryKey: "SilkyProject") as? String ?? "")
let port = env["SILKY_PORT"] ?? "5180"
let url = "http://127.0.0.1:\(port)"
let appData = env["SILKY_APPDATA"] ?? NSHomeDirectory() + "/Library/Application Support/SilkyStudio"
let profile = appData + "/window-profile"
let chrome: String = ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
                      NSHomeDirectory() + "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
    .first { FileManager.default.isExecutableFile(atPath: $0) } ?? ""

let session: URLSession = {
    let c = URLSessionConfiguration.ephemeral
    c.connectionProxyDictionary = [:]
    c.timeoutIntervalForRequest = 2
    return URLSession(configuration: c)
}()

/// number of editor windows open, or nil when the editor server does not answer
func pages(_ done: @escaping (Int?) -> Void) {
    session.dataTask(with: URL(string: url + "/api/pages")!) { body, _, _ in
        var n: Int? = nil
        if let body = body, let o = (try? JSONSerialization.jsonObject(with: body)) as? [String: Any] { n = o["open"] as? Int }
        DispatchQueue.main.async { done(n) }
    }.resume()
}

/// the main process of the EDITOR's Chrome (it has its own profile folder), never the everyday Chrome
func editorChrome() -> NSRunningApplication? {
    let ps = Process()
    ps.executableURL = URL(fileURLWithPath: "/bin/ps")
    ps.arguments = ["-axww", "-o", "pid=,command="]
    let pipe = Pipe()
    ps.standardOutput = pipe
    do { try ps.run() } catch { return nil }
    let out = String(decoding: pipe.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self)
    ps.waitUntilExit()
    for line in out.split(separator: "\n") where line.contains("--user-data-dir=" + profile) && !line.contains("--type=") {
        if let first = line.split(separator: " ").first, let pid = pid_t(first), let app = NSRunningApplication(processIdentifier: pid) { return app }
    }
    return nil
}

final class Studio: NSObject, NSApplicationDelegate {
    var script: Process?
    var timer: Timer?
    var windowAskedAt = Date.distantPast   // a window takes a few seconds to appear: do not ask for a second one meanwhile
    var quitting = false

    func applicationDidFinishLaunching(_ note: Notification) {
        buildMenu()
        pages { n in
            if let n = n {                      // already running (started from the .command or `npm run editor`)
                if n > 0 { self.showWindow() } else { self.openWindow() }
                self.watch(seen: n > 0)
            } else {
                self.startScript()
            }
        }
    }

    func startScript() {
        let file = project + "/app/Silky Studio.command"
        guard FileManager.default.fileExists(atPath: file) else { return fail("The Silky Studio folder was not found:\n" + project) }
        let logDir = NSHomeDirectory() + "/Library/Logs/SilkyStudio"
        try? FileManager.default.createDirectory(atPath: logDir, withIntermediateDirectories: true)
        let log = logDir + "/app.log"
        FileManager.default.createFile(atPath: log, contents: nil)
        let p = Process()
        p.executableURL = URL(fileURLWithPath: "/bin/bash")
        p.arguments = [file]
        var e = env
        if e["LANG"] == nil { e["LANG"] = "en_US.UTF-8" }
        p.environment = e
        if let h = FileHandle(forWritingAtPath: log) { p.standardOutput = h; p.standardError = h }
        p.terminationHandler = { _ in DispatchQueue.main.async { self.scriptEnded() } }
        do { try p.run() } catch { return fail("Silky Studio could not be started. Details: " + log) }
        script = p
        windowAskedAt = Date()
    }

    func scriptEnded() {
        script = nil
        if quitting { NSApp.reply(toApplicationShouldTerminate: true); return }
        // the script also ends at once when the server was already running: then stay while the window is open
        pages { n in if let n = n { self.watch(seen: n > 0) } else { NSApp.terminate(nil) } }
    }

    /// for a server this app did not start: leave the Dock when the editor window has been gone for a while
    func watch(seen already: Bool) {
        var seen = already, quiet = 0, ticks = 0
        timer?.invalidate()
        timer = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { _ in
            pages { n in
                ticks += 1
                guard let open = n else { return NSApp.terminate(nil) }
                if open > 0 { seen = true; quiet = 0 }
                else if seen || ticks > 45 { quiet += 1; if quiet >= 5 { NSApp.terminate(nil) } }
            }
        }
    }

    func openWindow() {
        windowAskedAt = Date()
        guard !chrome.isEmpty else { NSWorkspace.shared.open(URL(string: url)!); return }
        let p = Process()
        p.executableURL = URL(fileURLWithPath: chrome)
        p.arguments = ["--app=" + url, "--user-data-dir=" + profile, "--window-size=1600,940", "--no-first-run",
                       "--no-default-browser-check", "--disable-features=Translate"]
        p.standardOutput = FileHandle.nullDevice
        p.standardError = FileHandle.nullDevice
        try? p.run()
    }

    @objc func showWindow() {
        guard let app = editorChrome() else { return openWindow() }
        NSApp.yieldActivation(to: app)
        app.activate(from: NSRunningApplication.current, options: [.activateAllWindows])
    }

    // a click on the Dock icon while running
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows: Bool) -> Bool {
        pages { n in
            guard let open = n else { return }                                  // still starting
            if open > 0 { self.showWindow() }
            else if Date().timeIntervalSince(self.windowAskedAt) > 12 { self.openWindow() }
        }
        return false
    }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        guard let p = script, p.isRunning else { return .terminateNow }
        quitting = true
        p.terminate()                                                           // the script closes its window and server
        DispatchQueue.main.asyncAfter(deadline: .now() + 20) { NSApp.reply(toApplicationShouldTerminate: true) }
        return .terminateLater
    }

    func fail(_ message: String) {
        let a = NSAlert()
        a.messageText = "Silky Studio"
        a.informativeText = message
        NSApp.activate(ignoringOtherApps: true)
        a.runModal()
        NSApp.terminate(nil)
    }

    func buildMenu() {
        let bar = NSMenu(), item = NSMenuItem(), menu = NSMenu()
        bar.addItem(item)
        let show = NSMenuItem(title: "Show Studio Window", action: #selector(showWindow), keyEquivalent: "")
        show.target = self
        menu.addItem(show)
        menu.addItem(NSMenuItem(title: "Quit Silky Studio", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"))
        item.submenu = menu
        NSApp.mainMenu = bar
    }
}

let application = NSApplication.shared
let studio = Studio()
application.delegate = studio
application.setActivationPolicy(.regular)
application.run()
