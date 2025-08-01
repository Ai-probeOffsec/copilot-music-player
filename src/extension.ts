
import * as vscode from 'vscode';
import * as path from 'path';
const player = require('play-sound')({
    // Optional: specify a custom player, e.g., 'mplayer' or 'afplay'
    // player: 'mplayer'
});

let musicProcess: any;
let shouldLoopMusic: boolean = false;

function playMusic(context: vscode.ExtensionContext) {
    if (musicProcess && shouldLoopMusic) {
        return; // Music is already playing and set to loop
    }

    shouldLoopMusic = true; // Start looping

    const audioFilePath = path.join(context.extensionPath, 'resources', 'raj_music.mp3');
    console.log(`Attempting to play music from: ${audioFilePath}`);

    const startPlaying = () => {
        musicProcess = player.play(audioFilePath, (err: any) => {
            if (err) {
                console.error('Error playing music:', err);
                vscode.window.showErrorMessage(`Failed to play music. Error: ${err.message || err}. Do you have a media player (like mplayer or vlc) installed and in your system's PATH?`);
                shouldLoopMusic = false; // Stop looping on error
            }

            if (shouldLoopMusic) {
                // If music ended and we still want to loop, play again
                startPlaying();
            } else {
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

export function activate(context: vscode.ExtensionContext) {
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

            } catch (error: any) {
                console.error('Error in chat participant:', error);
                response.markdown(`An error occurred: ${error.message || error}`);
            } finally {
                stopMusic();
            }
        });

        context.subscriptions.push(participant);

    } else {
        console.log('vscode.lm or vscode.chat is NOT available.');
    }
}

export function deactivate() {
    stopMusic();
}
