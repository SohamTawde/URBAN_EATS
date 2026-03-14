const { app, BrowserWindow, Menu } = require("electron");
const { spawn } = require("child_process");
const path = require("path");
const http = require("http");


let splash;
let mainWindow;
let backendProcess;

// We'll set the menu after the app is ready

/* ---------------- BACKEND ---------------- */

function startBackend() {
    console.log("Starting Spring Boot backend...");

    backendProcess = spawn(
        "cmd.exe",
        ["/c", "mvn spring-boot:run"],
        {
            cwd: path.join(__dirname, ".."), // folder containing pom.xml
            windowsHide: true
        }
    );

    backendProcess.stdout.on("data", (data) => {
        console.log(`BACKEND: ${data}`);
    });

    backendProcess.stderr.on("data", (data) => {
        console.error(`BACKEND ERROR: ${data}`);
    });
}

/* -------- WAIT FOR BACKEND (IMPORTANT) -------- */

function waitForBackend(url, timeout = 30000) {
    const start = Date.now();

    return new Promise((resolve, reject) => {
        const check = () => {
            http.get(url, (res) => {
                if (res.statusCode === 200) {
                    resolve();
                } else {
                    retry();
                }
            }).on("error", retry);
        };

        const retry = () => {
            if (Date.now() - start > timeout) {
                reject(new Error("Backend did not start in time"));
            } else {
                setTimeout(check, 500);
            }
        };

        check();
    });
}

/* ---------------- WINDOWS ---------------- */

async function createWindows() {
    // Splash
    splash = new BrowserWindow({
        width: 420,
        height: 420,
        frame: false,
        alwaysOnTop: true,
        transparent: true
    });

    splash.loadFile(path.join(__dirname, "splash.html"));

    // Main window (hidden)
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        show: false
    });

    try {
        await waitForBackend("http://localhost:8080");
        await mainWindow.loadURL("http://localhost:8080/index.html");

        splash.close();
        mainWindow.show();
    } catch (err) {
        console.error(err);
        splash.close();
        mainWindow.loadURL(
            "data:text/html,<h2 style='font-family:sans-serif'>Backend failed to start</h2>"
        );
        mainWindow.show();
    }
}

/* ---------------- APP LIFECYCLE ---------------- */

app.whenReady().then(() => {
    if (Menu) {
        Menu.setApplicationMenu(null);
    }
    startBackend();
    createWindows();
});

app.on("window-all-closed", () => {
    if (backendProcess) {
        backendProcess.kill();
    }
    if (process.platform !== "darwin") {
        app.quit();
    }
});
