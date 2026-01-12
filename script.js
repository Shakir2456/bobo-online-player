// BOBO ONLINE PLAYER - Video Streaming Player
// Developed by Shakir Hossain

class BoboOnlinePlayer {
    constructor() {
        this.video = document.getElementById('videoPlayer');
        this.videoUrlInput = document.getElementById('videoUrl');
        this.loadBtn = document.getElementById('loadVideo');
        this.videoWrapper = document.getElementById('videoWrapper');
        this.errorMessage = document.getElementById('errorMessage');
        this.errorText = document.getElementById('errorText');
        this.retryBtn = document.getElementById('retryBtn');
        
        // Controls
        this.playPauseBtn = document.getElementById('playPauseBtn');
        this.playIcon = document.getElementById('playIcon');
        this.pauseIcon = document.getElementById('pauseIcon');
        this.muteBtn = document.getElementById('muteBtn');
        this.volumeIcon = document.getElementById('volumeIcon');
        this.mutedIcon = document.getElementById('mutedIcon');
        this.volumeSlider = document.getElementById('volumeSlider');
        this.volumeValue = document.getElementById('volumeValue');
        this.progressBar = document.getElementById('progressBar');
        this.progressFilled = document.getElementById('progressFilled');
        this.progressHandle = document.getElementById('progressHandle');
        this.currentTimeDisplay = document.getElementById('currentTime');
        this.totalTimeDisplay = document.getElementById('totalTime');
        this.fullscreenBtn = document.getElementById('fullscreenBtn');
        this.pipBtn = document.getElementById('pipBtn');
        this.playbackSpeed = document.getElementById('playbackSpeed');
        this.videoTitle = document.getElementById('videoTitle');
        this.videoDuration = document.getElementById('videoDuration');
        this.videoStatus = document.getElementById('videoStatus');
        this.videoOverlay = document.getElementById('videoOverlay');
        this.playOverlay = document.getElementById('playOverlay');
        this.skipBackBtn = document.getElementById('skipBackBtn');
        this.skipForwardBtn = document.getElementById('skipForwardBtn');
        this.convertingOverlay = document.getElementById('convertingOverlay');
        this.convertingStatus = document.getElementById('convertingStatus');
        this.convertingProgressBar = document.getElementById('convertingProgressBar');
        this.resumeNotification = document.getElementById('resumeNotification');
        this.resumeText = document.getElementById('resumeText');
        this.resumeTime = document.getElementById('resumeTime');
        this.resumeBtn = document.getElementById('resumeBtn');
        this.startOverBtn = document.getElementById('startOverBtn');
        this.historyBtn = document.getElementById('historyBtn');
        this.historyPanel = document.getElementById('historyPanel');
        this.historyContent = document.getElementById('historyContent');
        this.closeHistoryBtn = document.getElementById('closeHistoryBtn');
        this.clearHistoryBtn = document.getElementById('clearHistoryBtn');
        
        this.isPlaying = false;
        this.isMuted = false;
        this.currentVolume = 100;
        this.ffmpeg = null;
        this.ffmpegLoaded = false;
        this.currentVideoUrl = null;
        this.savedPosition = null;
        this.positionUpdateInterval = null;
        this.db = null;
        this.userId = null;
        
        this.init();
    }
    
