# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

This is a Chrome/Edge browser extension (Manifest V3) that extracts track information from Spotify playlists and exports them as JSON data. The extension provides a simple interface to capture playlist data for backup, analysis, or migration to other platforms.

## Architecture

The extension follows a standard Chrome extension architecture with core components:

### Core Components
- **manifest.json**: Extension configuration with permissions for Spotify domains only
- **popup.html/popup.js**: User interface for playlist extraction and JSON export
- **spotify-content.js**: Content script for extracting track data from Spotify playlist pages

### Data Flow
1. User opens Spotify playlist page and clicks extension popup
2. `spotify-content.js` extracts track information (name, artist, album) from DOM
3. Track data is stored in Chrome storage and displayed in popup
4. User can export data as JSON file or copy to clipboard

### Key Technical Details

**Spotify Track Extraction**:
- Uses multiple DOM selector patterns to handle Spotify UI variations
- Implements auto-scrolling to load all tracks in long playlists
- Extracts from `[data-testid="tracklist-row"]` and fallback selectors
- Filters out recommended tracks section using `.kwe0I8sSNMv3gYBjkRYP` class and other recommendation indicators
- Handles various Spotify UI layouts and updates

**Data Export**:
- JSON file download functionality
- Clipboard copy functionality with fallback for older browsers
- Data persistence in Chrome storage for session recovery

## Development Commands

This extension doesn't use a build system. To develop:

1. **Load Extension**: Use Chrome/Edge Developer mode to "Load unpacked" extension
2. **Debug**: Use browser developer tools for each context:
   - Popup: Right-click extension icon → Inspect popup
   - Content scripts: Regular page DevTools console on Spotify pages
3. **Test**: Navigate to Spotify playlist pages to test extraction functionality

## Key Implementation Notes

- Extension only requires Spotify login (no Apple Music integration)
- DOM manipulation relies on Spotify's current UI structure which may change
- Automatic exclusion of recommended tracks section
- Supports long playlists through progressive loading and scrolling
- Error handling for various extraction failure scenarios