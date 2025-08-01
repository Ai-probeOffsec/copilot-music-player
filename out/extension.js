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
const player = require('play-sound')({
// Optional: specify a custom player, e.g., 'mplayer' or 'afplay'
// player: 'mplayer'
});
let musicProcess;
let shouldLoopMusic = false;
function playMusic(context) {
    if (musicProcess && shouldLoopMusic) {
        return; // Music is already playing and set to loop
    }
    shouldLoopMusic = true; // Start looping
    const audioFilePath = path.join(context.extensionPath, 'resources', 'raj_music.mp3');
    console.log(`Attempting to play music from: ${audioFilePath}`);
    const startPlaying = () => {
        musicProcess = player.play(audioFilePath, (err) => {
            if (err) {
                console.error('Error playing music:', err);
                vscode.window.showErrorMessage(`Failed to play music. Error: ${err.message || err}. Do you have a media player (like mplayer or vlc) installed and in your system's PATH?`);
                shouldLoopMusic = false; // Stop looping on error
            }
            if (shouldLoopMusic) {
                // If music ended and we still want to loop, play again
                startPlaying();
            }
            else {
                musicProcess = undefined; // Reset when music finishes and no longer looping
            }
        });
    };
    startPlaying();
}
function stopMusic() {
    shouldLoopMusic = false; // Stop looping
    if (musicProcess) {
        musicProcess.kill();
        musicProcess = undefined;
    }
}
function activate(context) {
    console.log('Congratulations, your extension "copilot-music-player" is now active!');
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