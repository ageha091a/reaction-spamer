const logBox = document.getElementById('log');
let isRunning = false;

function addLog(text, type = '') {
    const time = new Date().toLocaleTimeString();
    const div = document.createElement('div');
    div.className = type;
    div.textContent = `[${time}] ${text}`;
    logBox.insertBefore(div, logBox.firstChild);
}

function stopProcess() {
    isRunning = false;
    addLog("停止命令を送信しました...", "error");
}

async function fetchLatestMessage() {
    const token = document.getElementById('token').value;
    const channelId = document.getElementById('channelId').value;
    if (!token || !channelId) return;
    try {
        const res = await fetch(`https://discord.com/api/v9/channels/${channelId}/messages?limit=1`, {
            headers: { 'Authorization': token }
        });
        if (res.ok) {
            const data = await res.json();
            if (data.length > 0) {
                document.getElementById('messageId').value = data[0].id;
                addLog("ID取得成功", "success");
            }
        }
    } catch (err) { addLog("通信エラー", "error"); }
}

async function startReacting() {
    const token = document.getElementById('token').value;
    const channelId = document.getElementById('channelId').value;
    const singleMessageId = document.getElementById('messageId').value;
    const emojis = document.getElementById('emojis').value.split(',').map(e => e.trim()).filter(e => e);
    const isBurst = document.getElementById('isBurst').checked;

    if (!token || !channelId) return alert("トークンとチャンネルIDは必須です");

    isRunning = true;
    document.getElementById('startBtn').disabled = true;
    document.getElementById('stopBtn').disabled = false;

    if (singleMessageId) {
        await processMessage(token, channelId, singleMessageId, emojis, isBurst);
    } else {
        await processAllMessages(token, channelId, emojis, isBurst);
    }

    isRunning = false;
    document.getElementById('startBtn').disabled = false;
    document.getElementById('stopBtn').disabled = true;
    addLog("すべての処理が終了しました", "info");
}

async function processAllMessages(token, channelId, emojis, isBurst) {
    let lastId = null;
    while (isRunning) {
        let url = `https://discord.com/api/v9/channels/${channelId}/messages?limit=50`;
        if (lastId) url += `&before=${lastId}`;

        const res = await fetch(url, { headers: { 'Authorization': token } });
        if (!res.ok) break;
        const messages = await res.json();
        if (messages.length === 0) break;

        for (const msg of messages) {
            if (!isRunning) return;
            await processMessage(token, channelId, msg.id, emojis, isBurst);
            lastId = msg.id;
        }
    }
}

async function processMessage(token, channelId, messageId, emojis, isBurst) {
    for (const emoji of emojis) {
        if (!isRunning) return;
        const encoded = encodeURIComponent(emoji);
        let url = `https://discord.com/api/v9/channels/${channelId}/messages/${messageId}/reactions/${encoded}/%40me`;
        if (isBurst) url += `?location=Message%20Inline%20Buttons&type=1`;

        try {
            const res = await fetch(url, { method: 'PUT', headers: { 'Authorization': token } });
            if (res.status === 204) {
                addLog(`成功: ${messageId.slice(-4)}.. に ${emoji}`);
            } else if (res.status === 429) {
                const retry = (await res.json()).retry_after || 1;
                addLog(`制限中: ${retry}秒待機`, "error");
                await new Promise(r => setTimeout(r, retry * 1000));
            }
        } catch (e) { addLog("リクエスト失敗", "error"); }
        await new Promise(r => setTimeout(r, 100));
    }
}