"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
const path = __importStar(require("path"));
const player = require('play-sound')({});
let musicProcess;
let shouldLoopMusic = false;
let playlist = [];
let panel = undefined;
function getNonce() {
    let text = '';
    const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < 32; i++) {
        text += possible.charAt(Math.floor(Math.random() * possible.length));
    }
    return text;
}
function getWebviewContent(context, panel) {
    const nonce = getNonce();
    // Get paths to resources on disk
    const scriptUri = vscode.Uri.joinPath(context.extensionUri, 'media', 'main.js');
    const stylesUri = vscode.Uri.joinPath(context.extensionUri, 'media', 'main.css');
    // And get the special URI to use in the webview
    const scriptWebviewUri = panel.webview.asWebviewUri(scriptUri);
    const stylesWebviewUri = panel.webview.asWebviewUri(stylesUri);
    return `<!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${panel.webview.cspSource}; script-src 'nonce-${nonce}';">
        <title>Add Songs</title>
    </head>
    <body>
        <h1>Add Your Favorite Songs</h1>
        <button id="add-song-button">Add Songs</button>
        <br>
        <h2>Playlist</h2>
        <ul id="playlist"></ul>

        <script nonce="${nonce}">
            const vscode = acquireVsCodeApi();
            const addButton = document.getElementById('add-song-button');
            const playlistElement = document.getElementById('playlist');

            addButton.addEventListener('click', () => {
                vscode.postMessage({
                    command: 'requestAddSongs'
                });
            });

            window.addEventListener('message', event => {
                const message = event.data;
                switch (message.command) {
                    case 'updatePlaylist':
                        playlistElement.innerHTML = '';
                        if (message.playlist && message.playlist.length > 0) {
                            message.playlist.forEach(song => {
                                const li = document.createElement('li');
                                // Just show the filename, not the full path
                                li.textContent = song.split(/[\\/]/).pop();
                                playlistElement.appendChild(li);
                            });
                        }
                        break;
                }
            });
        </script>
    </body>
    </html>`;
}
function playMusic(context) {
    if (musicProcess && shouldLoopMusic) {
        return; // Music is already playing and set to loop
    }
    shouldLoopMusic = true;
    console.log('playMusic called. Current playlist:', JSON.stringify(playlist));
    if (playlist.length === 0) {
        console.log('Playlist is empty, adding default song.');
        const defaultSong = path.join(context.extensionPath, 'resources', 'raj_music.mp3');
        // We don't save the default song to the persistent playlist.
        // It's only used for the current session if the playlist is empty.
        const temporaryPlaylist = [defaultSong];
        playSongFromList(context, temporaryPlaylist);
    }
    else {
        playSongFromList(context, playlist);
    }
}
function playSongFromList(context, list) {
    let currentSongIndex = 0;
    const startPlaying = () => {
        if (!shouldLoopMusic || list.length === 0) {
            console.log('Stopping music loop.');
            stopMusic();
            return;
        }
        const audioFilePath = list[currentSongIndex];
        console.log(`Attempting to play from index ${currentSongIndex}: ${audioFilePath}`);
        if (!audioFilePath) {
            vscode.window.showErrorMessage('Invalid audio file path. Cannot play music.');
            stopMusic();
            return;
        }
        musicProcess = player.play(audioFilePath, (err) => {
            if (err) {
                console.error('Error playing music:', err);
                // The error message from the user indicates the library is working, but the file is missing.
                // Let's make the error message more specific.
                if (err.message && err.message.includes('No audio file specified')) {
                    vscode.window.showErrorMessage(`Failed to play music: The playlist seems to be empty or the file path is wrong.`);
                }
                else {
                    vscode.window.showErrorMessage(`Failed to play music: ${err.message || err}. Make sure a media player like 'mplayer' or 'vlc' is installed and in your system's PATH.`);
                }
                stopMusic(); // Stop trying to play on error.
                return;
            }
            // Song finished playing, loop to the next one.
            currentSongIndex = (currentSongIndex + 1) % list.length;
            startPlaying();
        });
    };
    startPlaying();
}
function stopMusic() {
    console.log('stopMusic called.');
    shouldLoopMusic = false;
    if (musicProcess) {
        musicProcess.kill();
        musicProcess = undefined;
    }
}
function activate(context) {
    console.log('Congratulations, your extension "copilot-music-player" is now active!');
    // Load the playlist from global state
    const savedPlaylist = context.globalState.get('playlist');
    if (savedPlaylist) {
        console.log('Loaded playlist from storage:', savedPlaylist);
        playlist = savedPlaylist;
    }
    let panel = undefined;
    context.subscriptions.push(vscode.commands.registerCommand('copilot-music-player.addSong', () => {
        if (panel) {
            panel.reveal(vscode.ViewColumn.One);
        }
        else {
            panel = vscode.window.createWebviewPanel('addSong', 'Add Songs', vscode.ViewColumn.One, {
                enableScripts: true
            });
            panel.webview.html = getWebviewContent(context, panel);
            panel.onDidDispose(() => {
                panel = undefined;
            }, null, context.subscriptions);
            panel.webview.onDidReceiveMessage(async (message) => {
                switch (message.command) {
                    case 'requestAddSongs':
                        const uris = await vscode.window.showOpenDialog({
                            canSelectMany: true,
                            openLabel: 'Add Songs',
                            filters: {
                                'Audio': ['mp3']
                            }
                        });
                        if (uris) {
                            const newSongs = uris.map(uri => uri.fsPath);
                            console.log('Replacing playlist with new songs:', newSongs);
                            playlist = newSongs; // Replace the old playlist
                            // Save the updated playlist to global state
                            await context.globalState.update('playlist', playlist);
                            console.log('Saved updated playlist to storage.');
                            if (panel) {
                                panel.webview.postMessage({ command: 'updatePlaylist', playlist });
                            }
                        }
                        return;
                }
            }, undefined, context.subscriptions);
        }
    }));
    if (vscode.lm && vscode.chat) {
        console.log('vscode.lm and vscode.chat are available!');
        const participant = vscode.chat.createChatParticipant('copilot-music-player', async (request, chatContext, response, token) => {
            response.progress('Thinking...');
            try {
                playMusic(context);
                const [model] = await vscode.lm.selectChatModels({
                    vendor: 'copilot',
                    family: 'gpt-4o' // Or other suitable model
                });
                if (!model) {
                    response.markdown('No language model available. Please ensure you have GitHub Copilot installed and configured.');
                    return;
                }
                const messages = [
                    vscode.LanguageModelChatMessage.User(request.prompt)
                ];
                const chatResponse = await model.sendRequest(messages, {}, token);
                for await (const chunk of chatResponse.text) {
                    response.markdown(chunk);
                }
                response.markdown('\n\nMusic stopped.');
            }
            catch (error) {
                console.error('Error in chat participant:', error);
                response.markdown(`An error occurred: ${error.message || error}`);
            }
            finally {
                stopMusic();
            }
        });
        context.subscriptions.push(participant);
    }
    else {
        console.log('vscode.lm or vscode.chat is NOT available.');
    }
}
function deactivate() {
    stopMusic();
}
//# sourceMappingURL=extension.js.map