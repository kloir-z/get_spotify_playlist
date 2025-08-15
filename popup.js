let currentTracks = [];
let currentPlaylistName = '';

document.addEventListener('DOMContentLoaded', function() {
  // ボタンイベントリスナーを設定
  document.getElementById('get-spotify').addEventListener('click', () => getSpotifyTracks(false));
  document.getElementById('add-tracks').addEventListener('click', () => getSpotifyTracks(true));
  document.getElementById('export-json').addEventListener('click', exportJSON);
  document.getElementById('copy-json').addEventListener('click', copyToClipboard);
  
  // 保存された楽曲データがあるかチェック
  chrome.storage.local.get(['tracks'], function(result) {
    if (result.tracks && result.tracks.length > 0) {
      currentTracks = result.tracks;
      displayTracks(currentTracks);
      showExportSection();
      document.getElementById('add-tracks').style.display = 'block';
      updateStatus(`保存済み: ${currentTracks.length}曲`, 'spotify-status');
    }
  });
});

// 楽曲の一意性を判定する関数
function getTrackId(track) {
  return `${track.name.toLowerCase()}::${track.artist.toLowerCase()}`;
}

// 重複を除去してマージする関数
function mergeTracksWithoutDuplicates(existingTracks, newTracks) {
  const trackSet = new Set();
  const result = [...existingTracks];
  
  // 既存楽曲のIDを記録
  existingTracks.forEach(track => {
    trackSet.add(getTrackId(track));
  });
  
  // 新しい楽曲で重複していないものを追加
  let addedCount = 0;
  newTracks.forEach(track => {
    const trackId = getTrackId(track);
    if (!trackSet.has(trackId)) {
      result.push(track);
      addedCount++;
    }
  });
  
  return { tracks: result, addedCount };
}

async function getSpotifyTracks(isAddMode = false) {
  try {
    updateStatus(isAddMode ? '楽曲を追加取得中...' : 'プレイリストを取得中...', 'spotify-status');
    
    // 現在のアクティブタブを取得
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab.url.includes('spotify.com/playlist/')) {
      updateStatus('Spotifyのプレイリストページを開いてください', 'spotify-status', true);
      return;
    }
    
    // コンテンツスクリプトにメッセージを送信
    chrome.tabs.sendMessage(tab.id, { action: 'getTracks' }, (response) => {
      if (chrome.runtime.lastError) {
        updateStatus('ページを再読み込みしてから再試行してください', 'spotify-status', true);
        return;
      }
      
      if (response && response.tracks && response.tracks.length > 0) {
        if (response.playlistName) {
          currentPlaylistName = response.playlistName;
        }
        
        if (isAddMode && currentTracks.length > 0) {
          // 追加モード：重複チェックしてマージ
          const result = mergeTracksWithoutDuplicates(currentTracks, response.tracks);
          currentTracks = result.tracks;
          
          if (result.addedCount > 0) {
            updateStatus(`${result.addedCount}曲を追加しました（合計: ${currentTracks.length}曲）`, 'spotify-status');
          } else {
            updateStatus('新しい楽曲は見つかりませんでした（0曲追加）', 'spotify-status');
          }
        } else {
          // 新規取得モード
          currentTracks = response.tracks;
          updateStatus(`${currentTracks.length}曲を取得しました`, 'spotify-status');
          document.getElementById('add-tracks').style.display = 'block';
        }
        
        // ローカルストレージに保存
        chrome.storage.local.set({ tracks: currentTracks });
        
        displayTracks(currentTracks);
        showExportSection();
      } else {
        updateStatus('楽曲が見つかりません。ページが完全に読み込まれているか確認してください', 'spotify-status', true);
      }
    });
  } catch (error) {
    updateStatus('エラーが発生しました: ' + error.message, 'spotify-status', true);
  }
}

function exportJSON() {
  if (!currentTracks || currentTracks.length === 0) {
    updateStatus('まずSpotifyから楽曲を取得してください', 'main-status', true);
    return;
  }
  
  const jsonData = JSON.stringify(currentTracks, null, 2);
  const blob = new Blob([jsonData], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = 'spotify-playlist.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  
  updateStatus('JSONファイルをダウンロードしました', 'main-status');
}

async function copyToClipboard() {
  if (!currentTracks || currentTracks.length === 0) {
    updateStatus('まずSpotifyから楽曲を取得してください', 'main-status', true);
    return;
  }
  
  const jsonData = JSON.stringify(currentTracks, null, 2);
  
  try {
    await navigator.clipboard.writeText(jsonData);
    updateStatus('JSONをクリップボードにコピーしました', 'main-status');
  } catch (err) {
    // フォールバック方法
    const textArea = document.createElement('textarea');
    textArea.value = jsonData;
    document.body.appendChild(textArea);
    textArea.select();
    document.execCommand('copy');
    document.body.removeChild(textArea);
    updateStatus('JSONをクリップボードにコピーしました', 'main-status');
  }
}

function displayTracks(tracks) {
  const listEl = document.getElementById('track-list');
  const playlistInfo = currentPlaylistName ? `<div class="info-text">プレイリスト: ${currentPlaylistName}</div>` : '';
  listEl.innerHTML = playlistInfo + tracks.map((track, i) => `
    <div class="track">
      <span class="track-number">${i + 1}</span>
      <span class="track-info">${track.name} - ${track.artist}</span>
    </div>
  `).join('');
}

function showExportSection() {
  document.getElementById('export-section').style.display = 'block';
}

function updateStatus(message, elementId = 'main-status', isError = false) {
  const statusEl = document.getElementById(elementId);
  statusEl.textContent = message;
  statusEl.style.display = 'block';
  statusEl.className = 'status' + (isError ? ' error' : '');
}