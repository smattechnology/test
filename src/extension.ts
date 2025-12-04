import * as vscode from "vscode";
import { spawn, ChildProcess } from "child_process";
import kill from "tree-kill";

let process: ChildProcess | undefined;
let isRunning = false;

export function activate(context: vscode.ExtensionContext) {
  const outputChannel = vscode.window.createOutputChannel("NPM Dev");
  context.subscriptions.push(outputChannel);

  // Status bar item
  const statusBarItem = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Left,
    -100
  );
  statusBarItem.command = "npm-runner.toggleDev";
  context.subscriptions.push(statusBarItem);

  const updateStatusBar = () => {
    statusBarItem.text = isRunning
      ? "$(primitive-square) Stop Dev Server"
      : "$(triangle-right) Run Dev Server";
    statusBarItem.tooltip = isRunning
      ? "Stop the running dev server"
      : "Run the dev server";
    statusBarItem.show();
  };

  // Toggle Dev Server
  const disposable = vscode.commands.registerCommand(
    "npm-runner.toggleDev",
    () => {
      if (!isRunning) {
        // --- START DEV SERVER ---
        outputChannel.clear();
        outputChannel.show(true);

        process = spawn("npm", ["run", "dev"], {
          cwd: vscode.workspace.workspaceFolders?.[0].uri.fsPath,
          shell: true,
          detached: true,
        });

        // Capture stdout and stderr
        process.stdout?.on("data", (data) =>
          outputChannel.appendLine(data.toString().trim())
        );
        process.stderr?.on("data", (data) =>
          outputChannel.appendLine(data.toString().trim())
        );

        // Handle process close
        process.once("close", () => {
          isRunning = false;
          updateStatusBar();
        });

        isRunning = true;
      } else {
        // --- STOP DEV SERVER ---
        if (process && process.pid && !process.killed) {
          try {
            // Kill the process tree safely
            kill(process.pid, "SIGINT");
          } catch (err) {
            console.error("Error stopping dev server:", err);
          }

          process = undefined;
          isRunning = false;

          // Stop OutputChannel and show message
          outputChannel.clear();
          outputChannel.appendLine("Dev server stopped by user.");
        }
      }

      updateStatusBar();
    }
  );

  context.subscriptions.push(disposable);

  // Optional: Restart command
  const restartDisposable = vscode.commands.registerCommand(
    "npm-runner.restartDev",
    () => {
      if (isRunning) {
        vscode.commands.executeCommand("npm-runner.toggleDev").then(() => {
          vscode.commands.executeCommand("npm-runner.toggleDev");
        });
      } else {
        vscode.commands.executeCommand("npm-runner.toggleDev");
      }
    }
  );
  context.subscriptions.push(restartDisposable);

  updateStatusBar();
}

// Deactivate extension: kill any running dev server
export function deactivate() {
  if (process && process.pid && !process.killed) {
    try {
      kill(process.pid, "SIGINT");
    } catch {}
  }
}
