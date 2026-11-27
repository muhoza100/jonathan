import React, { useState } from 'react';
import { addFocusTask, deleteFocusTask, toggleFocusTask } from '../services/db';
import { FocusStats, FocusTask, FocusTaskTag } from '../types';
import { AvoLogo } from './Icons';

const FOCUS_CATEGORIES: FocusTaskTag[] = ['Deep Work', 'Research', 'Design'];
const TASK_TAGS: FocusTaskTag[] = ['Focus', 'High', 'Urgent', 'Deep Work', 'Research', 'Design'];

function formatTimer(secs: number): string {
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function FocusSection({
  uid,
  tasks,
  stats,
  secondsLeft,
  isRunning,
  sessionMinutes,
  selectedCategory,
  lockChatDuringFocus,
  onSelectCategory,
  onToggleRun,
  onResetTimer,
  onSetPresetMinutes,
  onToggleLockChat,
}: {
  uid: string;
  tasks: FocusTask[];
  stats: FocusStats | null;
  secondsLeft: number;
  isRunning: boolean;
  sessionMinutes: number;
  selectedCategory: FocusTaskTag;
  lockChatDuringFocus: boolean;
  onSelectCategory: (cat: FocusTaskTag) => void;
  onToggleRun: () => void;
  onResetTimer: () => void;
  onSetPresetMinutes: (mins: number) => void;
  onToggleLockChat: () => void;
}) {
  const [subTab, setSubTab] = useState<'Timer' | 'Tasks' | 'Stats'>('Timer');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskTag, setNewTaskTag] = useState<FocusTaskTag>('Focus');

  const completedTasks = tasks.filter((t) => t.done).length;
  const totalTasks = tasks.length;
  const completionPct = totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0;

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    const clean = newTaskTitle.trim();
    if (!clean || !uid) return;
    setNewTaskTitle('');
    await addFocusTask(uid, clean, newTaskTag);
  }

  return (
    <section className="app" id="appFocus">
      <div className="sh">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <AvoLogo size={28} />
          <div>
            <h2>Focus</h2>
            <div className="sub">Stay sharp. Stay focused.</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {(['Timer', 'Tasks', 'Stats'] as const).map((t) => (
            <button
              key={t}
              type="button"
              className={`chip${subTab === t ? ' on' : ''}`}
              style={{ padding: '5px 12px', fontSize: 13 }}
              onClick={() => setSubTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="scroll">
        <div className="focus-wrap">
          {subTab === 'Timer' && (
            <div className="focus-card">
              <div className={`timer-ring${isRunning ? ' active' : ''}`}>
                <AvoLogo size={36} />
                <div className="timer-time">{formatTimer(secondsLeft)}</div>
                <div className="timer-status">
                  {isRunning ? `Focusing · ${selectedCategory}` : 'Ready'}
                </div>
              </div>

              <div className="chips" style={{ padding: 0, justifyContent: 'center' }}>
                {FOCUS_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`chip${selectedCategory === cat ? ' on' : ''}`}
                    onClick={() => onSelectCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="chips" style={{ padding: 0, justifyContent: 'center' }}>
                {[15, 25, 45].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    className={`chip${sessionMinutes === mins ? ' on' : ''}`}
                    disabled={isRunning}
                    onClick={() => onSetPresetMinutes(mins)}
                  >
                    {mins}m
                  </button>
                ))}
              </div>

              <div className="focus-actions">
                <button
                  type="button"
                  className="send"
                  style={{
                    padding: '10px 24px',
                    background: isRunning
                      ? 'linear-gradient(90deg,#d9534f,#b93834)'
                      : undefined,
                  }}
                  onClick={onToggleRun}
                >
                  {isRunning ? 'Pause Focus' : 'Start Focus'}
                </button>
                <button
                  type="button"
                  className="avo-btn-ghost"
                  onClick={onResetTimer}
                >
                  Reset Timer
                </button>
              </div>

              <div className="si" style={{ width: '100%', maxWidth: 420, borderBottom: 0 }}>
                <div>
                  <div>Lock chats while focusing</div>
                  <div className="sub">Prevents sending chat messages during a sprint</div>
                </div>
                <button
                  type="button"
                  className="sw"
                  role="switch"
                  aria-checked={lockChatDuringFocus}
                  onClick={onToggleLockChat}
                />
              </div>
            </div>
          )}

          {subTab === 'Tasks' && (
            <div className="focus-card" style={{ alignItems: 'stretch' }}>
              <form
                onSubmit={handleAddTask}
                style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}
              >
                <input
                  className="fld"
                  style={{ flex: 1, minWidth: 180 }}
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Add a focus task..."
                  aria-label="Add a focus task"
                  maxLength={160}
                />
                <select
                  className="fld"
                  style={{ width: 'auto' }}
                  value={newTaskTag}
                  onChange={(e) => setNewTaskTag(e.target.value as FocusTaskTag)}
                  aria-label="Task tag"
                >
                  {TASK_TAGS.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>
                <button className="send" type="submit" style={{ padding: '8px 18px' }}>
                  Add
                </button>
              </form>

              <div className="focus-tasks">
                {tasks.length === 0 ? (
                  <div className="empty">No daily tasks yet. Add your first focus goal above.</div>
                ) : (
                  tasks.map((task) => (
                    <div key={task.id} className="task-item">
                      <button
                        type="button"
                        className="m-act"
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: '50%',
                          background: task.done ? 'var(--acc)' : 'transparent',
                          color: task.done ? '#fff' : 'var(--t2)',
                        }}
                        aria-label={task.done ? 'Mark incomplete' : 'Mark complete'}
                        onClick={() => toggleFocusTask(uid, task.id, !task.done)}
                      >
                        {task.done ? '✓' : ''}
                      </button>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 600,
                            textDecoration: task.done ? 'line-through' : 'none',
                            color: task.done ? 'var(--t2)' : 'var(--t1)',
                          }}
                        >
                          {task.title}
                        </div>
                      </div>
                      <span className="task-tag">{task.tag}</span>
                      <button
                        type="button"
                        className="cb"
                        style={{ fontSize: 13, color: 'var(--t2)' }}
                        aria-label="Delete task"
                        onClick={() => deleteFocusTask(uid, task.id)}
                      >
                        ✕
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {subTab === 'Stats' && (
            <>
              <div className="stats-row">
                <div className="stat-box">
                  <b>{stats?.sessionsCompleted || 0}</b>
                  <span className="sub">Focus Sprints Completed</span>
                </div>
                <div className="stat-box">
                  <b>{stats?.minutesFocused || 0}m</b>
                  <span className="sub">Total Minutes Focused</span>
                </div>
                <div className="stat-box">
                  <b>
                    {completedTasks}/{totalTasks}
                  </b>
                  <span className="sub">Daily Tasks Done ({completionPct}%)</span>
                </div>
              </div>
              <div className="focus-card">
                <div style={{ fontWeight: 700 }}>Current Focus Mode</div>
                <p className="sub" style={{ textAlign: 'center' }}>
                  {isRunning
                    ? `Active ${sessionMinutes}m sprint (${selectedCategory}) — ${formatTimer(secondsLeft)} remaining.`
                    : `Next sprint ready: ${sessionMinutes} minutes in ${selectedCategory}.`}
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
