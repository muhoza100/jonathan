import React, { useEffect, useState } from 'react';
import { FEED_THEMES, STORIES } from '../constants';
import {
  addPostComment,
  createFeedPost,
  deleteFeedPost,
  subscribePostComments,
  subscribePostLike,
  togglePostLike,
  updateSeenStories,
} from '../services/db';
import { FeedPost, PostComment } from '../types';
import { Icon } from './Icons';

function formatTimeShort(ts: number): string {
  const d = new Date(ts);
  const n = new Date();
  return d.toDateString() === n.toDateString()
    ? d.toTimeString().slice(0, 5)
    : n.getTime() - d.getTime() < 172800000
      ? 'Yesterday'
      : d.toLocaleDateString();
}

function PostCard({
  uid,
  displayName,
  post,
}: {
  uid: string;
  displayName: string;
  post: FeedPost;
}) {
  const [liked, setLiked] = useState(false);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [busyLike, setBusyLike] = useState(false);

  useEffect(() => {
    const unsubLike = subscribePostLike(post.id, uid, setLiked);
    const unsubComments = subscribePostComments(post.id, setComments);
    return () => {
      unsubLike();
      unsubComments();
    };
  }, [post.id, uid]);

  const theme = FEED_THEMES[post.themeIndex] || FEED_THEMES[0];

  async function handleLike() {
    if (busyLike) return;
    setBusyLike(true);
    try {
      await togglePostLike(uid, post.id);
    } finally {
      setBusyLike(false);
    }
  }

  async function handleComment() {
    const val = commentText.trim();
    if (!val) return;
    setCommentText('');
    await addPostComment(uid, post.id, displayName, val);
  }

  return (
    <div className="post">
      <div className="ph">
        <div
          className="av"
          style={{ width: 34, height: 34, fontSize: 16, background: 'var(--active)' }}
        >
          {post.username[0]?.toUpperCase() || 'A'}
        </div>
        <span>{post.username}</span>
        <span className="ct" style={{ marginLeft: 'auto', fontWeight: 400 }}>
          {formatTimeShort(post.ts)}
        </span>
        {post.authorId === uid && (
          <button
            type="button"
            className="cb"
            style={{ fontSize: 12, color: 'var(--t2)', marginLeft: 6 }}
            aria-label="Delete post"
            onClick={() => deleteFeedPost(post.id)}
          >
            ✕
          </button>
        )}
      </div>
      <div
        className="pm"
        style={{ background: theme[1] }}
        title="Double-click to like"
        onDoubleClick={() => {
          if (!liked) handleLike();
        }}
      >
        <Icon name="camera" size={56} />
        <small>{theme[2]}</small>
      </div>
      <div className="pa">
        <button
          type="button"
          className={liked ? 'on' : ''}
          aria-label="Like"
          onClick={handleLike}
        >
          <Icon name="heart" filled={liked} size={22} />
        </button>
      </div>
      <div>
        <b>{post.likesCount} likes</b>
      </div>
      <div style={{ margin: '4px 0' }}>
        <b>{post.username}</b> {post.caption}
      </div>
      {comments.map((c) => (
        <div key={c.id}>
          <b>{c.username}</b> {c.text}
        </div>
      ))}
      <div className="add">
        <input
          value={commentText}
          onChange={(e) => setCommentText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleComment();
          }}
          placeholder="Add a comment..."
          aria-label="Comment"
          maxLength={400}
        />
        <button type="button" onClick={handleComment}>
          Post
        </button>
      </div>
    </div>
  );
}

export function FeedSection({
  uid,
  displayName,
  seenStories,
  posts,
}: {
  uid: string;
  displayName: string;
  seenStories: string[];
  posts: FeedPost[];
}) {
  const [themeIndex, setThemeIndex] = useState(0);
  const [caption, setCaption] = useState('');
  const [posting, setPosting] = useState(false);

  async function handleShare() {
    const val = caption.trim();
    if (!val || posting) return;
    setPosting(true);
    try {
      await createFeedPost(uid, displayName, themeIndex, val);
      setCaption('');
    } finally {
      setPosting(false);
    }
  }

  function handleStoryClick(storyUser: string) {
    if (seenStories.includes(storyUser)) return;
    const next = [...seenStories, storyUser].slice(0, 20);
    updateSeenStories(uid, next);
  }

  return (
    <section className="app" id="appF">
      <div className="sh">
        <h2>Feed</h2>
      </div>
      <div className="scroll">
        <div className="feed">
          <div className="stories" id="stories">
            {STORIES.map(([u]) => {
              const isSeen = seenStories.includes(u);
              return (
                <button
                  key={u}
                  type="button"
                  className="story"
                  onClick={() => handleStoryClick(u)}
                >
                  <div className={`ring ${isSeen ? 'seen' : ''}`}>
                    <span>{u[0].toUpperCase()}</span>
                  </div>
                  {u.slice(0, 10)}
                </button>
              );
            })}
          </div>

          <div className="newp">
            <select
              className="fld"
              id="npTheme"
              aria-label="Post theme"
              value={themeIndex}
              onChange={(e) => setThemeIndex(Number(e.target.value))}
            >
              {FEED_THEMES.map((t, i) => (
                <option key={t[2]} value={i}>
                  {t[2]}
                </option>
              ))}
            </select>
            <input
              className="fld"
              id="npCap"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleShare();
              }}
              placeholder="Write a caption..."
              aria-label="Caption"
              maxLength={500}
            />
            <button
              type="button"
              className="send"
              id="npGo"
              style={{ padding: '8px 16px' }}
              onClick={handleShare}
              disabled={posting}
            >
              Share
            </button>
          </div>

          <div id="posts">
            {posts.map((p) => (
              <PostCard key={p.id} uid={uid} displayName={displayName} post={p} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
