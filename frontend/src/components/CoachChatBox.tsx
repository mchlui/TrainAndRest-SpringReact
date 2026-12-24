import { useEffect, useRef, useState } from 'react';
import type { ChatTurnDto, DashboardResponse, StoredKeys } from '../types/telemetry';
import { sendCoachChatMessage } from '../api/client';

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

  const hasLocalGeminiKey = Boolean(storedKeys.gemini);
  const needsKeyHint = errorMsg.includes('Gemini API Key') || errorMsg.includes('API Key');

  return (
    <div className="coach-chat-wrap" id="coach-chat-box">
      <div className="coach-chat-header">
        <div className="coach-chat-title-group">
          <span className="section-eyebrow coach-chat-badge">Gemini AI 教練</span>
          <strong className="coach-chat-title">根據你目前數據即時問 AI 建議</strong>
          <span className="coach-chat-model tabular">{activeModel}</span>
        </div>
        <div className="coach-chat-controls">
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
          <div className="coach-quick-prompts" aria-label="快捷問題">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                className="quick-chip"
                disabled={sending}
                onClick={() => void askQuestion(q)}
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

          {errorMsg && (
            <div className="coach-chat-error" role="alert">
              <span>{errorMsg}</span>
              {needsKeyHint && (
                <button type="button" className="btn btn-compact" onClick={onOpenKeys}>
                  立即填入 Gemini API Key
                </button>
              )}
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
                  ? '輸入問題，例如：今日跑輕鬆跑定間歇好？今晚點樣補眠？'
                  : '輸入訓練或恢復問題（連線 Intervals / Garmin 後會自動帶入實時數據）…'
              }
              value={input}
              disabled={sending}
              onChange={(e) => setInput(e.target.value)}
            />
            <button
              type="submit"
              className="btn btn-primary"
              id="btn-coach-send"
              disabled={sending || !input.trim()}
            >
              {sending ? '思考中…' : '問 AI 教練'}
            </button>
          </form>
        </>
      )}
    </div>
  );
}