    init() {
        // Event Listeners
        this.loadBtn.addEventListener('click', () => this.loadVideo());
        this.videoUrlInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.loadVideo();
            }
        });
        
        // Video Controls
        this.playPauseBtn.addEventListener('click', () => this.togglePlayPause());
        this.muteBtn.addEventListener('click', () => this.toggleMute());
        this.volumeSlider.addEventListener('input', (e) => this.setVolume(e.target.value));
        this.progressBar.addEventListener('click', (e) => this.seek(e));
        this.fullscreenBtn.addEventListener('click', () => this.toggleFullscreen());
        this.pipBtn.addEventListener('click', () => this.togglePictureInPicture());
        this.playbackSpeed.addEventListener('change', (e) => this.setPlaybackSpeed(e.target.value));
        this.skipBackBtn.addEventListener('click', () => this.skipSeconds(-10));
        this.skipForwardBtn.addEventListener('click', () => this.skipSeconds(10));
        
        // Video Events
        this.video.addEventListener('loadedmetadata', () => this.onVideoLoaded());
        this.video.addEventListener('timeupdate', () => this.updateProgress());
        this.video.addEventListener('play', () => this.onPlay());
        this.video.addEventListener('pause', () => this.onPause());
        this.video.addEventListener('ended', () => this.onEnded());
        this.video.addEventListener('error', (e) => this.onVideoError(e));
        this.video.addEventListener('waiting', () => this.onWaiting());
        this.video.addEventListener('playing', () => this.onPlaying());
        this.video.addEventListener('volumechange', () => this.onVolumeChange());
        
        // Overlay click
        this.playOverlay.addEventListener('click', () => this.togglePlayPause());
        this.video.addEventListener('click', () => this.togglePlayPause());
        
        // Progress bar drag
        let isDragging = false;
        this.progressBar.addEventListener('mousedown', (e) => {
            isDragging = true;
            this.seek(e);
        });
        document.addEventListener('mousemove', (e) => {
            if (isDragging) {
                const rect = this.progressBar.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const percent = Math.max(0, Math.min(100, (x / rect.width) * 100));
                this.seekToPercent(percent);
            }
        });
        document.addEventListener('mouseup', () => {
            isDragging = false;
        });
        
        // Retry button
        this.retryBtn.addEventListener('click', () => {
            this.errorMessage.style.display = 'none';
            this.loadVideo();
        });
        
        // Resume/Start Over buttons
        this.resumeBtn.addEventListener('click', () => this.resumeFromSavedPosition());
        this.startOverBtn.addEventListener('click', () => this.startOver());
        
        // History panel buttons
        this.historyBtn.addEventListener('click', () => this.toggleHistoryPanel());
        this.closeHistoryBtn.addEventListener('click', () => this.closeHistoryPanel());
        this.clearHistoryBtn.addEventListener('click', () => this.clearHistory());
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => this.handleKeyboard(e));
        
        // Check for Picture-in-Picture support
        if (!document.pictureInPictureEnabled) {
            this.pipBtn.style.display = 'none';
        }
        
        // Initialize FFmpeg for MPG support
        this.initFFmpeg();
        
        // Initialize database and watch history
        this.initDatabase();
        
        // Save position before page unload
        window.addEventListener('beforeunload', () => {
            if (this.currentVideoUrl && this.video && this.video.currentTime > 5) {
                this.savePosition(this.currentVideoUrl, this.video.currentTime);
                this.saveWatchHistory();
            }
        });
        
        // Save position when page visibility changes
        document.addEventListener('visibilitychange', () => {
            if (document.hidden && this.currentVideoUrl && this.video && this.video.currentTime > 5) {
                this.savePosition(this.currentVideoUrl, this.video.currentTime);
                this.saveWatchHistory();
            }
        });
    }
    
    async initDatabase() {
        try {
            // Get or create user ID
            this.userId = localStorage.getItem('bobo_user_id');
            if (!this.userId) {
                this.userId = 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
                localStorage.setItem('bobo_user_id', this.userId);
            }
            
            // Initialize LightSQL database
            if (typeof LightSQL !== 'undefined') {
                this.db = new LightSQL('bobo_player_db');
                await this.db.open();
                
                // Create watch_history table if it doesn't exist
                await this.db.exec(`
                    CREATE TABLE IF NOT EXISTS watch_history (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        user_id TEXT NOT NULL,
                        video_url TEXT NOT NULL,
                        video_title TEXT,
                        watched_at INTEGER NOT NULL,
                        watch_duration REAL DEFAULT 0,
                        last_position REAL DEFAULT 0,
                        total_duration REAL DEFAULT 0,
                        format TEXT
                    )
                `);
                
                // Create index for faster queries
                await this.db.exec(`
                    CREATE INDEX IF NOT EXISTS idx_user_watched 
                    ON watch_history(user_id, watched_at DESC)
                `);
                
                console.log('Database initialized successfully');
            } else {
                // Fallback to localStorage if LightSQL is not available
                console.warn('LightSQL not available, using localStorage fallback');
                this.db = null;
            }
        } catch (error) {
            console.error('Database initialization error:', error);
            this.db = null;
        }
    }
    
    async saveWatchHistory() {
        if (!this.currentVideoUrl || !this.video) return;
        
        try {
            const videoTitle = this.videoTitle.textContent || 'Unknown Video';
            const watchDuration = this.video.currentTime;
            const totalDuration = this.video.duration || 0;
            const format = this.detectVideoFormat(this.currentVideoUrl);
            const watchedAt = Date.now();
            
            if (this.db) {
                // Use LightSQL database
                await this.db.exec(`
                    INSERT OR REPLACE INTO watch_history 
                    (user_id, video_url, video_title, watched_at, watch_duration, last_position, total_duration, format)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                `, [
                    this.userId,
                    this.currentVideoUrl,
                    videoTitle,
                    watchedAt,
                    watchDuration,
                    watchDuration,
                    totalDuration,
                    format
                ]);
            } else {
                // Fallback to localStorage
                const historyKey = `bobo_history_${this.userId}`;
                let history = JSON.parse(localStorage.getItem(historyKey) || '[]');
                
                // Remove existing entry if present
                history = history.filter(item => item.video_url !== this.currentVideoUrl);
                
                // Add new entry
                history.unshift({
                    video_url: this.currentVideoUrl,
                    video_title: videoTitle,
                    watched_at: watchedAt,
                    watch_duration: watchDuration,
                    last_position: watchDuration,
                    total_duration: totalDuration,
                    format: format
                });
                
                // Keep only last 100 entries
                if (history.length > 100) {
                    history = history.slice(0, 100);
                }
                
                localStorage.setItem(historyKey, JSON.stringify(history));
            }
        } catch (error) {
            console.error('Error saving watch history:', error);
        }
    }
    
    async loadWatchHistory() {
        try {
            let history = [];
            
            if (this.db) {
                // Query from LightSQL database
                const result = await this.db.exec(`
                    SELECT * FROM watch_history 
                    WHERE user_id = ? 
                    ORDER BY watched_at DESC 
                    LIMIT 50
                `, [this.userId]);
                
                history = result.rows || [];
            } else {
                // Fallback to localStorage
                const historyKey = `bobo_history_${this.userId}`;
                history = JSON.parse(localStorage.getItem(historyKey) || '[]');
            }
            
            return history;
        } catch (error) {
            console.error('Error loading watch history:', error);
            return [];
        }
    }
    
    async displayWatchHistory() {
        const history = await this.loadWatchHistory();
        const historyContent = this.historyContent;
        
        if (history.length === 0) {
            historyContent.innerHTML = `
                <div class="history-empty">
                    <svg width="64" height="64" viewBox="0 0 24 24" fill="none">
                        <path d="M13 3C8.03 3 4 7.03 4 12H1L4.96 15.96L9 12H6C6 8.13 9.13 5 13 5C16.87 5 20 8.13 20 12C20 15.87 16.87 19 13 19C11.07 19 9.32 18.21 8.06 16.94L6.64 18.36C8.27 20 10.51 21 13 21C17.97 21 22 16.97 22 12C22 7.03 17.97 3 13 3ZM12 8V13L16.28 15.54L17.02 14.33L13.5 12.25V8H12Z" fill="currentColor" opacity="0.3"/>
                    </svg>
                    <p>No watch history yet</p>
                    <span>Start watching videos to see your history here</span>
                </div>
            `;
            return;
        }
        
        historyContent.innerHTML = history.map((item, index) => {
            const watchedDate = new Date(item.watched_at);
            const dateStr = watchedDate.toLocaleDateString();
            const timeStr = watchedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const progress = item.total_duration > 0 
                ? Math.round((item.last_position / item.total_duration) * 100) 
                : 0;
            const duration = this.formatTime(item.watch_duration);
            const totalDuration = item.total_duration > 0 ? this.formatTime(item.total_duration) : 'Unknown';
            
            return `
                <div class="history-item" data-url="${item.video_url}">
                    <div class="history-item-thumbnail">
                        <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
                            <path d="M8 5V19L19 12L8 5Z" fill="currentColor" opacity="0.5"/>
                        </svg>
                    </div>
                    <div class="history-item-content">
                        <h3 class="history-item-title">${this.escapeHtml(item.video_title || 'Unknown Video')}</h3>
                        <div class="history-item-meta">
                            <span class="history-item-time">${timeStr} • ${dateStr}</span>
                            <span class="history-item-duration">${duration} / ${totalDuration}</span>
                            <span class="history-item-format">${item.format || 'unknown'}</span>
                        </div>
                        <div class="history-item-progress">
                            <div class="history-progress-bar">
                                <div class="history-progress-filled" style="width: ${progress}%"></div>
                            </div>
                            <span class="history-progress-text">${progress}% watched</span>
                        </div>
                    </div>
                    <div class="history-item-actions">
                        <button class="history-play-btn" data-url="${item.video_url}" title="Play">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                <path d="M8 5V19L19 12L8 5Z" fill="currentColor"/>
                            </svg>
                        </button>
                        <button class="history-delete-btn" data-url="${item.video_url}" title="Remove">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                <path d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z" fill="currentColor"/>
                            </svg>
                        </button>
                    </div>
                </div>
            `;
        }).join('');
        
        // Add event listeners to history items
        historyContent.querySelectorAll('.history-play-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const url = e.currentTarget.getAttribute('data-url');
                this.loadVideoFromHistory(url);
            });
        });
        
        historyContent.querySelectorAll('.history-delete-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const url = e.currentTarget.getAttribute('data-url');
                await this.deleteHistoryItem(url);
                this.displayWatchHistory();
            });
        });
    }
    
    async deleteHistoryItem(videoUrl) {
        try {
            if (this.db) {
                await this.db.exec(`
                    DELETE FROM watch_history 
                    WHERE user_id = ? AND video_url = ?
                `, [this.userId, videoUrl]);
            } else {
                const historyKey = `bobo_history_${this.userId}`;
                let history = JSON.parse(localStorage.getItem(historyKey) || '[]');
                history = history.filter(item => item.video_url !== videoUrl);
                localStorage.setItem(historyKey, JSON.stringify(history));
            }
        } catch (error) {
            console.error('Error deleting history item:', error);
        }
    }
    
    async clearHistory() {
        if (confirm('Are you sure you want to clear all watch history?')) {
            try {
                if (this.db) {
                    await this.db.exec(`
                        DELETE FROM watch_history 
                        WHERE user_id = ?
                    `, [this.userId]);
                } else {
                    const historyKey = `bobo_history_${this.userId}`;
                    localStorage.removeItem(historyKey);
                }
                this.displayWatchHistory();
            } catch (error) {
                console.error('Error clearing history:', error);
            }
        }
    }
    
    loadVideoFromHistory(url) {
        this.videoUrlInput.value = url;
        this.closeHistoryPanel();
        setTimeout(() => {
            this.loadVideo();
        }, 300);
    }
    
    toggleHistoryPanel() {
        if (this.historyPanel.style.display === 'none') {
            this.historyPanel.style.display = 'block';
            this.displayWatchHistory();
        } else {
            this.closeHistoryPanel();
        }
    }
    
    closeHistoryPanel() {
        this.historyPanel.style.display = 'none';
    }
    
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    async initFFmpeg() {
        try {
            // Dynamically import FFmpeg.wasm
            const { FFmpeg } = await import('https://unpkg.com/@ffmpeg/ffmpeg@0.12.7/dist/esm/index.js');
            const { toBlobURL } = await import('https://unpkg.com/@ffmpeg/util@0.12.1/dist/esm/index.js');
            
            this.ffmpeg = new FFmpeg();
            
            // Set up logging for progress
            this.ffmpeg.on('log', ({ message }) => {
                if (message.includes('frame=')) {
                    const match = message.match(/frame=\s*(\d+)/);
                    if (match) {
                        this.updateConvertingProgress(parseInt(match[1]));
                    }
                }
            });
            
            // Load FFmpeg core
            const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm';
            await this.ffmpeg.load({
                coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
                wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
            });
            
            this.ffmpegLoaded = true;
            console.log('FFmpeg.wasm loaded successfully');
        } catch (error) {
            console.warn('FFmpeg.wasm initialization failed:', error);
            this.ffmpegLoaded = false;
            // Continue without FFmpeg - will use native browser support
        }
    }
    
    async loadVideo() {
        const url = this.videoUrlInput.value.trim();
        
        if (!url) {
            this.showError('Please enter a video URL');
            return;
        }
        
        // Validate URL
        try {
            new URL(url);
        } catch (e) {
            this.showError('Invalid URL format. Please enter a valid video URL.');
            return;
        }
        
        // Store current video URL
        this.currentVideoUrl = url;
        
        // Check for saved playback position
        this.savedPosition = this.getSavedPosition(url);
        
        // Detect video format
        const format = this.detectVideoFormat(url);
        const isMPG = format === 'mpg' || format === 'mpeg';
        
        // Hide error message and resume notification
        this.errorMessage.style.display = 'none';
        this.resumeNotification.style.display = 'none';
        
        // Show video wrapper
        this.videoWrapper.style.display = 'block';
        
        // Set video source
        this.videoStatus.textContent = 'Loading video...';
        this.videoStatus.classList.add('loading');
        
        // Clear previous source
        this.video.src = '';
        this.video.load();
        
        // Handle MPG/MPEG files with transcoding
        if (isMPG) {
            // Wait for FFmpeg to load if not already loaded
            if (!this.ffmpegLoaded && !this.ffmpeg) {
                this.convertingOverlay.style.display = 'flex';
                this.convertingStatus.textContent = 'Loading video converter...';
                this.convertingProgressBar.style.width = '5%';
                
                // Wait up to 10 seconds for FFmpeg to load
                let attempts = 0;
                while (!this.ffmpegLoaded && attempts < 20) {
                    await new Promise(resolve => setTimeout(resolve, 500));
                    attempts++;
                }
            }
            
            if (this.ffmpegLoaded && this.ffmpeg) {
                await this.transcodeMPG(url);
            } else {
                // FFmpeg not available, try native support
                this.convertingOverlay.style.display = 'none';
                this.tryNativeMPG(url);
            }
        } else {
            // Standard video formats
            this.video.src = url;
            this.video.load();
        }
        
        // Extract video title from URL
        this.extractVideoTitle(url);
    }
    
    tryNativeMPG(url) {
        // Try with video/mpeg MIME type for better MPG support
        const source = document.createElement('source');
        source.src = url;
        source.type = 'video/mpeg';
        
        // Clear existing sources
        while (this.video.firstChild) {
            this.video.removeChild(this.video.firstChild);
        }
        
        this.video.appendChild(source);
        this.video.load();
        
        // Check if it fails after a delay
        setTimeout(() => {
            if (this.video.error && this.video.error.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED) {
                this.video.removeChild(source);
                this.video.src = url;
                this.video.load();
            }
        }, 2000);
    }
    
    async transcodeMPG(url) {
        try {
            // Show converting overlay
            this.convertingOverlay.style.display = 'flex';
            this.convertingStatus.textContent = 'Downloading video file...';
            this.convertingProgressBar.style.width = '10%';
            
            // Fetch the video file with CORS handling
            const response = await fetch(url, {
                mode: 'cors',
                credentials: 'omit'
            });
            
            if (!response.ok) {
                throw new Error(`Failed to fetch video: ${response.status} ${response.statusText}`);
            }
            
            const videoBlob = await response.blob();
            const videoData = new Uint8Array(await videoBlob.arrayBuffer());
            
            this.convertingStatus.textContent = 'Converting to MP4 format...';
            this.convertingProgressBar.style.width = '30%';
            
            // Write input file to FFmpeg
            await this.ffmpeg.writeFile('input.mpg', videoData);
            
            this.convertingStatus.textContent = 'Processing video (this may take a while)...';
            this.convertingProgressBar.style.width = '50%';
            
            // Transcode to MP4 with H.264 codec (optimized for web playback)
            await this.ffmpeg.exec([
                '-i', 'input.mpg',
                '-c:v', 'libx264',
                '-preset', 'ultrafast',
                '-crf', '28',
                '-c:a', 'aac',
                '-b:a', '128k',
                '-movflags', 'frag_keyframe+empty_moov',
                '-f', 'mp4',
                'output.mp4'
            ]);
            
            this.convertingStatus.textContent = 'Finalizing...';
            this.convertingProgressBar.style.width = '90%';
            
            // Read the output file
            const outputData = await this.ffmpeg.readFile('output.mp4');
            
            // Create blob URL
            const outputBlob = new Blob([outputData.buffer], { type: 'video/mp4' });
            const blobURL = URL.createObjectURL(outputBlob);
            
            // Clean up FFmpeg files
            try {
                await this.ffmpeg.deleteFile('input.mpg');
                await this.ffmpeg.deleteFile('output.mp4');
            } catch (cleanupError) {
                console.warn('Cleanup error:', cleanupError);
            }
            
            // Hide converting overlay
            this.convertingOverlay.style.display = 'none';
            
            // Set video source
            this.video.src = blobURL;
            this.video.load();
            
            this.videoStatus.textContent = 'Ready to play';
            this.videoStatus.classList.remove('loading');
            
        } catch (error) {
            console.error('Transcoding error:', error);
            this.convertingOverlay.style.display = 'none';
            
            let errorMsg = 'Failed to convert MPG file. ';
            if (error.message.includes('CORS') || error.message.includes('fetch')) {
                errorMsg += 'CORS error: The video server does not allow cross-origin requests. ';
            } else if (error.message.includes('size') || error.message.includes('memory')) {
                errorMsg += 'File is too large for browser conversion. ';
            } else {
                errorMsg += 'Conversion error occurred. ';
            }
            
            this.showError(
                'MPG Conversion Failed',
                errorMsg + 'Solutions: 1) Convert the file to MP4 format using a video converter (HandBrake, FFmpeg), 2) Ensure the video URL allows CORS, 3) Try a smaller video file, 4) Use a different browser.'
            );
            this.videoWrapper.style.display = 'none';
        }
    }
    
    updateConvertingProgress(frame) {
        // Update progress bar (simplified - actual progress would need total frames)
        const progress = Math.min(90, 50 + (frame / 100));
        this.convertingProgressBar.style.width = progress + '%';
    }
    
    detectVideoFormat(url) {
        try {
            const urlObj = new URL(url);
            const pathname = urlObj.pathname.toLowerCase();
            const extension = pathname.split('.').pop() || '';
            
            // Common video extensions
            const formats = {
                'mp4': 'mp4',
                'webm': 'webm',
                'ogg': 'ogg',
                'ogv': 'ogg',
                'm3u8': 'm3u8',
                'mov': 'mov',
                'avi': 'avi',
                'mkv': 'mkv',
                'mpg': 'mpg',
                'mpeg': 'mpeg',
                'mpv': 'mpg',
                'mpe': 'mpeg'
            };
            
            return formats[extension] || 'unknown';
        } catch (e) {
            return 'unknown';
        }
    }
    
    extractVideoTitle(url) {
        try {
            const urlObj = new URL(url);
            const pathname = urlObj.pathname;
            const filename = pathname.split('/').pop() || 'Video Stream';
            const title = filename.split('.')[0] || 'Video Stream';
            this.videoTitle.textContent = decodeURIComponent(title).replace(/[_-]/g, ' ');
        } catch (e) {
            this.videoTitle.textContent = 'Video Stream';
        }
    }
    
    onVideoLoaded() {
        this.videoStatus.textContent = 'Ready to play';
        this.videoStatus.classList.remove('loading');
        const duration = this.formatTime(this.video.duration);
        this.totalTimeDisplay.textContent = duration;
        this.videoDuration.textContent = duration;
        
        // Check if we have a saved position and show resume option
        if (this.savedPosition && this.savedPosition > 5) {
            // Only show resume if position is more than 5 seconds
            const savedTime = this.formatTime(this.savedPosition);
            this.resumeTime.textContent = savedTime;
            this.resumeNotification.style.display = 'flex';
        } else {
            this.resumeNotification.style.display = 'none';
        }
        
        // Start saving position periodically
        this.startPositionTracking();
        
        // Save initial watch history entry
        this.saveWatchHistory();
    }
    
    togglePlayPause() {
        if (this.video.paused) {
            this.video.play().catch(err => {
                this.showError('Error playing video: ' + err.message);
            });
        } else {
            this.video.pause();
        }
    }
    
    onPlay() {
        this.isPlaying = true;
        this.playIcon.style.display = 'none';
        this.pauseIcon.style.display = 'block';
        this.videoStatus.textContent = 'Playing';
    }
    
    onPause() {
        this.isPlaying = false;
        this.playIcon.style.display = 'block';
        this.pauseIcon.style.display = 'none';
        this.videoStatus.textContent = 'Paused';
        
        // Save position when paused
        if (this.currentVideoUrl && this.video && this.video.currentTime > 5) {
            this.savePosition(this.currentVideoUrl, this.video.currentTime);
        }
    }
    
    onEnded() {
        this.isPlaying = false;
        this.playIcon.style.display = 'block';
        this.pauseIcon.style.display = 'none';
        this.videoStatus.textContent = 'Ended';
        
        // Clear saved position when video ends
        if (this.currentVideoUrl) {
            localStorage.removeItem(`video_position_${this.hashUrl(this.currentVideoUrl)}`);
            this.savedPosition = null;
        }
        
        // Stop position tracking
        this.stopPositionTracking();
    }
    
    onWaiting() {
        this.videoStatus.textContent = 'Buffering...';
        this.videoStatus.classList.add('loading');
    }
    
    onPlaying() {
        this.videoStatus.textContent = 'Playing';
        this.videoStatus.classList.remove('loading');
    }
    
    toggleMute() {
        this.video.muted = !this.video.muted;
    }
    
    onVolumeChange() {
        this.isMuted = this.video.muted;
        if (this.isMuted) {
            this.volumeIcon.style.display = 'none';
            this.mutedIcon.style.display = 'block';
        } else {
            this.volumeIcon.style.display = 'block';
            this.mutedIcon.style.display = 'none';
        }
    }
    
    setVolume(value) {
        this.video.volume = value / 100;
        this.currentVolume = value;
        this.volumeValue.textContent = value + '%';
        
        // Unmute if volume is set above 0
        if (value > 0 && this.video.muted) {
            this.video.muted = false;
        }
    }
    
    updateProgress() {
        if (this.video.duration) {
            const percent = (this.video.currentTime / this.video.duration) * 100;
            this.progressFilled.style.width = percent + '%';
            this.progressHandle.style.left = percent + '%';
            this.currentTimeDisplay.textContent = this.formatTime(this.video.currentTime);
            
            // Save position periodically (every 5 seconds)
            if (this.currentVideoUrl && this.video.currentTime > 5) {
                this.savePosition(this.currentVideoUrl, this.video.currentTime);
            }
            
            // Update watch history every 10 seconds
            if (this.currentVideoUrl && Math.floor(this.video.currentTime) % 10 === 0) {
                this.saveWatchHistory();
            }
        }
    }
    
    // Resume/Start Over Functions
    getSavedPosition(url) {
        try {
            const saved = localStorage.getItem(`video_position_${this.hashUrl(url)}`);
            if (saved) {
                const data = JSON.parse(saved);
                // Check if saved position is recent (within 30 days)
                const daysSince = (Date.now() - data.timestamp) / (1000 * 60 * 60 * 24);
                if (daysSince < 30) {
                    return data.position;
                } else {
                    // Remove old saved position
                    localStorage.removeItem(`video_position_${this.hashUrl(url)}`);
                }
            }
        } catch (e) {
            console.warn('Error reading saved position:', e);
        }
        return null;
    }
    
    savePosition(url, position) {
        try {
            const data = {
                position: position,
                timestamp: Date.now()
            };
            localStorage.setItem(`video_position_${this.hashUrl(url)}`, JSON.stringify(data));
        } catch (e) {
            console.warn('Error saving position:', e);
        }
    }
    
    hashUrl(url) {
        // Create a simple hash of the URL for storage key
        let hash = 0;
        for (let i = 0; i < url.length; i++) {
            const char = url.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32-bit integer
        }
        return Math.abs(hash).toString(36);
    }
    
    resumeFromSavedPosition() {
        if (this.savedPosition && this.video) {
            this.video.currentTime = this.savedPosition;
            this.resumeNotification.style.display = 'none';
            this.video.play().catch(err => {
                console.warn('Error playing video:', err);
            });
        }
    }
    
    startOver() {
        if (this.currentVideoUrl) {
            // Clear saved position
            localStorage.removeItem(`video_position_${this.hashUrl(this.currentVideoUrl)}`);
            this.savedPosition = null;
            
            // Reset video to beginning
            if (this.video) {
                this.video.currentTime = 0;
            }
            
            // Hide resume notification
            this.resumeNotification.style.display = 'none';
        }
    }
    
    startPositionTracking() {
        // Clear any existing interval
        if (this.positionUpdateInterval) {
            clearInterval(this.positionUpdateInterval);
        }
        
        // Save position every 5 seconds while playing
        this.positionUpdateInterval = setInterval(() => {
            if (this.currentVideoUrl && this.video && !this.video.paused && this.video.currentTime > 5) {
                this.savePosition(this.currentVideoUrl, this.video.currentTime);
            }
        }, 5000);
    }
    
    stopPositionTracking() {
        if (this.positionUpdateInterval) {
            clearInterval(this.positionUpdateInterval);
            this.positionUpdateInterval = null;
        }
    }
    
    seek(e) {
        const rect = this.progressBar.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const percent = Math.max(0, Math.min(100, (x / rect.width) * 100));
        this.seekToPercent(percent);
    }
    
    seekToPercent(percent) {
        if (this.video.duration) {
            this.video.currentTime = (percent / 100) * this.video.duration;
        }
    }
    
    skipSeconds(delta) {
        if (!this.video || !isFinite(this.video.duration)) {
            return;
        }
        const target = Math.min(this.video.duration, Math.max(0, this.video.currentTime + delta));
        this.video.currentTime = target;
    }
    
    toggleFullscreen() {
        if (!document.fullscreenElement && !document.webkitFullscreenElement && !document.mozFullScreenElement) {
            if (this.video.requestFullscreen) {
                this.video.requestFullscreen();
            } else if (this.video.webkitRequestFullscreen) {
                this.video.webkitRequestFullscreen();
            } else if (this.video.mozRequestFullScreen) {
                this.video.mozRequestFullScreen();
            } else if (this.video.msRequestFullscreen) {
                this.video.msRequestFullscreen();
            }
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen();
            } else if (document.webkitExitFullscreen) {
                document.webkitExitFullscreen();
            } else if (document.mozCancelFullScreen) {
                document.mozCancelFullScreen();
            } else if (document.msExitFullscreen) {
                document.msExitFullscreen();
            }
        }
    }
    
    async togglePictureInPicture() {
        try {
            if (this.video !== document.pictureInPictureElement) {
                await this.video.requestPictureInPicture();
            } else {
                await document.exitPictureInPicture();
            }
        } catch (err) {
            this.showError('Picture-in-Picture not supported or failed: ' + err.message);
        }
    }
    
    setPlaybackSpeed(speed) {
        this.video.playbackRate = parseFloat(speed);
    }
    
    formatTime(seconds) {
        if (isNaN(seconds) || !isFinite(seconds)) {
            return '00:00';
        }
        
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = Math.floor(seconds % 60);
        
        if (hours > 0) {
            return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        }
        return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    
    onVideoError(e) {
        const url = this.videoUrlInput.value.trim();
        const format = this.detectVideoFormat(url);
        const isMPG = format === 'mpg' || format === 'mpeg';
        
        let errorMessage = 'Error loading video. ';
        let detailedMessage = '';
        
        if (this.video.error) {
            switch (this.video.error.code) {
                case MediaError.MEDIA_ERR_ABORTED:
                    errorMessage += 'Video loading was aborted.';
                    break;
                case MediaError.MEDIA_ERR_NETWORK:
                    errorMessage += 'Network error occurred while loading video.';
                    detailedMessage = 'Please check your internet connection and ensure the video URL is accessible.';
                    break;
                case MediaError.MEDIA_ERR_DECODE:
                    if (isMPG) {
                        errorMessage = 'MPG/MPEG Format Error';
                        detailedMessage = 'MPG/MPEG format may not be supported by your browser. HTML5 video support for MPG depends on codec support. Try converting to MP4 format or use a different browser. Chrome/Firefox may have better codec support.';
                    } else {
                        errorMessage += 'Video decoding failed. The format may not be supported.';
                        detailedMessage = 'The video codec used in this file may not be supported by your browser.';
                    }
                    break;
                case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
                    if (isMPG) {
                        errorMessage = 'MPG/MPEG Format Not Supported';
                        detailedMessage = 'MPG/MPEG format is not natively supported by your browser. The automatic converter may not be available. Solutions: 1) Convert the video to MP4 format using a video converter, 2) Try refreshing the page to load the converter, 3) Use a different browser (Chrome/Edge recommended), 4) Ensure the video URL is accessible and the file is not too large.';
                    } else {
                        errorMessage += 'Video format not supported or source not found.';
                        detailedMessage = 'Please verify the URL is correct and the video file is accessible.';
                    }
                    break;
                default:
                    errorMessage += 'Unknown error occurred.';
                    detailedMessage = 'Please check the URL and ensure the video is accessible.';
            }
        } else {
            errorMessage += 'Please check the URL and ensure the video is accessible.';
            if (isMPG) {
                detailedMessage = 'MPG format may require specific codec support. Try converting to MP4 for better compatibility.';
            }
        }
        
        this.showError(errorMessage, detailedMessage);
        this.videoWrapper.style.display = 'none';
    }
    
    showError(message, detailedMessage = '') {
        let fullMessage = message;
        if (detailedMessage) {
            fullMessage += '\n\n' + detailedMessage;
        }
        this.errorText.innerHTML = fullMessage.replace(/\n/g, '<br>');
        this.errorMessage.style.display = 'block';
        this.videoWrapper.style.display = 'none';
    }
    
    handleKeyboard(e) {
        // Don't handle shortcuts when typing in input
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') {
            return;
        }
        
        switch (e.key.toLowerCase()) {
            case ' ':
                e.preventDefault();
                this.togglePlayPause();
                break;
            case 'f':
                this.toggleFullscreen();
                break;
            case 'm':
                this.toggleMute();
                break;
            case 'arrowleft':
                e.preventDefault();
                this.video.currentTime = Math.max(0, this.video.currentTime - 10);
                break;
            case 'arrowright':
                e.preventDefault();
                this.video.currentTime = Math.min(this.video.duration, this.video.currentTime + 10);
                break;
            case 'arrowup':
                e.preventDefault();
                const volumeUp = Math.min(100, this.currentVolume + 10);
                this.volumeSlider.value = volumeUp;
                this.setVolume(volumeUp);
                break;
            case 'arrowdown':
                e.preventDefault();
                const volumeDown = Math.max(0, this.currentVolume - 10);
                this.volumeSlider.value = volumeDown;
                this.setVolume(volumeDown);
                break;
        }
    }
}

// Initialize the player when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new BoboOnlinePlayer();
});

// Handle URL parameters (for direct video loading)
window.addEventListener('load', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const videoUrl = urlParams.get('url');
    if (videoUrl) {
        document.getElementById('videoUrl').value = decodeURIComponent(videoUrl);
        setTimeout(() => {
            document.getElementById('loadVideo').click();
        }, 500);
    }
});
