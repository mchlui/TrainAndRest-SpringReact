import { useEffect, useRef, useState } from 'react';
import type { ChatTurnDto, DashboardResponse, StoredKeys } from '../types/telemetry';
import { sendCoachChatMessage } from '../api/client';
import {
  buildPersonalGeminiPrompt,
  copyTextToClipboard,
  DEFAULT_PERSONAL_GEMINI_URL,
  getSavedPersonalGeminiUrl,
  savePersonalGeminiUrl,
} from '../utils/geminiPromptBuilder';

interface CoachChatBoxProps {
  data: DashboardResponse | null;
  anon: boolean;
  storedKeys: StoredKeys;
  onOpenKeys: () => void;
}

const QUICK_PROMPTS = [
  '今日適合跑幾耐同咩配速？',
  '幫我分析近 7 日 HRV 同睡眠變化',
  '睇住 Form (TSB) 同 Fitness，今個星期點排課？',
  '今晚點樣可以加速回血？',
];

export function CoachChatBox({ data, anon, storedKeys, onOpenKeys }: CoachChatBoxProps) {
  const [messages, setMessages] = useState<ChatTurnDto[]>([]);
  const [input, setInput] = useState<string>('');
  const [sending, setSending] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [activeModel, setActiveModel] = useState<string>('gemini-3.5-flash-lite');
  const [collapsed, setCollapsed] = useState<boolean>(false);

  // Personal Gemini handoff state
  const [personalUrl, setPersonalUrl] = useState<string>(() => getSavedPersonalGeminiUrl());
  const [editingUrl, setEditingUrl] = useState<boolean>(false);
  const [urlDraft, setUrlDraft] = useState<string>(() => getSavedPersonalGeminiUrl());
  const [handoffNotice, setHandoffNotice] = useState<string>('');
  const [lastCopiedPrompt, setLastCopiedPrompt] = useState<string>('');
  const [showPromptPreview, setShowPromptPreview] = useState<boolean>(false);

  const threadRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const askQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || sending) return;

    const historyBefore = messages.slice(-10);
    setMessages((prev) => [...prev, { role: 'user', text: question }]);
    setInput('');
    setErrorMsg('');
    setHandoffNotice('');
    setSending(true);
    setCollapsed(false);

    try {
      const res = await sendCoachChatMessage({
        question,
        history: historyBefore,
        snapshot: data,
        anon,
        keys: storedKeys,
      });
      setActiveModel(res.model || 'gemini-3.5-flash-lite');
      setMessages((prev) => [...prev, { role: 'assistant', text: res.reply }]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
      setMessages((prev) => prev.slice(0, -1));
      setInput(question);
    } finally {
      setSending(false);
    }
  };

  const handleOpenPersonalGemini = async (customQuestion?: string) => {
    const q = customQuestion !== undefined ? customQuestion : input;
    const promptText = buildPersonalGeminiPrompt(data, q, anon);
    const copied = await copyTextToClipboard(promptText);
    setLastCopiedPrompt(promptText);
    setCollapsed(false);
    setErrorMsg('');

    window.open(personalUrl, '_blank', 'noopener,noreferrer');

    if (copied) {
      setHandoffNotice(
        '已複製今日實時數據同問題到剪貼簿，並打開你嘅個人 Gemini！喺新分頁按 Ctrl+V 貼上即可結合你嘅個人記憶發問。',
      );
    } else {
      setShowPromptPreview(true);
      setHandoffNotice(
        '已打開個人 Gemini（瀏覽器限制自動複製，請從下方預覽框複製 Prompt 再貼上）。',
      );
    }
  };

  const handleCopyPromptOnly = async () => {
    const promptText = buildPersonalGeminiPrompt(data, input, anon);
    const copied = await copyTextToClipboard(promptText);
    setLastCopiedPrompt(promptText);
    if (copied) {
      setHandoffNotice('已複製今日實時數據 Prompt 到剪貼簿！直接去你嘅 Gemini 貼上即可。');
    } else {
      setShowPromptPreview(true);
      setHandoffNotice('請從下方預覽框手動複製 Prompt。');
    }
  };

  const handleSavePersonalUrl = () => {
    const saved = savePersonalGeminiUrl(urlDraft);
    setPersonalUrl(saved);
    setUrlDraft(saved);
    setEditingUrl(false);
    setHandoffNotice(
      saved === DEFAULT_PERSONAL_GEMINI_URL
        ? '已重設為預設個人 Gemini 網址 (gemini.google.com/app)。'
        : '已儲存你嘅專屬 Gemini / Gem 連結於本機瀏覽器！',
    );
  };

  const hasLocalGeminiKey = Boolean(storedKeys.gemini);
  const needsKeyHint = errorMsg.includes('Gemini API Key') || errorMsg.includes('API Key');
  const isCustomGem = personalUrl !== DEFAULT_PERSONAL_GEMINI_URL;

  return (
    <div className="coach-chat-wrap" id="coach-chat-box">
      <div className="coach-chat-header">
        <div className="coach-chat-title-group">
          <span className="section-eyebrow coach-chat-badge">Gemini AI 教練</span>
          <strong className="coach-chat-title">根據你目前數據即時問 AI 建議</strong>
          <span className="coach-chat-model tabular">{activeModel}</span>
        </div>
        <div className="coach-chat-controls">
          <button
            type="button"
            className={`btn btn-compact ${isCustomGem ? 'key-badge-active' : ''}`}
            id="btn-personal-gem-url"
            onClick={() => {
              setUrlDraft(personalUrl);
              setEditingUrl((v) => !v);
              setCollapsed(false);
            }}
            title="設定你個人 Gemini 或專屬 Gem 網址（只存本機瀏覽器）"
          >
            {isCustomGem ? '已設專屬 Gem 連結' : '設定個人 Gem 連結'}
          </button>
          {!hasLocalGeminiKey && (
            <button
              type="button"
              className="btn btn-compact"
              id="btn-chat-set-gemini-key"
              onClick={onOpenKeys}
            >
              設定 Gemini Key
            </button>
          )}
          {messages.length > 0 && (
            <button
              type="button"
              className="btn btn-compact"
              id="btn-chat-clear"
              disabled={sending}
              onClick={() => {
                setMessages([]);
                setErrorMsg('');
              }}
            >
              清除對話
            </button>
          )}
          <button
            type="button"
            className="btn btn-compact"
            id="btn-chat-toggle"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((v) => !v)}
          >
            {collapsed ? '展開對話框' : '收起對話框'}
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          {editingUrl && (
            <div className="gem-url-panel">
              <div className="gem-url-head">
                <strong>個人 Gemini / 專屬 Gem 連結設定</strong>
                <span>只存於你個人瀏覽器，方便一鍵跳轉到你平時用開、帶有個人記憶嘅對話或專屬教練 Gem。</span>
              </div>
              <div className="gem-url-row">
                <input
                  type="url"
                  className="text-input gem-url-input"
                  placeholder="https://gemini.google.com/app 或 https://gemini.google.com/gem/..."
                  value={urlDraft}
                  onChange={(e) => setUrlDraft(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-compact"
                  onClick={handleSavePersonalUrl}
                >
                  儲存連結
                </button>
                <button
                  type="button"
                  className="btn btn-compact"
                  onClick={() => {
                    const reset = savePersonalGeminiUrl('');
                    setPersonalUrl(reset);
                    setUrlDraft(reset);
                    setEditingUrl(false);
                  }}
                >
                  重設預設
                </button>
              </div>
            </div>
          )}

          <div className="coach-quick-prompts" aria-label="快捷問題">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                className="quick-chip"
                disabled={sending}
                onClick={() => {
                  setInput(q);
                  void askQuestion(q);
                }}
              >
                {q}
              </button>
            ))}
          </div>

          {messages.length > 0 && (
            <div className="coach-chat-thread" ref={threadRef} role="log" aria-live="polite">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`chat-bubble ${m.role === 'user' ? 'chat-bubble-user' : 'chat-bubble-ai'}`}
                >
                  <div className="chat-bubble-role">
                    {m.role === 'user' ? '你' : '廣東話 AI 教練'}
                  </div>
                  <div className="chat-bubble-text">{m.text}</div>
                </div>
              ))}
              {sending && (
                <div className="chat-bubble chat-bubble-ai chat-bubble-loading">
                  <div className="chat-bubble-role">廣東話 AI 教練</div>
                  <div className="chat-bubble-text">正在結合你近 7 日 HRV、睡眠、Body Battery 同 Form (TSB) 分析緊…</div>
                </div>
              )}
            </div>
          )}

          {handoffNotice && (
            <div className="coach-handoff-banner" role="status">
              <div className="coach-handoff-text">
                <strong>✓</strong> <span>{handoffNotice}</span>
              </div>
              <div className="coach-handoff-actions">
                <button
                  type="button"
                  className="btn btn-compact"
                  onClick={() => void handleCopyPromptOnly()}
                >
                  再複製一次
                </button>
                <button
                  type="button"
                  className="btn btn-compact"
                  onClick={() => setShowPromptPreview((v) => !v)}
                >
                  {showPromptPreview ? '隱藏預覽' : '預覽 Prompt'}
                </button>
                <button
                  type="button"
                  className="btn btn-compact"
                  onClick={() => {
                    setHandoffNotice('');
                    setShowPromptPreview(false);
                  }}
                >
                  關閉
                </button>
              </div>
            </div>
          )}

          {showPromptPreview && lastCopiedPrompt && (
            <pre className="prompt-preview-box tabular">{lastCopiedPrompt}</pre>
          )}

          {errorMsg && (
            <div className="coach-chat-error" role="alert">
              <span>{errorMsg}</span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-compact btn-personal-gemini"
                  onClick={() => void handleOpenPersonalGemini()}
                >
                  改用個人 Gemini 問 ↗
                </button>
                {needsKeyHint && (
                  <button type="button" className="btn btn-compact" onClick={onOpenKeys}>
                    填入 Gemini API Key
                  </button>
                )}
              </div>
            </div>
          )}

          <form
            className="coach-chat-form"
            onSubmit={(e) => {
              e.preventDefault();
              void askQuestion(input);
            }}
          >
            <input
              type="text"
              id="input-coach-chat"
              className="text-input coach-chat-input"
              placeholder={
                data
                  ? '輸入問題（可按右邊直接問 API，或一鍵帶實時數據去你嘅個人 Gemini 問）…'
                  : '輸入訓練或恢復問題（連線 Intervals / Garmin 後會自動帶入實時數據）…'
              }
              value={input}
              disabled={sending}
              onChange={(e) => setInput(e.target.value)}
            />
            <div className="coach-form-actions">
              <button
                type="button"
                className="btn btn-personal-gemini"
                id="btn-personal-gemini"
                onClick={() => void handleOpenPersonalGemini()}
                title="自動打包今日睡眠、HRV、Body Battery、近 7 日負荷同問題複製到剪貼簿，並打開你嘅個人 Gemini 網頁版（保留你全部個人記憶，零 API 費用）"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z" />
                </svg>
                <span>帶數據去個人 Gemini 問 ↗</span>
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                id="btn-coach-send"
                disabled={sending || !input.trim()}
              >
                {sending ? '思考中…' : '問 AI 教練'}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
