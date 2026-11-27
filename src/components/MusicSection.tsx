import React, { useMemo, useState } from 'react';
import { MusicTrack } from '../types';
import { Icon } from './Icons';

const PLAYLISTS = ['All', 'Liked Songs', 'Focus & Code', 'Late Night Drive'];

function formatSec(s: number): string {
  return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
}

export interface MusicSectionProps {
  tracks: MusicTrack[];
  likedTrackIds: string[];
  currentIndex: number;
  playing: boolean;
  progressSec: number;
  volume: number;
  onSelectTrack: (index: number) => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (sec: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleLikeTrack: (trackId: string) => void;
}

export function MusicSection({
  tracks,
  likedTrackIds,
  currentIndex,
  playing,
  progressSec,
  volume,
  onSelectTrack,
  onTogglePlay,
  onNext,
  onPrev,
  onSeek,
  onVolumeChange,
  onToggleLikeTrack,
}: MusicSectionProps) {
  const [playlist, setPlaylist] = useState('All');
  const [queryText, setQueryText] = useState('');

  const filtered = useMemo(() => {
    const q = queryText.toLowerCase();
    return tracks
      .map((t, i) => ({ track: t, index: i }))
      .filter(({ track }) => {
        const matchesPlaylist =
          playlist === 'All' ||
          track.playlist === playlist ||
          (playlist === 'Liked Songs' && likedTrackIds.includes(track.id));
        const matchesQuery = (track.title + track.artist).toLowerCase().includes(q);
        return matchesPlaylist && matchesQuery;
      });
  }, [tracks, playlist, queryText, likedTrackIds]);

  const currentTrack = currentIndex >= 0 ? tracks[currentIndex] : null;

  return (
    <section className="app" id="appM">
      <div className="sh">
        <h2>Music</h2>
        <input
          className="fld"
          id="mq"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder="What do you want to play?"
          aria-label="Search music"
          style={{ maxWidth: 300 }}
        />
      </div>
      <div className="chips" id="chips">
        {PLAYLISTS.map((p) => (
          <button
            key={p}
            type="button"
            className={`chip${playlist === p ? ' on' : ''}`}
            onClick={() => setPlaylist(p)}
          >
            {p}
          </button>
        ))}
      </div>
      <div className="scroll">
        <div className="mgrid" id="mgrid">
          {filtered.length === 0 ? (
            <div className="empty">No tracks match your search.</div>
          ) : (
            filtered.map(({ track, index }) => {
              const isCurrent = index === currentIndex;
              const isLiked = likedTrackIds.includes(track.id);
              return (
                <div
                  key={track.id}
                  className={`mc${isCurrent ? ' on' : ''}`}
                  onClick={() => (isCurrent ? onTogglePlay() : onSelectTrack(index))}
                >
                  <div className="cov" style={{ background: track.bg }}>
                    <Icon name="music" size={44} />
                    <button
                      type="button"
                      className="fab"
                      aria-label={`Play ${track.title}`}
                    >
                      <Icon name={isCurrent && playing ? 'pause' : 'play'} filled size={16} />
                    </button>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <h4 style={{ flex: 1 }}>{track.title}</h4>
                    <button
                      type="button"
                      className="cb"
                      aria-label={isLiked ? 'Unlike track' : 'Like track'}
                      style={{ color: isLiked ? 'var(--acc)' : 'var(--t2)' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleLikeTrack(track.id);
                      }}
                    >
                      <Icon name="heart" filled={isLiked} size={15} />
                    </button>
                  </div>
                  <div className="sub">{track.artist}</div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="pbar">
        <div className="np">
          <div className="npa" id="npa" style={{ background: currentTrack ? currentTrack.bg : '' }}>
            <Icon name="music" size={24} />
          </div>
          <div style={{ minWidth: 0 }}>
            <b id="npt">{currentTrack ? currentTrack.title : 'Select a track'}</b>
            <div className="sub" id="npr">
              {currentTrack ? currentTrack.artist : 'Artist'}
            </div>
          </div>
        </div>

        <div className="pc">
          <div>
            <button type="button" className="cb" id="mpv" aria-label="Previous" onClick={onPrev}>
              <Icon name="prev" filled size={18} />
            </button>
            <button
              type="button"
              className="pp"
              id="mpp"
              aria-label="Play or pause"
              onClick={onTogglePlay}
            >
              <Icon name={playing ? 'pause' : 'play'} filled size={18} />
            </button>
            <button type="button" className="cb" id="mnx" aria-label="Next" onClick={onNext}>
              <Icon name="next" filled size={18} />
            </button>
          </div>
          <div className="pr">
            <span id="mct">{formatSec(progressSec)}</span>
            <input
              type="range"
              id="mbar"
              min={0}
              max={100}
              value={currentTrack ? (progressSec / currentTrack.duration) * 100 : 0}
              onChange={(e) => {
                if (currentTrack) {
                  onSeek((Number(e.target.value) / 100) * currentTrack.duration);
                }
              }}
              aria-label="Progress"
            />
            <span id="mtt">{formatSec(currentTrack ? currentTrack.duration : 0)}</span>
          </div>
        </div>

        <div className="vol">
          <Icon name="vol" size={18} />
          <input
            type="range"
            id="mvol"
            min={0}
            max={100}
            value={volume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            aria-label="Volume"
          />
        </div>
      </div>
    </section>
  );
}
