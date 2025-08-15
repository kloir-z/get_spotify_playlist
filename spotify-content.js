// Spotifyページから楽曲情報を取得するコンテンツスクリプト
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getTracks') {
    console.log('Getting Spotify tracks...');
    
    const tracks = extractSpotifyTracks();
    const playlistName = getPlaylistName();
    console.log(`Extracted ${tracks.length} tracks from ${playlistName}`);
    sendResponse({ tracks, playlistName });
  }
});

function extractSpotifyTracks() {
  const tracks = [];
  
  try {
    // 複数のセレクターパターンを試行
    const selectors = [
      '[data-testid="tracklist-row"]',
      '.tracklist-row',
      '[role="row"]',
      '.track-item'
    ];
    
    let trackElements = null;
    
    // 利用可能なセレクターを見つける
    for (const selector of selectors) {
      trackElements = document.querySelectorAll(selector);
      if (trackElements.length > 0) {
        console.log(`セレクター "${selector}" で ${trackElements.length} 個の楽曲要素を発見`);
        break;
      }
    }
    
    if (!trackElements || trackElements.length === 0) {
      console.log('楽曲要素が見つかりません。別の方法を試します...');
      return extractTracksAlternative();
    }
    
    // おすすめセクションを除外
    trackElements = Array.from(trackElements).filter(el => {
      // おすすめセクション内の要素を除外
      const recommendedSection = el.closest('.kwe0I8sSNMv3gYBjkRYP') || 
                                 el.closest('[data-testid="recommendations"]') ||
                                 el.closest('.recommendations-section');
      return !recommendedSection;
    });
    
    console.log(`おすすめを除外後: ${trackElements.length} 個の楽曲要素`);
    
    // 各楽曲要素から情報を抽出
    trackElements.forEach((el, index) => {
      const track = extractTrackInfo(el, index);
      if (track && track.name && track.artist) {
        tracks.push(track);
      }
    });
    
  } catch (error) {
    console.error('楽曲抽出エラー:', error);
    return extractTracksAlternative();
  }
  
  return tracks;
}

function extractTrackInfo(element, index) {
  const track = { name: '', artist: '', album: '' };
  
  try {
    // 楽曲名の抽出パターン
    const nameSelectors = [
      'a[data-testid="internal-track-link"] div',
      '.track-name',
      '[data-testid="track-name"]',
      '.tracklist-name',
      'a[href*="/track/"] div'
    ];
    
    for (const selector of nameSelectors) {
      const nameEl = element.querySelector(selector);
      if (nameEl && nameEl.textContent.trim()) {
        track.name = nameEl.textContent.trim();
        break;
      }
    }
    
    // アーティスト名の抽出パターン
    const artistSelectors = [
      'span[data-testid="artist-name"]',
      'a[data-testid="artist-link"]',
      '.artist-name',
      'a[href*="/artist/"]',
      '.tracklist-artists a'
    ];
    
    for (const selector of artistSelectors) {
      const artistEl = element.querySelector(selector);
      if (artistEl && artistEl.textContent.trim()) {
        track.artist = artistEl.textContent.trim();
        break;
      }
    }
    
    // アルバム名の抽出（オプション）
    const albumSelectors = [
      'a[data-testid="album-link"]',
      '.album-name',
      'a[href*="/album/"]'
    ];
    
    for (const selector of albumSelectors) {
      const albumEl = element.querySelector(selector);
      if (albumEl && albumEl.textContent.trim()) {
        track.album = albumEl.textContent.trim();
        break;
      }
    }
    
    console.log(`楽曲 ${index + 1}:`, track);
    return track;
    
  } catch (error) {
    console.error(`楽曲 ${index + 1} の抽出エラー:`, error);
    return null;
  }
}

function extractTracksAlternative() {
  // 代替抽出方法：aria-labelやtitleを使用
  const tracks = [];
  
  try {
    // プレイボタンを含む要素からトラック情報を推測
    const playButtons = document.querySelectorAll('[aria-label*="Play"], [title*="Play"]');
    
    playButtons.forEach((button, index) => {
      const trackContainer = button.closest('[role="row"], .track, .tracklist-row');
      if (trackContainer) {
        const links = trackContainer.querySelectorAll('a[href*="/track/"]');
        const artistLinks = trackContainer.querySelectorAll('a[href*="/artist/"]');
        
        if (links.length > 0 && artistLinks.length > 0) {
          tracks.push({
            name: links[0].textContent.trim(),
            artist: artistLinks[0].textContent.trim(),
            album: ''
          });
        }
      }
    });
    
    if (tracks.length === 0) {
      console.log('代替方法でも楽曲が見つかりませんでした');
      // 最後の手段：すべてのリンクから推測
      return extractFromAllLinks();
    }
    
    console.log(`代替方法で ${tracks.length} 曲を抽出`);
    return tracks;
    
  } catch (error) {
    console.error('代替抽出方法でエラー:', error);
    return [];
  }
}

function extractFromAllLinks() {
  const tracks = [];
  const trackLinks = document.querySelectorAll('a[href*="/track/"]');
  const artistLinks = document.querySelectorAll('a[href*="/artist/"]');
  
  // 楽曲リンクとアーティストリンクをペアにする
  const processedTracks = new Set();
  
  trackLinks.forEach(trackLink => {
    const trackName = trackLink.textContent.trim();
    if (!trackName || processedTracks.has(trackName)) return;
    
    // 近くのアーティストリンクを探す
    const container = trackLink.closest('[role="row"], .track, .tracklist-row') || 
                     trackLink.parentElement.parentElement;
    
    if (container) {
      const artistLink = container.querySelector('a[href*="/artist/"]');
      if (artistLink) {
        tracks.push({
          name: trackName,
          artist: artistLink.textContent.trim(),
          album: ''
        });
        processedTracks.add(trackName);
      }
    }
  });
  
  console.log(`最終手段で ${tracks.length} 曲を抽出`);
  return tracks.slice(0, 100); // 最大100曲に制限
}

// プレイリスト名を取得する関数
function getPlaylistName() {
  const selectors = [
    'h1[data-testid="entityTitle"]',
    'h1[data-encore-id="text"]',
    '.playlist-title',
    'h1'
  ];
  
  for (const selector of selectors) {
    const element = document.querySelector(selector);
    if (element && element.textContent.trim()) {
      return element.textContent.trim();
    }
  }
  return 'Unknown Playlist';
}